/**
 * EventBus - A robust event system with priority ordering, middleware support, and error isolation
 * 
 * Features:
 * - Priority-based handler execution
 * - Middleware support for cross-cutting concerns
 * - Error isolation (one handler failure doesn't stop others)
 * - Handler metadata tracking
 * - Event history and debugging support
 */
export class EventBus {
  constructor(options = {}) {
    this.handlers = new Map();
    this.middleware = [];
    this.eventHistory = options.enableHistory ? [] : null;
    this.maxHistorySize = options.maxHistorySize || 100;
    this.defaultPriority = options.defaultPriority || 100;
  }

  /**
   * Register an event handler with optional priority
   * @param {string} eventName - Name of the event
   * @param {Function} handler - Handler function
   * @param {Object} options - Handler options (priority, metadata)
   */
  on(eventName, handler, options = {}) {
    if (typeof handler !== 'function') {
      throw new TypeError('Handler must be a function');
    }

    if (!this.handlers.has(eventName)) {
      this.handlers.set(eventName, []);
    }

    const handlerEntry = {
      handler,
      priority: options.priority ?? this.defaultPriority,
      metadata: options.metadata || {},
      pluginName: options.pluginName || 'unknown'
    };

    this.handlers.get(eventName).push(handlerEntry);
    
    // Sort by priority (lower number = higher priority)
    this.handlers.get(eventName).sort((a, b) => a.priority - b.priority);
  }

  /**
   * Register middleware that runs before all handlers
   * @param {Function} middleware - Middleware function (payload, next) => {}
   */
  use(middleware) {
    if (typeof middleware !== 'function') {
      throw new TypeError('Middleware must be a function');
    }
    this.middleware.push(middleware);
  }

  /**
   * Emit an event, executing all handlers in priority order
   * @param {string} eventName - Name of the event
   * @param {*} payload - Event payload
   * @param {Object} options - Emit options (stopOnError, timeout)
   * @returns {Promise<Object>} Execution results
   */
  async emit(eventName, payload, options = {}) {
    const handlers = this.handlers.get(eventName) || [];
    
    if (handlers.length === 0 && this.middleware.length === 0) {
      return { success: true, executed: 0, errors: [] };
    }

    const results = {
      success: true,
      executed: 0,
      errors: [],
      startTime: Date.now()
    };

    // Record event in history if enabled
    if (this.eventHistory !== null) {
      this.eventHistory.push({
        eventName,
        timestamp: new Date().toISOString(),
        payload: this._sanitizePayload(payload)
      });
      
      // Trim history if needed
      if (this.eventHistory.length > this.maxHistorySize) {
        this.eventHistory.shift();
      }
    }

    // Execute middleware chain
    let middlewareIndex = 0;
    const runMiddleware = async () => {
      if (middlewareIndex < this.middleware.length) {
        const middleware = this.middleware[middlewareIndex++];
        try {
          await middleware(payload, runMiddleware);
        } catch (error) {
          results.errors.push({
            type: 'middleware',
            error: error.message,
            stack: error.stack
          });
          if (options.stopOnError) {
            results.success = false;
            return;
          }
        }
      }
    };

    await runMiddleware();

    // Execute handlers in priority order
    for (const { handler, metadata, pluginName } of handlers) {
      try {
        const timeout = options.timeout || metadata.timeout;
        if (timeout) {
          await Promise.race([
            handler(payload),
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error(`Handler timeout after ${timeout}ms`)), timeout)
            )
          ]);
        } else {
          await handler(payload);
        }
        results.executed++;
      } catch (error) {
        results.errors.push({
          pluginName,
          eventName,
          error: error.message,
          stack: error.stack,
          metadata
        });
        results.success = false;
        
        if (options.stopOnError) {
          break;
        }
      }
    }

    results.duration = Date.now() - results.startTime;
    return results;
  }

  /**
   * Remove a specific handler
   * @param {string} eventName - Event name
   * @param {Function} handler - Handler function to remove
   */
  off(eventName, handler) {
    const handlers = this.handlers.get(eventName);
    if (!handlers) return false;

    const index = handlers.findIndex(h => h.handler === handler);
    if (index !== -1) {
      handlers.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Remove all handlers for an event
   * @param {string} eventName - Event name
   */
  removeAllListeners(eventName) {
    if (eventName) {
      this.handlers.delete(eventName);
    } else {
      this.handlers.clear();
    }
  }

  /**
   * Get event history (if enabled)
   * @returns {Array|null}
   */
  getHistory() {
    return this.eventHistory ? [...this.eventHistory] : null;
  }

  /**
   * Clear event history
   */
  clearHistory() {
    if (this.eventHistory) {
      this.eventHistory = [];
    }
  }

  /**
   * Sanitize payload for history (prevent storing large objects)
   */
  _sanitizePayload(payload) {
    if (typeof payload !== 'object' || payload === null) {
      return payload;
    }
    
    try {
      const str = JSON.stringify(payload);
      if (str.length > 1000) {
        return { _truncated: true, _size: str.length };
      }
      return payload;
    } catch {
      return { _serializationError: true };
    }
  }
}
