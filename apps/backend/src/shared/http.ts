import http from 'node:http';
import { JsonValue } from './types';

export const corsHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization'
};

export const sendJson = (res: http.ServerResponse, statusCode: number, body: JsonValue) => {
  res.writeHead(statusCode, corsHeaders);
  res.end(JSON.stringify(body));
};

export const routeNotFound = (res: http.ServerResponse) => {
  sendJson(res, 404, { error: 'Route not found' });
};

export const parsePath = (urlText: string) => new URL(urlText, 'http://localhost').pathname;

export const readBody = (req: http.IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += String(chunk);
      if (data.length > 1_000_000) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });

export const readJson = async (req: http.IncomingMessage): Promise<Record<string, JsonValue>> => {
  const raw = await readBody(req);
  if (!raw.trim()) {
    return {};
  }
  return JSON.parse(raw) as Record<string, JsonValue>;
};

export const requestService = (
  port: number,
  path: string,
  method: string,
  headers: http.IncomingHttpHeaders,
  body: string
): Promise<{ statusCode: number; body: string }> =>
  new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: headers.authorization ?? ''
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += String(chunk);
        });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode ?? 500, body: data || '{}' });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
