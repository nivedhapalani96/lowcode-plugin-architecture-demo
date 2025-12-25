import path from "path";
import url from "url";
import { EventBus } from "./eventBus.js";
import { PluginRegistry } from "./pluginRegistry.js";
import { loadPluginsFromDir } from "./loader.js";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

/**
 * PluginPlatform - Main platform class for managing plugins
 * 
 * This is the core orchestrator that:
 * - Discovers and loads plugins
 * - Manages plugin lifecycle
 * - Coordinates event handling
 * - Provides plugin isolation and error handling
 * 
 * @example
 * const platform = new PluginPlatform({ pluginsDir: './plugins' });
 * await platform.init();
 * await platform.emit('beforeSave', record);
 */
export class PluginPlatform {
  /**
   * Create a new PluginPlatform instance
   * @param {Object} options - Platform configuration
   * @param {string} options.pluginsDir - Directory containing plugins (default: auto-detect)
   * @param {Object} options.eventBus - EventBus options
   * @param {Object} options.loader - Loader options
   */
  constructor(options = {}) {
    this.options = {
      pluginsDir: options.pluginsDir || null,
      eventBus: options.eventBus || {},
      loader: options.loader || {},
      ...options
    };

    this.eventBus = new EventBus(this.options.eventBus);
    this.registry = new PluginRegistry();
    this.initialized = false;
    this.stats = {
      initTime: null,
      totalEvents: 0,
      totalErrors: 0
    };
  }

  /**
   * Initialize the platform and load all plugins
   * @param {Object} options - Initialization options
   * @returns {Promise<Object>} Initialization result with stats
   */
  async init(options = {}) {
    if (this.initialized) {
      console.warn('Platform already initialized. Call shutdown() first to reinitialize.');
      return this.getInitStats();
    }

    const initStartTime = Date.now();
    
    try {
      // Determine plugins directory
      const pluginsDir = this.options.pluginsDir || 
        path.join(__dirname, "..", "plugins");

      // Load plugins
      const { plugins, errors: loadErrors } = await loadPluginsFromDir(
        pluginsDir,
        { ...this.options.loader, ...options }
      );

      // Register plugins in dependency order
      const dependencyOrder = this._resolveDependencyOrder(plugins);
      
      for (const pluginName of dependencyOrder) {
        const plugin = plugins.find(p => p.manifest.name === pluginName);
        if (!plugin) continue;

        try {
          // Update API with platform reference
          const api = this._createPluginAPI(plugin.manifest);
          if (plugin.instance && typeof plugin.instance === 'object') {
            // Re-initialize with full API if needed
            // (For now, we'll use the existing instance)
          }

          this.registry.register(
            plugin.manifest,
            plugin.instance,
            {
              loadTime: plugin.loadTime,
              errors: [...plugin.errors, ...loadErrors]
            }
          );

          // Register hooks
          this._registerHooks(plugin.manifest, plugin.instance);

          // Set state to active
          this.registry.setState(plugin.manifest.name, 'active');
        } catch (error) {
          console.error(`Failed to register plugin ${plugin.manifest.name}:`, error);
          this.registry.setState(plugin.manifest.name, 'error');
        }
      }

      // Validate dependencies
      const depValidation = this.registry.validateDependencies();
      if (!depValidation.valid) {
        console.warn('Dependency validation issues:', depValidation);
      }

      this.initialized = true;
      this.stats.initTime = Date.now() - initStartTime;

      return this.getInitStats();
    } catch (error) {
      console.error('Platform initialization failed:', error);
      throw error;
    }
  }

  /**
   * Resolve plugin load order based on dependencies
   * @private
   */
  _resolveDependencyOrder(plugins) {
    const pluginMap = new Map(plugins.map(p => [p.manifest.name, p]));
    const sorted = [];
    const visited = new Set();
    const visiting = new Set();

    const visit = (pluginName) => {
      if (visiting.has(pluginName)) {
        throw new Error(`Circular dependency detected: ${pluginName}`);
      }
      if (visited.has(pluginName)) {
        return;
      }

      visiting.add(pluginName);
      const plugin = pluginMap.get(pluginName);
      
      if (plugin && plugin.manifest.dependencies) {
        for (const dep of plugin.manifest.dependencies) {
          if (pluginMap.has(dep)) {
            visit(dep);
          }
        }
      }

      visiting.delete(pluginName);
      visited.add(pluginName);
      sorted.push(pluginName);
    };

    for (const plugin of plugins) {
      if (!visited.has(plugin.manifest.name)) {
        visit(plugin.manifest.name);
      }
    }

    return sorted;
  }

