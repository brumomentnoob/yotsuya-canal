import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const solo = mode === 'standalone'; // one self-contained HTML file, no server, solo play
  return {
    root: 'client',
    define: { __STANDALONE__: JSON.stringify(solo) },
    server: { fs: { allow: [path.resolve('.')] } },
    plugins: solo ? [viteSingleFile()] : [],
    publicDir: solo ? false : 'public',
    build: { outDir: solo ? '../dist-solo' : '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  };
});
