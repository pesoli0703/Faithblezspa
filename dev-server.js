// Minimal development server; production runs api/chat.js as a Vercel function.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const handler = require('./api/chat');
const port = process.env.PORT || 3000;
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/chat') {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 20000) { res.writeHead(413); return res.end(); } }
    try { req.body = JSON.parse(body || '{}'); } catch { res.writeHead(400); return res.end(); }
    res.status = n => { res.statusCode = n; return res; };
    res.json = obj => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(obj)); };
    return handler(req, res);
  }
  const files = {'/':'index.html', '/index.html':'index.html', '/assets/spa-chat.js':'assets/spa-chat.js', '/assets/spa-chat.css':'assets/spa-chat.css'};
  if (!files[url.pathname]) { res.writeHead(404); return res.end('Not found'); }
  const name = files[url.pathname];
  res.setHeader('content-type', name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8');
  fs.createReadStream(path.join(__dirname, name)).pipe(res);
}).listen(port, '0.0.0.0', () => console.log(`Local site listening on ${port}`));
