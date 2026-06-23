import http from 'node:http';
import { Database } from 'sqlite3';
import { WebSocketServer } from 'ws';

type MessageRow = {
  id: number;
  content: string;
  created_at: string;
};

const db = new Database('./data.db');

const runSql = (sql: string, params: unknown[] = []) =>
  new Promise<number>((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve(this.lastID ?? 0);
    });
  });

const allSql = <T>(sql: string, params: unknown[] = []) =>
  new Promise<T[]>((resolve, reject) => {
    db.all(sql, params, (err, rows: T[]) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });

const sendJson = (res: http.ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(body));
};

const readBody = (req: http.IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });

const bootstrap = async () => {
  await runSql(
    'CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)'
  );

  const server = http.createServer(async (req, res) => {
    if (!req.url || !req.method) {
      sendJson(res, 400, { error: 'Invalid request' });
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    if (req.url === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    if (req.url === '/api/messages' && req.method === 'GET') {
      const rows = await allSql<MessageRow>('SELECT id, content, created_at FROM messages ORDER BY id DESC LIMIT 20');
      sendJson(res, 200, rows);
      return;
    }

    if (req.url === '/api/messages' && req.method === 'POST') {
      try {
        const raw = await readBody(req);
        const payload = JSON.parse(raw) as { content?: string };
        const content = payload.content?.trim();
        if (!content) {
          sendJson(res, 400, { error: 'content is required' });
          return;
        }

        const id = await runSql('INSERT INTO messages (content) VALUES (?)', [content]);
        const created = await allSql<MessageRow>('SELECT id, content, created_at FROM messages WHERE id = ?', [id]);
        const createdMessage = created[0];
        if (createdMessage) {
          const data = JSON.stringify({ type: 'message.created', payload: createdMessage });
          wss.clients.forEach((client) => {
            if (client.readyState === 1) {
              client.send(data);
            }
          });
        }
        sendJson(res, 201, createdMessage ?? { id, content });
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (socket) => {
    const countRows = await allSql<{ count: number }>('SELECT COUNT(*) as count FROM messages');
    const count = countRows[0]?.count ?? 0;
    socket.send(JSON.stringify({ type: 'welcome', payload: { messageCount: count } }));
  });

  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
  });
};

bootstrap().catch((error) => {
  console.error('Server startup failed', error);
  process.exit(1);
});
