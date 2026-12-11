export interface QueueInfo {
  name: string;
  messageCount: number;
  consumerCount: number;
  status: string;
}

export type ExchangeType = 'direct' | 'topic' | 'fanout' | 'headers';

export interface ExchangeInfo {
  name: string;
  type: string;
  durable: boolean;
  autoDelete: boolean;
}

export interface ExchangeCreateRequest {
  name: string;
  type: ExchangeType;
  durable: boolean;
  autoDelete: boolean;
}

export interface BindingInfo {
  source: string;
  destination: string;
  destinationType: string;
  routingKey: string;
}

export interface BindingCreateRequest {
  queueName: string;
  exchangeName: string;
  routingKey: string;
}

export interface SimulateDlqRequest {
  taskType: string;
  orderId: number;
  reason: string;
}
