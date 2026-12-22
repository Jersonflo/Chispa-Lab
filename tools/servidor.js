/* Servidor local para ver Chispa Lab mientras se desarrolla.
 * Uso: node tools/servidor.js  →  http://localhost:5317
 * (Para usar la app no hace falta: basta con abrir app/index.html.) */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'app');
const PORT = Number(process.env.PORT) || 5317;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json',
};

http.createServer((req, res) => {
  let file;
  try { file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); } catch (e) { res.writeHead(400); return res.end(); }
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  if (file.endsWith(path.sep)) file += 'index.html';
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log('Chispa Lab en http://localhost:' + PORT));
