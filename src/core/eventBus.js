export class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  on(eventName, handler) {
    if (!this.handlers.has(eventName)) {
      this.handlers.set(eventName, []);
    }
    this.handlers.get(eventName).push(handler);
  }

  async emit(eventName, payload) {
    const handlers = this.handlers.get(eventName) || [];
    for (const handler of handlers) {
      await handler(payload);
    }
  }
}
