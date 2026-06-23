import http from 'node:http';
import { ports } from '../../config';
import { parsePath, routeNotFound, sendJson } from '../../shared/http';
import { Player } from '../../shared/types';

const players = new Map<string, Player>([
  ['p1', { id: 'p1', username: 'alice', level: 3, exp: 120 }],
  ['p2', { id: 'p2', username: 'bob', level: 2, exp: 60 }]
]);

const server = http.createServer((req, res) => {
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
    sendJson(res, 200, { status: 'ok', service: 'player' });
    return;
  }

  if (req.method === 'GET' && path === '/players') {
    sendJson(res, 200, { players: [...players.values()] });
    return;
  }

  if (req.method === 'GET' && path.startsWith('/players/')) {
    const playerId = decodeURIComponent(path.replace('/players/', ''));
    const player = players.get(playerId);
    if (!player) {
      sendJson(res, 404, { error: 'Player not found' });
      return;
    }
    sendJson(res, 200, player);
    return;
  }

  routeNotFound(res);
});

server.listen(ports.player, () => {
  console.log(`player service listening on http://localhost:${ports.player}`);
});
