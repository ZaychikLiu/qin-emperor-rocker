import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

function saveRecordingPlugin() {
  return {
    name: 'save-recording-endpoint',
    configureServer(server) {
      server.middlewares.use('/api/save-recording', (req, res, next) => {
        if (req.method !== 'POST') return next();
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => {
          const buf = Buffer.concat(chunks);
          const outPath = path.resolve(process.cwd(), 'preview_raw.webm');
          fs.writeFileSync(outPath, buf);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, bytes: buf.length }));
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [saveRecordingPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
  },
});
