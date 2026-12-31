import { defineConfig } from 'vite';
import { readFile } from 'node:fs/promises';
export default defineConfig({
  server: { host: '127.0.0.1' },
  plugins: [{
    name: 'local-live-snapshot',
    configureServer(server) {
      server.middlewares.use('/api/live', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
        try { res.end(await readFile(new URL('./.live/snapshot.json', import.meta.url), 'utf8')); }
        catch { res.statusCode = 503; res.end('{}'); }
      });
    },
  }],
});
