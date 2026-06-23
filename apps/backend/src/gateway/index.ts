import http from 'node:http';
import { ports } from '../config';
import { corsHeaders, parsePath, readBody, requestService, routeNotFound, sendJson } from '../shared/http';
import { connectRabbit, subscribeEvents } from '../shared/rabbit';
import { BusEvent } from '../shared/types';

const serviceMap = {
  '/api/auth': ports.auth,
  '/api/player': ports.player,
  '/api/match': ports.match,
  '/api/economy': ports.economy
};

const protectedPrefixes = ['/api/player', '/api/match', '/api/economy'];
const recentEvents: BusEvent[] = [];

const architectureMermaid = () =>
  [
    'flowchart LR',
    'Client[Game Client] --> GW[API Gateway :3000]',
    'GW --> AUTH[Auth Service :3101]',
    'GW --> PLAYER[Player Service :3102]',
    'GW --> MATCH[Match Service :3103]',
    'GW --> ECO[Economy Service :3104]',
    'MATCH --> RMQ[(RabbitMQ topic exchange)]',
    'RMQ --> ECO'
  ].join('\n');

const getAuthPlayerId = async (req: http.IncomingMessage): Promise<string | null> => {
  const auth = String(req.headers.authorization ?? '');
  if (!auth.startsWith('Bearer ')) {
    return null;
  }

  const token = auth.replace('Bearer ', '').trim();
  const result = await requestService(ports.auth, `/validate?token=${encodeURIComponent(token)}`, 'GET', req.headers, '');
  const payload = JSON.parse(result.body) as { valid?: boolean; playerId?: string | null };
  return payload.valid ? (payload.playerId ?? null) : null;
};

const bootstrap = async () => {
  const { channel } = await connectRabbit();
  await subscribeEvents(channel, ['#'], (event) => {
    recentEvents.push(event);
    if (recentEvents.length > 100) {
      recentEvents.shift();
    }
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

    if (req.method === 'GET' && path === '/api/health') {
      sendJson(res, 200, {
        status: 'ok',
        mode: 'independent-microservices',
        services: [
          { name: 'gateway', port: ports.gateway },
          { name: 'auth', port: ports.auth },
          { name: 'player', port: ports.player },
          { name: 'match', port: ports.match },
          { name: 'economy', port: ports.economy }
        ]
      });
      return;
    }

    if (req.method === 'GET' && path === '/api/architecture') {
      sendJson(res, 200, {
        description: 'Independent microservices with RabbitMQ event bus.',
        mermaid: architectureMermaid(),
        sampleFlow: [
          '1) POST /api/auth/login',
          '2) POST /api/match/matches/create',
          '3) POST /api/match/matches/start',
          '4) GET  /api/economy/wallet/:playerId',
          '5) GET  /api/events'
        ]
      });
      return;
    }

    if (req.method === 'GET' && path === '/api/events') {
      sendJson(res, 200, { events: recentEvents });
      return;
    }

    const matchedPrefix = Object.keys(serviceMap).find((prefix) => path.startsWith(prefix));
    if (!matchedPrefix) {
      routeNotFound(res);
      return;
    }

    if (protectedPrefixes.some((prefix) => path.startsWith(prefix))) {
      const playerId = await getAuthPlayerId(req);
      if (!playerId) {
        sendJson(res, 401, { error: 'Missing or invalid Bearer token' });
        return;
      }
    }

    const downstreamPath = `${path.slice(matchedPrefix.length) || '/'}${new URL(req.url, 'http://localhost').search}`;
    const body = req.method === 'GET' ? '' : await readBody(req);

    try {
      const response = await requestService(serviceMap[matchedPrefix as keyof typeof serviceMap], downstreamPath, req.method, req.headers, body);
      res.writeHead(response.statusCode, corsHeaders);
      res.end(response.body);
    } catch {
      sendJson(res, 502, { error: 'Gateway failed to reach service' });
    }
  });

  server.listen(ports.gateway, () => {
    console.log('--- independent game microservices demo ---');
    console.log(`gateway: http://localhost:${ports.gateway}`);
    console.log(`architecture endpoint: http://localhost:${ports.gateway}/api/architecture`);
  });
};

bootstrap().catch((error) => {
  console.error('gateway startup failed', error);
  process.exit(1);
});
