import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { resolve, extname, sep } from 'node:path';
import { handleMcp } from './api/mcp.js';
import { handleTranslation } from './api/translate.js';
import { gradeMeaning } from './api/grade-meaning.js';

const port = Number(process.env.PORT || 3000);
const publicDir = resolve(import.meta.dirname, 'public');
const types = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp'
};

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://' + (request.headers.host || 'localhost:' + port));
  try {
    if (['/mcp', '/api/mcp', '/api/translate', '/api/grade-meaning'].includes(url.pathname)) {
      const options = { method: request.method, headers: request.headers };
      if (request.method === 'POST') Object.assign(options, { body: Readable.toWeb(request), duplex: 'half' });
      const handler = url.pathname === '/api/translate' ? handleTranslation
        : url.pathname === '/api/grade-meaning' ? gradeMeaning : handleMcp;
      const result = await handler(new Request(url, options));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const path = resolve(publicDir, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(publicDir + sep)) {
      response.writeHead(404).end();
      return;
    }
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' });
    response.end(content);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Quiz Mờ running at http://localhost:' + port));
