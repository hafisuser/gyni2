import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { parseEnv } from './check-supabase-config.mjs';
import { createSupportHandler } from '../server/support-request.mjs';
import { createSupportInboxHandler } from '../server/support-inbox.mjs';

let local = {};
try {
  local = parseEnv(await readFile('.env.server.local', 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT')
    throw new Error('Fichier .env.server.local invalide.');
}
const env = { ...local, ...process.env };
const handlers = {
  '/api/support-request': createSupportHandler({ env }),
  '/api/support-inbox': createSupportInboxHandler({ env }),
};
const server = createServer((req, res) => {
  const handler = handlers[req.url?.split('?')[0]];
  if (!handler) {
    res.writeHead(404, {
      'Content-Type': 'text/plain',
      'X-Robots-Tag': 'noindex',
    });
    res.end('Not found');
    return;
  }
  void handler(req, res).catch(() => {
    if (!res.headersSent)
      res.writeHead(500, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
    res.end(JSON.stringify({ ok: false, code: 'unavailable' }));
  });
});
server.requestTimeout = 30_000;
server.headersTimeout = 10_000;
server.listen(3001, '0.0.0.0', () =>
  console.info(
    'API de demandes ASM prête sur le port 3001. Aucun envoi simulé.',
  ),
);
