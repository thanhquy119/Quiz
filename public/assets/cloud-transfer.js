// Private, quota-limited Cloudflare R2 transfer service.
const ENDPOINT = 'https://quiz-mo-r2-transfer.thanhquy1192212.workers.dev';
const MAX_BYTES = 8 * 1024 * 1024 + 65536 + 28;
const QR_PATTERN = /^QM2:([a-f0-9]{32}):([A-Za-z0-9_-]{43})$/;
function toBase64(bytes) {
  let binary = '';
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function fromBase64(token) { return Uint8Array.from(atob(token.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)); }
export function parseCloudQr(value) {
  const match = QR_PATTERN.exec(value);
  return match ? {id:match[1],key:match[2]} : null;
}

export async function createCloudQr(token, {endpoint=ENDPOINT, request=fetch}={}) {
  if (!endpoint) return null;
  const plaintext = fromBase64(token);
  if (plaintext.length + 28 > MAX_BYTES) return null;
  const key = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aes = await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,plaintext));
  const body = new Uint8Array(12+cipher.length);
  body.set(iv); body.set(cipher,12);
  const response = await request(endpoint+'/transfer',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body,signal:AbortSignal.timeout(12000),cache:'no-store',credentials:'omit'});
  if (!response.ok) return null;
  const {id,expires} = await response.json();
  if (!/^[a-f0-9]{32}$/.test(id)|| !Number.isFinite(expires)||expires<=Date.now()) return null;
  return 'QM2:'+id+':'+toBase64(key);
}

export async function readCloudQr(code, {endpoint=ENDPOINT,request=fetch}={}) {
  if (!endpoint) throw new Error('Chuyển qua mạng chưa khả dụng.');
  const qr = parseCloudQr(code);
  if (!qr) throw new Error('Mã QR không hợp lệ.');
  const response = await request(endpoint+'/transfer/'+qr.id,{signal:AbortSignal.timeout(15000),cache:'no-store',credentials:'omit'});
  if (response.status===404) throw new Error('Mã QR đã hết hạn. Hãy tạo mã mới.');
  if (response.status===429) throw new Error('Đã hết hạn mức miễn phí hôm nay. Hãy thử lại sau.');
  if (!response.ok) throw new Error('Chưa tải được dữ liệu. Kiểm tra mạng rồi quét lại.');
  const size = Number(response.headers.get('Content-Length'));
  if (size>MAX_BYTES) throw new Error('Dữ liệu vượt quá kích thước cho phép.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length<29 || bytes.length>MAX_BYTES) throw new Error('Mã QR không hợp lệ.');
  try {
    const key = await crypto.subtle.importKey('raw',fromBase64(qr.key),'AES-GCM',false,['decrypt']);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12));
    return toBase64(new Uint8Array(plain));
  } catch { throw new Error('Không giải mã được dữ liệu. Hãy tạo mã QR mới.'); }
}
