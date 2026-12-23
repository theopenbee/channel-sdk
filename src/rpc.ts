import { createInterface } from "node:readline";

export const PROTOCOL_VERSION = 1;
export const CODE_CONFIG_INVALID = -32001;
export const CODE_METHOD_NOT_FOUND = -32601;
export const CODE_INTERNAL_ERROR = -32603;
export const CODE_REQUEST_FAILED = -32000;
export const CODE_REQUEST_CANCELLED = -32800;
export const CODE_UI_NOT_FOUND = -32004;
export const CODE_UI_SUBMITTED = -32005;
export const CODE_INVALID_PARAMS = -32602;

export type MessageId = number | string;

export interface IncomingMessage {
  id?: MessageId;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code?: number; message?: string };
}

interface PendingRequest {
  resolve(result: unknown): void;
  reject(err: Error): void;
  timer: NodeJS.Timeout;
}

export class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

export class Peer {
  private queue: Promise<void> = Promise.resolve();
  private readonly pending = new Map<MessageId, PendingRequest>();
  private nextId = 1;
  private closed = false;

  constructor(
    private readonly input: NodeJS.ReadableStream,
    private readonly output: NodeJS.WritableStream,
  ) {}

  listen(onMessage: (msg: IncomingMessage) => void, onClose: () => void): void {
    const rl = createInterface({ input: this.input, crlfDelay: Infinity });
    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let msg: IncomingMessage;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (!msg.method && msg.id !== undefined && msg.id !== null) {
        this.settle(msg);
        return;
      }
      onMessage(msg);
    });
    rl.on("close", () => {
      this.closed = true;
      for (const [id, p] of this.pending) {
        clearTimeout(p.timer);
        this.pending.delete(id);
        p.reject(new RpcError(CODE_REQUEST_FAILED, "connection to openbee closed"));
      }
      onClose();
    });
  }

  request(method: string, params: unknown, timeoutMs: number): Promise<unknown> {
    if (this.closed) return Promise.reject(new RpcError(CODE_REQUEST_FAILED, "connection to openbee closed"));
    const id = `p${this.nextId++}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new RpcError(CODE_REQUEST_FAILED, `${method} timed out`));
      }, timeoutMs);
      timer.unref();
      this.pending.set(id, { resolve, reject, timer });
      void this.write({ jsonrpc: "2.0", id, method, params });
    });
  }

  private settle(msg: IncomingMessage): void {
    const p = this.pending.get(msg.id!);
    if (!p) return;
    this.pending.delete(msg.id!);
    clearTimeout(p.timer);
    if (msg.error) {
      p.reject(new RpcError(msg.error.code ?? CODE_REQUEST_FAILED, msg.error.message ?? "request failed"));
    } else {
      p.resolve(msg.result);
    }
  }

  notify(method: string, params?: unknown): Promise<void> {
    return this.write({ jsonrpc: "2.0", method, params });
  }

  respond(id: MessageId, result: unknown): Promise<void> {
    return this.write({ jsonrpc: "2.0", id, result: result ?? {} });
  }

  respondError(id: MessageId, code: number, message: string): Promise<void> {
    return this.write({ jsonrpc: "2.0", id, error: { code, message } });
  }

  private write(obj: unknown): Promise<void> {
    const line = JSON.stringify(obj) + "\n";
    this.queue = this.queue.then(
      () =>
        new Promise<void>((resolve) => {
          this.output.write(line, () => resolve());
        }),
    );
    return this.queue;
  }
}
