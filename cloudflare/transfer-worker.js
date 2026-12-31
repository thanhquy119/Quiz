// Private encrypted QR transfers. This service must run on the Workers Free plan.
// All R2 paths pass through one SQLite Durable Object, which enforces hard quotas.
const TTL = 30 * 60 * 1000;
const MAX_BYTES = 8 * 1024 * 1024 + 65536 + 28;
const MAX_STORED = 128 * 1024 * 1024;
const DAILY_WRITES = 50, DAILY_READS = 500;
const ORIGIN = 'https://quiz-mo-pearl.vercel.app';
const ID = /^[a-f0-9]{32}$/;

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readBounded(request) {
  if (!request.body) throw Error('invalid');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw Error('too-large');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (size < 29) throw Error('invalid');
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}

export class TransferQuota {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS transfers (id TEXT PRIMARY KEY, bytes INTEGER NOT NULL, expires INTEGER NOT NULL, ready INTEGER NOT NULL DEFAULT 0)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS quota (day INTEGER PRIMARY KEY, writes INTEGER NOT NULL DEFAULT 0, reads INTEGER NOT NULL DEFAULT 0)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS transfer_exp ON transfers(expires)');
  }
  async prune() {
    const expired = this.sql.exec('SELECT id FROM transfers WHERE expires <= ? LIMIT 50', Date.now()).toArray();
    if (!expired.length) return;
    // Only release a reservation after confirmed R2 deletion.
    await this.env.TRANSFERS.delete(expired.map(row => row.id));
    for (const {id} of expired) this.sql.exec('DELETE FROM transfers WHERE id = ?', id);
  }
  count(kind) {
    const day = Math.floor(Date.now()/86400000);
    const col = kind === 'write' ? 'writes' : 'reads';
    const max = kind === 'write' ? DAILY_WRITES : DAILY_READS;
    return this.ctx.storage.transactionSync(() => {
      this.sql.exec('INSERT OR IGNORE INTO quota (day) VALUES (?)', day);
      const row = this.sql.exec('SELECT '+col+' AS n FROM quota WHERE day = ?', day).one();
      if (row.n >= max) return false;
      this.sql.exec('UPDATE quota SET '+col+' = '+col+' + 1 WHERE day = ?', day);
      return true;
    });
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/transfer') {
      if (!this.count('write')) return json({error:'quota'},429);
      // Counting even failed uploads bounds R2 operations in abuse scenarios.
      let body;
      try { body = await readBounded(request); } catch { return json({error:'invalid_size'},413); }
      try { await this.prune(); } catch { return json({error:'unavailable'},503); }
      const expires = Date.now()+TTL;
      const id = crypto.randomUUID().replaceAll('-','');
      const reserved = this.ctx.storage.transactionSync(() => {
        const total = this.sql.exec('SELECT COALESCE(SUM(bytes),0) AS n FROM transfers').one().n;
        if (total+body.length > MAX_STORED) return false;
        this.sql.exec('INSERT INTO transfers(id,bytes,expires) VALUES (?,?,?)',id,body.length,expires);
        return true;
      });
      if (!reserved) return json({error:'quota'},429);
      try {
        await this.env.TRANSFERS.put(id,body,{httpMetadata:{contentType:'application/octet-stream',cacheControl:'no-store'}});
        this.sql.exec('UPDATE transfers SET ready = 1 WHERE id = ?',id);
        return json({id,expires},201);
      } catch {
        // Do not release quota unless storage deletion is confirmed; expired reservations are pruned.
        return json({error:'unavailable'},503);
      }
    }
    if (request.method === 'GET' && url.pathname.startsWith('/transfer/')) {
      const id = url.pathname.slice(10);
      if (!ID.test(id)) return json({error:'invalid'},400);
      const row = this.sql.exec('SELECT expires,ready FROM transfers WHERE id = ?',id).toArray()[0];
      if (!row || !row.ready || row.expires <= Date.now()) return json({error:'expired'},404);
      if (!this.count('read')) return json({error:'quota'},429);
      const object = await this.env.TRANSFERS.get(id);
      if (!object) return json({error:'expired'},404);
      return new Response(object.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store','Content-Length':String(object.size)}});
    }
    return json({error:'not_found'},404);
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin !== ORIGIN) return json({error:'origin'},403);
    const cors = {'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods':'GET, POST, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type', 'Vary':'Origin', 'Cache-Control':'no-store'};
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
    const path = new URL(request.url).pathname;
    if (request.method === 'POST' && path === '/transfer') {
      const length = Number(request.headers.get('Content-Length'));
      if (length > MAX_BYTES || request.headers.get('Content-Type') !== 'application/octet-stream') return new Response(null,{status:413,headers:cors});
    } else if (!(request.method === 'GET' && /^\/transfer\/[a-f0-9]{32}$/.test(path))) {
      return new Response(null,{status:404,headers:cors});
    }
    try {
      const result = await env.QUOTA.get(env.QUOTA.idFromName('quiz-mo-global-v1')).fetch(request);
      const response = new Response(result.body,result);
      for (const [key,value] of Object.entries(cors)) response.headers.set(key,value);
      return response;
    } catch {
      return new Response(null,{status:503,headers:cors});
    }
  }
};
