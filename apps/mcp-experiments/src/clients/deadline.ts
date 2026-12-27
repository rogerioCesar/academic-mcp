// Some transports do not settle on abort. Race each pending operation as well
// as signalling cancellation, and detach the listener after each request.
export class Deadline {
  private readonly controller = new AbortController();
  readonly signal = this.controller.signal;
  private readonly end: number;
  private readonly timer: ReturnType<typeof setTimeout>;

  constructor(ms: number) {
    this.end = performance.now() + ms;
    this.timer = setTimeout(() => this.expire(), ms);
  }

  private expire() {
    this.controller.abort(new Error('Agent time limit exceeded'));
  }

  get expired() {
    if (performance.now() >= this.end) this.expire();
    return this.signal.aborted;
  }

  check() {
    if (!this.expired) return;
    this.signal.throwIfAborted();
  }

  async run<T>(request: () => Promise<T>): Promise<T> {
    this.check();
    let cancel: () => void;
    const timeout = new Promise<never>((_, reject) => {
      cancel = () => reject(this.signal.reason);
      this.signal.addEventListener('abort', cancel, { once: true });
    });
    try {
      const result = await Promise.race([request(), timeout]);
      this.check();
      return result;
    } finally {
      this.signal.removeEventListener('abort', cancel!);
    }
  }

  close() {
    clearTimeout(this.timer);
  }
}
