export const EVENTS_EXCHANGE = 'unicarona.events';

export const EVENT_QUEUES = ['payments', 'notifications', 'rides'] as const;

export type EventQueue = (typeof EVENT_QUEUES)[number];

export interface EventMessage<TPayload = unknown> {
    id: string;
    queue: EventQueue;
    type: string;
    payload: TPayload;
    publishedAt: string;
}

export function queueName(queue: EventQueue): string {
    return `unicarona.${queue}`;
}

export function routingKey(queue: EventQueue, type: string): string {
    return `${queue}.${type}`;
}
