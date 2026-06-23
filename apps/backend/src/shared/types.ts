export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type ServiceName = 'auth' | 'player' | 'match' | 'economy' | 'gateway';

export type BusEvent = {
  id: string;
  name: string;
  source: ServiceName;
  payload: JsonValue;
  createdAt: string;
};

export type Player = {
  id: string;
  username: string;
  level: number;
  exp: number;
};

export type Match = {
  id: string;
  ownerPlayerId: string;
  status: 'waiting' | 'started' | 'finished';
};

export type Wallet = {
  playerId: string;
  coins: number;
};
