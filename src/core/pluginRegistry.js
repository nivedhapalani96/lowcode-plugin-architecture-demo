/**
 * PluginRegistry - Manages plugin lifecycle, dependencies, and metadata
 * 
 * Features:
 * - Dependency resolution and ordering
 * - Lifecycle state tracking
 * - Plugin metadata and statistics
 * - Dependency graph validation
 */
export class PluginRegistry {
  constructor() {
    this.plugins = new Map();
    this.dependencyGraph = new Map();
    this.loadOrder = [];
  }

  /**
   * Register a plugin with its manifest and instance
   * @param {Object} manifest - Plugin manifest
   * @param {Object} instance - Plugin instance
   * @param {Object} metadata - Additional metadata (loadTime, errors, etc.)
   */
  register(manifest, instance, metadata = {}) {
    const pluginEntry = {
      manifest,
      instance,
      state: 'registered',
      registeredAt: new Date().toISOString(),
      loadTime: metadata.loadTime || 0,
      errors: metadata.errors || [],
      ...metadata
    };

    this.plugins.set(manifest.name, pluginEntry);
    
    // Track dependencies
    if (manifest.dependencies && Array.isArray(manifest.dependencies)) {
      this.dependencyGraph.set(manifest.name, manifest.dependencies);
    }

    // Track load order
    this.loadOrder.push(manifest.name);
  }

  /**
   * Get a plugin by name
   * @param {string} name - Plugin name
   * @returns {Object|null} Plugin entry or null
   */
  get(name) {
    return this.plugins.get(name) || null;
  }

  /**
   * Check if a plugin is registered
   * @param {string} name - Plugin name
   * @returns {boolean}
   */
  has(name) {
    return this.plugins.has(name);
  }

  /**
   * Get all registered plugins
   * @returns {Array} Array of plugin entries
   */
  getAll() {
    return Array.from(this.plugins.values());
  }

  /**
   * List all plugin manifests
   * @returns {Array} Array of manifests
   */
  list() {
    return Array.from(this.plugins.values()).map(p => p.manifest);
  }

  /**
   * Get plugins in load order
   * @returns {Array} Array of plugin names
   */
  getLoadOrder() {
    return [...this.loadOrder];
  }

  /**
   * Validate dependency graph
   * @returns {Object} Validation result with errors and warnings
   */
  validateDependencies() {
    const result = {
      valid: true,
      errors: [],
      warnings: [],
      circular: []
    };

    const visited = new Set();
    const recursionStack = new Set();

    const checkCircular = (pluginName, path = []) => {
      if (recursionStack.has(pluginName)) {
        const cycle = [...path.slice(path.indexOf(pluginName)), pluginName];
        result.circular.push(cycle);
        result.valid = false;
        return;
      }

      if (visited.has(pluginName)) {
        return;
      }

      visited.add(pluginName);
      recursionStack.add(pluginName);

      const dependencies = this.dependencyGraph.get(pluginName) || [];
      for (const dep of dependencies) {
        if (!this.has(dep)) {
          result.errors.push(`Plugin '${pluginName}' depends on '${dep}' which is not registered`);
          result.valid = false;
        } else {
          checkCircular(dep, [...path, pluginName]);
        }
      }

      recursionStack.delete(pluginName);
    };

    for (const pluginName of this.plugins.keys()) {
      if (!visited.has(pluginName)) {
        checkCircular(pluginName);
      }
    }

    return result;
  }

  /**
   * Get plugins sorted by dependency order (topological sort)
   * @returns {Array} Sorted array of plugin names
   */
  getDependencyOrder() {
    const sorted = [];
    const visited = new Set();
    const visiting = new Set();

    const visit = (pluginName) => {
      if (visiting.has(pluginName)) {
        throw new Error(`Circular dependency detected involving '${pluginName}'`);
      }
      
      if (visited.has(pluginName)) {
        return;
      }

      visiting.add(pluginName);
      
      const dependencies = this.dependencyGraph.get(pluginName) || [];
      for (const dep of dependencies) {
        if (this.has(dep)) {
          visit(dep);
        }
      }

      visiting.delete(pluginName);
      visited.add(pluginName);
      sorted.push(pluginName);
    };

    for (const pluginName of this.plugins.keys()) {
      if (!visited.has(pluginName)) {
        visit(pluginName);
      }
    }

    return sorted;
  }

  /**
   * Update plugin state
   * @param {string} name - Plugin name
   * @param {string} state - New state (registered, active, error, disabled)
   */
  setState(name, state) {
    const plugin = this.plugins.get(name);
    if (plugin) {
      plugin.state = state;
      plugin.stateChangedAt = new Date().toISOString();
    }
  }

  /**
   * Get plugin statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    const plugins = Array.from(this.plugins.values());
    return {
      total: plugins.length,
      byState: plugins.reduce((acc, p) => {
        acc[p.state] = (acc[p.state] || 0) + 1;
        return acc;
      }, {}),
      withErrors: plugins.filter(p => p.errors.length > 0).length,
      totalLoadTime: plugins.reduce((sum, p) => sum + (p.loadTime || 0), 0),
      averageLoadTime: plugins.length > 0 
        ? plugins.reduce((sum, p) => sum + (p.loadTime || 0), 0) / plugins.length 
        : 0
    };
  }

  /**
   * Unregister a plugin
   * @param {string} name - Plugin name
   * @returns {boolean} Success status
   */
  unregister(name) {
    if (this.plugins.delete(name)) {
      this.dependencyGraph.delete(name);
      this.loadOrder = this.loadOrder.filter(n => n !== name);
      return true;
    }
    return false;
  }
}
