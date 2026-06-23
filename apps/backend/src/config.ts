export const ports = {
  gateway: Number(process.env.PORT ?? 3000),
  auth: Number(process.env.AUTH_PORT ?? 3101),
  player: Number(process.env.PLAYER_PORT ?? 3102),
  match: Number(process.env.MATCH_PORT ?? 3103),
  economy: Number(process.env.ECONOMY_PORT ?? 3104)
};

export const rabbitConfig = {
  url: process.env.RABBITMQ_URL ?? 'amqp://localhost:5672',
  exchange: process.env.RABBITMQ_EXCHANGE ?? 'game.events'
};
