import http from 'node:http';
import { ports } from '../../config';
import { parsePath, readJson, routeNotFound, sendJson } from '../../shared/http';
import { connectRabbit, publishEvent, subscribeEvents } from '../../shared/rabbit';
import { Match, Wallet } from '../../shared/types';

const wallets = new Map<string, Wallet>([
  ['p1', { playerId: 'p1', coins: 100 }],
  ['p2', { playerId: 'p2', coins: 30 }]
]);

const bootstrap = async () => {
  const { channel } = await connectRabbit();

  await subscribeEvents(channel, ['match.started'], (event) => {
    const payload = event.payload as Match;
    const wallet = wallets.get(payload.ownerPlayerId);
    if (!wallet) {
      return;
    }

    wallet.coins += 5;
    publishEvent(channel, 'economy.match_bonus', 'economy', {
      playerId: wallet.playerId,
      coins: 5,
      matchId: payload.id
    });
  });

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
      sendJson(res, 200, { status: 'ok', service: 'economy' });
      return;
    }

    if (req.method === 'GET' && path.startsWith('/wallet/')) {
      const playerId = decodeURIComponent(path.replace('/wallet/', ''));
      const wallet = wallets.get(playerId);
      if (!wallet) {
        sendJson(res, 404, { error: 'Wallet not found' });
        return;
      }
      sendJson(res, 200, wallet);
      return;
    }

    if (req.method === 'POST' && path === '/wallet/grant') {
      try {
        const payload = await readJson(req);
        const playerId = String(payload.playerId ?? '').trim();
        const coins = Number(payload.coins ?? 0);
        if (!Number.isFinite(coins) || coins <= 0) {
          sendJson(res, 400, { error: 'coins must be a positive number' });
          return;
        }

        const wallet = wallets.get(playerId);
        if (!wallet) {
          sendJson(res, 404, { error: 'Wallet not found' });
          return;
        }

        wallet.coins += coins;
        publishEvent(channel, 'economy.granted', 'economy', { playerId, coins });
        sendJson(res, 200, wallet);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return;
    }

    routeNotFound(res);
  });

  server.listen(ports.economy, () => {
    console.log(`economy service listening on http://localhost:${ports.economy}`);
  });
};

bootstrap().catch((error) => {
  console.error('economy service startup failed', error);
  process.exit(1);
});
