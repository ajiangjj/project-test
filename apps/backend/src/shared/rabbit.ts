import { connect, type Channel } from 'amqplib';
import { rabbitConfig } from '../config';
import { BusEvent, JsonValue, ServiceName } from './types';

const createEventId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const connectRabbit = async (): Promise<{ channel: Channel }> => {
  const connection = await connect(rabbitConfig.url);
  const channel = await connection.createChannel();
  await channel.assertExchange(rabbitConfig.exchange, 'topic', { durable: false });
  return { channel };
};

export const buildEvent = (name: string, source: ServiceName, payload: JsonValue): BusEvent => ({
  id: createEventId(),
  name,
  source,
  payload,
  createdAt: new Date().toISOString()
});

export const publishEvent = (channel: Channel, name: string, source: ServiceName, payload: JsonValue) => {
  const event = buildEvent(name, source, payload);
  channel.publish(rabbitConfig.exchange, name, Buffer.from(JSON.stringify(event)));
  return event;
};

export const subscribeEvents = async (
  channel: Channel,
  routingKeys: string[],
  handler: (event: BusEvent) => void | Promise<void>
) => {
  const queue = await channel.assertQueue('', { exclusive: true, autoDelete: true });
  for (const key of routingKeys) {
    await channel.bindQueue(queue.queue, rabbitConfig.exchange, key);
  }

  await channel.consume(
    queue.queue,
    async (msg) => {
      if (!msg) {
        return;
      }
      try {
        const event = JSON.parse(msg.content.toString()) as BusEvent;
        await handler(event);
      } catch (error) {
        console.error('Failed to process event', error);
      }
    },
    { noAck: true }
  );
};
