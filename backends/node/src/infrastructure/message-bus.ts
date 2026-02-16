import { connect, type NatsConnection, type Subscription, StringCodec, type Msg } from "nats";
import { getConfig } from "../core/config.js";

let _nats: NatsConnection | null = null;
const sc = StringCodec();

/**
 * Initializes the NATS connection singleton.
 */
export async function initializeNats(): Promise<NatsConnection> {
  if (_nats) {
    return _nats;
  }

  const config = getConfig();

  const connectOpts: Parameters<typeof connect>[0] = {
    servers: config.nats.url,
  };

  if (config.nats.token) {
    connectOpts.token = config.nats.token;
  }

  _nats = await connect(connectOpts);
  return _nats;
}

export function getNats(): NatsConnection {
  if (!_nats) {
    throw new Error("NATS has not been initialized. Call initializeNats() first.");
  }
  return _nats;
}

export async function closeNats(): Promise<void> {
  if (_nats) {
    await _nats.drain();
    _nats = null;
  }
}

// ──────────────────────────────────────────────
// Message bus wrapper
// ──────────────────────────────────────────────

export interface MessageHandler<T = unknown> {
  (data: T, subject: string): Promise<void>;
}

export class MessageBusService {
  private readonly subscriptions: Subscription[] = [];

  constructor(private readonly nc: NatsConnection) {}

  /**
   * Publishes a message to the given subject.
   */
  async publish<T>(subject: string, data: T): Promise<void> {
    const payload = sc.encode(JSON.stringify(data));
    this.nc.publish(subject, payload);
  }

  /**
   * Subscribes to a subject and invokes the handler for each message.
   */
  subscribe<T>(subject: string, handler: MessageHandler<T>): Subscription {
    const sub = this.nc.subscribe(subject);
    this.subscriptions.push(sub);

    void (async () => {
      for await (const msg of sub) {
        try {
          const data = JSON.parse(sc.decode(msg.data)) as T;
          await handler(data, msg.subject);
        } catch (err) {
          console.error(`Error handling message on ${subject}:`, err);
        }
      }
    })();

    return sub;
  }

  /**
   * Sends a request and waits for a reply (request-reply pattern).
   */
  async request<TReq, TRes>(subject: string, data: TReq, timeoutMs = 5000): Promise<TRes> {
    const payload = sc.encode(JSON.stringify(data));
    const response: Msg = await this.nc.request(subject, payload, { timeout: timeoutMs });
    return JSON.parse(sc.decode(response.data)) as TRes;
  }

  /**
   * Drains all subscriptions and cleans up.
   */
  async close(): Promise<void> {
    for (const sub of this.subscriptions) {
      sub.unsubscribe();
    }
    this.subscriptions.length = 0;
  }

  /**
   * Health check by attempting a flush.
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.nc.flush();
      return true;
    } catch {
      return false;
    }
  }
}
