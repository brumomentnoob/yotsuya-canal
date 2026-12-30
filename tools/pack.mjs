// After the build: squeeze every text file once, as hard as possible, so the server never has to. Also lists the files for the offline copy (client/public/sw.js).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants as Z, gzipSync } from 'node:zlib';
const root = new URL('../dist/', import.meta.url), all = readdirSync(root, { recursive: true }).map(f => String(f).replaceAll('\\', '/')).filter(f => statSync(new URL(f, root)).isFile() && !/\.(br|gz)$/.test(f));
writeFileSync(new URL('files.json', root), JSON.stringify(all.filter(f => f.startsWith('assets/')).map(f => '/' + f)));
for (const f of all) if (/\.(js|css|html|svg)$/.test(f)) { const b = readFileSync(new URL(f, root)); writeFileSync(new URL(f + '.br', root), brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_SIZE_HINT]: b.length } })); writeFileSync(new URL(f + '.gz', root), gzipSync(b, { level: 9 })); }
