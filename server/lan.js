import os from 'node:os';
export const lanIPs = () => Object.values(os.networkInterfaces()).flat()
  .filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address)
  .sort((a, b) => rank(a) - rank(b));
const rank = a => a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2; // home routers first
