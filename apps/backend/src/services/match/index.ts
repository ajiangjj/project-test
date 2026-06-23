import http from 'node:http';
import { ports } from '../../config';
import { parsePath, readJson, requestService, routeNotFound, sendJson } from '../../shared/http';
import { connectRabbit, publishEvent } from '../../shared/rabbit';
import { Match } from '../../shared/types';

const matches = new Map<string, Match>();
let matchCounter = 1;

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
      sendJson(res, 200, { status: 'ok', service: 'match' });
      return;
    }

    if (req.method === 'POST' && path === '/matches/create') {
      try {
        const payload = await readJson(req);
        const ownerPlayerId = String(payload.playerId ?? '').trim();
        const check = await requestService(ports.player, `/players/${encodeURIComponent(ownerPlayerId)}`, 'GET', {}, '');
        if (check.statusCode !== 200) {
          sendJson(res, 404, { error: 'Owner player not found' });
          return;
        }

        const match: Match = {
          id: `m${matchCounter}`,
          ownerPlayerId,
          status: 'waiting'
        };
        matchCounter += 1;
        matches.set(match.id, match);
        publishEvent(channel, 'match.created', 'match', match);
        sendJson(res, 201, match);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return;
    }

    if (req.method === 'POST' && path === '/matches/start') {
      try {
        const payload = await readJson(req);
        const matchId = String(payload.matchId ?? '').trim();
        const match = matches.get(matchId);
        if (!match) {
          sendJson(res, 404, { error: 'Match not found' });
          return;
        }

        match.status = 'started';
        publishEvent(channel, 'match.started', 'match', match);
        sendJson(res, 200, match);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return;
    }

    if (req.method === 'GET' && path.startsWith('/matches/')) {
      const matchId = decodeURIComponent(path.replace('/matches/', ''));
      const match = matches.get(matchId);
      if (!match) {
        sendJson(res, 404, { error: 'Match not found' });
        return;
      }
      sendJson(res, 200, match);
      return;
    }

    routeNotFound(res);
  });

  server.listen(ports.match, () => {
    console.log(`match service listening on http://localhost:${ports.match}`);
  });
};

bootstrap().catch((error) => {
  console.error('match service startup failed', error);
  process.exit(1);
});
