import http from 'node:http';
import { ports } from '../../config';
import { parsePath, readJson, sendJson, routeNotFound } from '../../shared/http';
import { connectRabbit, publishEvent } from '../../shared/rabbit';

const users = new Map<string, string>([
  ['alice', 'p1'],
  ['bob', 'p2']
]);

const tokens = new Map<string, string>();

const bootstrap = async () => {
  const { channel } = await connectRabbit();

  const server = http.createServer(async (req, res) => {
    if (!req.url || !req.method) {
      sendJson(res, 400, { error: 'Invalid request' });
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    const path = parsePath(req.url);

    if (req.method === 'GET' && path === '/health') {
      sendJson(res, 200, { status: 'ok', service: 'auth' });
      return;
    }

    if (req.method === 'POST' && path === '/login') {
      try {
        const payload = await readJson(req);
        const username = String(payload.username ?? '').trim();
        const playerId = users.get(username);
        if (!playerId) {
          sendJson(res, 404, { error: 'Player not found' });
          return;
        }

        const token = `token-${playerId}-${Date.now()}`;
        tokens.set(token, playerId);
        publishEvent(channel, 'auth.login', 'auth', { playerId });
        sendJson(res, 200, { token, playerId });
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return;
    }

    if (req.method === 'GET' && path === '/validate') {
      const token = new URL(req.url, 'http://localhost').searchParams.get('token') ?? '';
      const playerId = tokens.get(token);
      sendJson(res, 200, { valid: Boolean(playerId), playerId: playerId ?? null });
      return;
    }

    routeNotFound(res);
  });

  server.listen(ports.auth, () => {
    console.log(`auth service listening on http://localhost:${ports.auth}`);
  });
};

bootstrap().catch((error) => {
  console.error('auth service startup failed', error);
  process.exit(1);
});
