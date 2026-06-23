# Minimal Game Microservices Demo

This project now runs as independent microservices and uses RabbitMQ as the event bus.

## Services

- gateway: 3000
- auth: 3101
- player: 3102
- match: 3103
- economy: 3104

## Start RabbitMQ

```bash
docker compose up -d
```

RabbitMQ management UI: http://localhost:15672 (guest / guest)

## Start all services

```bash
npm start
```

## Quick flow

1. Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice"}'
```

2. Create match

```bash
curl -X POST http://localhost:3000/api/match/matches/create \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"playerId":"p1"}'
```

3. Start match

```bash
curl -X POST http://localhost:3000/api/match/matches/start \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"matchId":"m1"}'
```

4. Check wallet and events

```bash
curl http://localhost:3000/api/economy/wallet/p1 -H "Authorization: Bearer <token>"
curl http://localhost:3000/api/events
```

## Architecture endpoint

- http://localhost:3000/api/architecture
