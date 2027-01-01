import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { attachRooms } from './rooms.js';
import { pages } from './files.js';
import { lanIPs } from './lan.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;
const scheme = 'http';

const app = express();
app.disable('x-powered-by');
app.get('/healthz', (_, res) => res.send('ok')); // for hosting platforms
// only the PC running the game needs its own Wi-Fi address; a public site never reveals one
app.get('/api/lan', (req, res) => res.json({ urls: !/^(localhost|127\.0\.0\.1)$/.test(req.hostname) ? [] : lanIPs().map(ip => `${scheme}://${ip}:${PORT}`) }));
app.get('/api/qr', async (req, res) => {
  const text = String(req.query.text ?? '').slice(0, 200);
  if (!/^https?:\/\//.test(text)) return res.sendStatus(400);
  res.type('svg').send(await QRCode.toString(text, { type: 'svg', margin: 1, color: { dark: '#0b0f12', light: '#d9cfb8' } }));
});
app.use(pages(path.join(root, 'dist')), express.static(path.join(root, 'dist')));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 64 * 1024 });
attachRooms(io);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { io.close(); setTimeout(() => process.exit(0), 300); });
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try another one, e.g. PORT=3001` : e);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Tokyo is open.\n\n    This computer   ${scheme}://localhost:${PORT}`);
  for (const ip of lanIPs()) console.log(`    Same Wi-Fi      ${scheme}://${ip}:${PORT}`);
});
