// Hot-reloading client and the room server on one port.
import http from 'node:http';
import { createServer } from 'vite';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { attachRooms } from './rooms.js';
import { lanIPs } from './lan.js';
const PORT = Number(process.env.PORT) || 3000;
const server = http.createServer();
const vite = await createServer({ server: { middlewareMode: { server }, allowedHosts: true, hmr: { port: PORT + 1 } }, appType: 'spa' });
server.on('request', async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/socket.io')) return;
  if (u.pathname === '/api/lan') return res.end(JSON.stringify({ urls: lanIPs().map(ip => `http://${ip}:${PORT}`) }));
  if (u.pathname === '/api/qr') { res.setHeader('content-type', 'image/svg+xml'); return res.end(await QRCode.toString(u.searchParams.get('text') || 'http://localhost', { type: 'svg', margin: 1 })); }
  vite.middlewares(req, res);
});
attachRooms(new Server(server));
server.listen(PORT, '0.0.0.0', () => console.log(`dev: http://localhost:${PORT}`, ...lanIPs().map(ip => `http://${ip}:${PORT}`)));
