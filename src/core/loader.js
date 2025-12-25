import fs from "fs";
import path from "path";
import url from "url";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

/**
 * Manifest schema validation
 */
const REQUIRED_MANIFEST_FIELDS = ['name', 'version', 'entry', 'hooks'];
const MANIFEST_FIELD_TYPES = {
  name: 'string',
  version: 'string',
  description: 'string',
  entry: 'string',
  hooks: 'array',
  dependencies: 'array',
  capabilities: 'object',
  priority: 'number',
  enabled: 'boolean',
  config: 'object'
};

/**
 * Validate plugin manifest structure and types
 * @param {Object} manifest - Plugin manifest
 * @param {string} pluginPath - Path to plugin directory (for error messages)
 * @throws {Error} If validation fails
 */
function validateManifest(manifest, pluginPath) {
  // Check required fields
  for (const field of REQUIRED_MANIFEST_FIELDS) {
    if (!(field in manifest)) {
      throw new Error(`Plugin manifest at ${pluginPath} is missing required field '${field}'`);
    }
  }

  // Validate field types
  for (const [field, expectedType] of Object.entries(MANIFEST_FIELD_TYPES)) {
    if (field in manifest) {
      const actualType = Array.isArray(manifest[field]) ? 'array' : typeof manifest[field];
      if (actualType !== expectedType) {
        throw new Error(
          `Plugin manifest at ${pluginPath}: field '${field}' must be of type '${expectedType}', got '${actualType}'`
        );
      }
    }
  }

  // Validate hooks array
  if (!Array.isArray(manifest.hooks) || manifest.hooks.length === 0) {
    throw new Error(`Plugin manifest at ${pluginPath}: 'hooks' must be a non-empty array`);
  }

  // Validate hooks are strings
  for (const hook of manifest.hooks) {
    if (typeof hook !== 'string') {
      throw new Error(`Plugin manifest at ${pluginPath}: all hooks must be strings`);
    }
  }

  // Validate dependencies if present
  if (manifest.dependencies) {
    if (!Array.isArray(manifest.dependencies)) {
      throw new Error(`Plugin manifest at ${pluginPath}: 'dependencies' must be an array`);
    }
    for (const dep of manifest.dependencies) {
      if (typeof dep !== 'string') {
        throw new Error(`Plugin manifest at ${pluginPath}: all dependencies must be strings`);
      }
    }
  }

  // Validate version format (semver-like)
  if (manifest.version && !/^\d+\.\d+\.\d+/.test(manifest.version)) {
    console.warn(`Plugin ${manifest.name} has non-semver version: ${manifest.version}`);
  }
}

/**
 * Create a sandboxed API object for plugins
 * @param {Object} manifest - Plugin manifest
 * @param {Object} platform - Platform instance (for advanced features)
 * @returns {Object} Plugin API
 */
function createSandboxAPI(manifest, platform = null) {
  const api = {
    // Logging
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

    // Capabilities
    capabilities: Object.freeze(manifest.capabilities || {}),

    // Plugin metadata
    manifest: Object.freeze({ ...manifest }),

    // Configuration
    config: manifest.config || {},

    // Utility functions
    utils: {
      /**
       * Validate a value against a schema (basic implementation)
       */
      validate: (value, schema) => {
        if (schema === 'string' && typeof value !== 'string') {
          throw new Error(`Expected string, got ${typeof value}`);
        }
        if (schema === 'number' && typeof value !== 'number') {
          throw new Error(`Expected number, got ${typeof value}`);
        }
        if (schema === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) {
          throw new Error(`Expected object, got ${typeof value}`);
        }
        return true;
      },

      /**
       * Deep clone an object
       */
      clone: (obj) => {
        try {
          return JSON.parse(JSON.stringify(obj));
        } catch {
          return obj;
        }
      }
    }
  };

  // Add platform-specific APIs if available
  if (platform) {
    api.platform = {
      emit: (eventName, payload) => platform.emit(eventName, payload),
      getPlugin: (name) => platform.getPlugin(name)
    };
  }

  return Object.freeze(api);
}

