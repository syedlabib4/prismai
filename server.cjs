const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const database = require('./backend/database.cjs');
const root = path.join(__dirname, 'dist');
const server = http.createServer(async (req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  if (pathname.startsWith('/api/')) {
    return require('./backend/api.cjs')(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end('Method not allowed');
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', ({ '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs':'text/javascript', '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon' })[path.extname(file)] || 'application/octet-stream');
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
const port = Number(process.env.PORT || 4173), host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`PrismAI preview: http://${host}:${port}`));
async function shutdown() { server.close(); await database.close(); }
process.once('SIGINT', shutdown); process.once('SIGTERM', shutdown);
