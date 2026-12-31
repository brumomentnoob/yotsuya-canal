import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import QRCode from 'qrcode';
import { attachRooms } from './rooms.js';
import { runsApi } from './runs.js';
import { pages } from './files.js';
import { lanIPs } from './lan.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const secure = process.argv.includes('--https');
const PORT = Number(process.env.PORT) || (secure ? 3443 : 3000);
const scheme = secure ? 'https' : 'http';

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
runsApi(app);
app.use(pages(path.join(root, 'dist')), express.static(path.join(root, 'dist')));

let server;
if (secure) { // phones only allow the microphone on https, so make a throwaway certificate
  const { generate } = await import('selfsigned');
  const pems = await generate([{ name: 'commonName', value: 'sugisawa.local' }], {
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...lanIPs().map(ip => ({ type: 7, ip }))] }],
  });
  server = https.createServer({ key: pems.private, cert: pems.cert }, app);
} else server = http.createServer(app);

const io = new Server(server, { maxHttpBufferSize: 64 * 1024 }); // voice handshakes are the largest message
attachRooms(io);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { io.close(); setTimeout(() => process.exit(0), 300); });
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try another one, e.g. PORT=3001` : e);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Sugisawa Village is on no map, but the road is open.\n\n    This computer   ${scheme}://localhost:${PORT}`);
  for (const ip of lanIPs()) console.log(`    Same Wi-Fi      ${scheme}://${ip}:${PORT}`);
  console.log(secure ? '\n  Browsers will warn about the home-made certificate once. Accept it to continue.\n'
    : '\n  For voice chat on phones, use:  npm run start:https\n');
});