  /**
   * Create enhanced plugin API
   * @private
   */
  _createPluginAPI(manifest) {
    return {
      log: (...args) => {
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] [plugin:${manifest.name}]`, ...args);
      },
      warn: (...args) => {
        const timestamp = new Date().toISOString();
        console.warn(`[${timestamp}] [plugin:${manifest.name}] WARN:`, ...args);
      },
      error: (...args) => {
        const timestamp = new Date().toISOString();
        console.error(`[${timestamp}] [plugin:${manifest.name}] ERROR:`, ...args);
      },
      capabilities: Object.freeze(manifest.capabilities || {}),
      manifest: Object.freeze({ ...manifest }),
      config: manifest.config || {},
      platform: {
        emit: (eventName, payload) => this.emit(eventName, payload),
        getPlugin: (name) => this.getPlugin(name)
      }
    };
  }

  /**
   * Register plugin hooks with the event bus
   * @private
   */
  _registerHooks(manifest, instance) {
    if (!instance) return;

    for (const hook of manifest.hooks) {
      if (typeof instance[hook] !== "function") {
        console.warn(`Plugin ${manifest.name} declares hook '${hook}' but does not implement it.`);
        continue;
      }

      const priority = manifest.priority ?? 100;
      
      this.eventBus.on(
        hook,
        async (payload) => {
          try {
            await instance[hook](payload);
          } catch (err) {
            this.stats.totalErrors++;
            console.error(
              `Error in plugin '${manifest.name}' hook '${hook}':`,
              err.message
            );
            // Update plugin state on error
            this.registry.setState(manifest.name, 'error');
            throw err; // Re-throw to let event bus handle it
          }
        },
        {
          priority,
          pluginName: manifest.name,
          metadata: {
            hook,
            timeout: manifest.timeout
          }
        }
      );
    }
  }

  /**
   * Emit an event to all registered handlers
   * @param {string} eventName - Event name
   * @param {*} payload - Event payload
   * @param {Object} options - Emit options
   * @returns {Promise<Object>} Execution results
   */
  async emit(eventName, payload, options = {}) {
    if (!this.initialized) {
      throw new Error('Platform not initialized. Call init() first.');
    }

    this.stats.totalEvents++;
    const results = await this.eventBus.emit(eventName, payload, options);
    
    if (!results.success) {
      this.stats.totalErrors += results.errors.length;
    }

    return results;
  }

  /**
   * Get a plugin by name
   * @param {string} name - Plugin name
   * @returns {Object|null} Plugin entry or null
   */
  getPlugin(name) {
    return this.registry.get(name);
  }

  /**
   * List all registered plugins
   * @returns {Array} Array of plugin manifests
   */
  listPlugins() {
    return this.registry.list();
  }

  /**
   * Get platform statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    return {
      ...this.stats,
      plugins: this.registry.getStats(),
      events: {
        total: this.stats.totalEvents,
        errors: this.stats.totalErrors
      }
    };
  }

  /**
   * Get initialization statistics
   * @returns {Object} Init stats
   */
  getInitStats() {
    return {
      initialized: this.initialized,
      initTime: this.stats.initTime,
      plugins: this.registry.getStats(),
      loadOrder: this.registry.getLoadOrder()
    };
  }

  /**
   * Add event bus middleware
   * @param {Function} middleware - Middleware function
   */
  use(middleware) {
    this.eventBus.use(middleware);
  }

  /**
   * Shutdown the platform and cleanup
   * @returns {Promise<void>}
   */
  async shutdown() {
    // Execute shutdown hooks if any plugins implement them
    await this.emit('platform:shutdown', {}, { stopOnError: false });
    
    this.eventBus.removeAllListeners();
    this.initialized = false;
  }
}

// Export individual components for advanced usage
export { EventBus } from './eventBus.js';
export { PluginRegistry } from './pluginRegistry.js';
export { loadPluginsFromDir } from './loader.js';