/**
 * Load plugins from a directory
 * @param {string} pluginsDir - Directory containing plugins
 * @param {Object} options - Load options
 * @returns {Promise<Object>} Object with plugins array and errors array
 */
export async function loadPluginsFromDir(pluginsDir, options = {}) {
  const {
    enabledOnly = true,
    validateDependencies = true,
    onError = 'warn' // 'warn', 'throw', 'skip'
  } = options;

  if (!fs.existsSync(pluginsDir)) {
    throw new Error(`Plugins directory does not exist: ${pluginsDir}`);
  }

  const pluginDirs = fs.readdirSync(pluginsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

  const loaded = [];
  const errors = [];

  for (const dir of pluginDirs) {
    const pluginPath = path.join(pluginsDir, dir);
    const manifestPath = path.join(pluginPath, "manifest.json");
    
    const loadStartTime = Date.now();
    let manifest, instance;

    try {
      // Check if manifest exists
      if (!fs.existsSync(manifestPath)) {
        if (onError === 'throw') {
          throw new Error(`Manifest not found: ${manifestPath}`);
        }
        if (onError === 'warn') {
          console.warn(`Skipping plugin '${dir}': manifest.json not found`);
        }
        continue;
      }

      // Read and parse manifest
      const raw = fs.readFileSync(manifestPath, "utf-8");
      manifest = JSON.parse(raw);
      
      // Validate manifest
      validateManifest(manifest, pluginPath);

      // Check if plugin is enabled
      if (enabledOnly && manifest.enabled === false) {
        console.log(`Skipping disabled plugin: ${manifest.name}`);
        continue;
      }

      // Validate entry point exists
      const entryPath = path.join(pluginPath, manifest.entry);
      if (!fs.existsSync(entryPath)) {
        throw new Error(`Entry point not found: ${entryPath}`);
      }

      // Dynamically import plugin module
      const moduleUrl = url.pathToFileURL(entryPath).href;
      const module = await import(moduleUrl);

      // Validate plugin exports
      if (typeof module.default !== "function") {
        throw new Error(`Plugin ${manifest.name} does not export a default function`);
      }

      // Create sandbox API (platform will be injected later if needed)
      const api = createSandboxAPI(manifest);
      
      // Initialize plugin
      instance = module.default(api);

      // Validate plugin instance
      if (!instance || typeof instance !== 'object') {
        throw new Error(`Plugin ${manifest.name} must return an object with hook handlers`);
      }

      // Validate hook handlers exist
      const missingHooks = manifest.hooks.filter(hook => typeof instance[hook] !== 'function');
      if (missingHooks.length > 0) {
        console.warn(
          `Plugin ${manifest.name} declares hooks [${missingHooks.join(', ')}] but does not implement them`
        );
      }

      const loadTime = Date.now() - loadStartTime;
      loaded.push({ manifest, instance, loadTime, errors: [] });

    } catch (error) {
      const errorInfo = {
        plugin: dir,
        error: error.message,
        stack: error.stack
      };

      errors.push(errorInfo);

      if (onError === 'throw') {
        throw error;
      } else if (onError === 'warn') {
        console.error(`Failed to load plugin '${dir}':`, error.message);
        if (manifest) {
          loaded.push({ manifest, instance: null, loadTime: Date.now() - loadStartTime, errors: [errorInfo] });
        }
      }
      // 'skip' mode: just continue to next plugin
    }
  }

  // Validate dependencies if requested
  if (validateDependencies && loaded.length > 0) {
    const pluginNames = new Set(loaded.map(p => p.manifest.name));
    for (const { manifest } of loaded) {
      if (manifest.dependencies) {
        for (const dep of manifest.dependencies) {
          if (!pluginNames.has(dep)) {
            const error = `Plugin '${manifest.name}' depends on '${dep}' which is not loaded`;
            if (onError === 'throw') {
              throw new Error(error);
            } else {
              console.warn(error);
            }
          }
        }
      }
    }
  }

  // Sort by priority if specified (lower number = higher priority)
  loaded.sort((a, b) => {
    const priorityA = a.manifest.priority ?? 100;
    const priorityB = b.manifest.priority ?? 100;
    return priorityA - priorityB;
  });

  return { plugins: loaded, errors };
}
