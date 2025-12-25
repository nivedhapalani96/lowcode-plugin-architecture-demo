# Low-Code Plugin Architecture Demo

> **Enterprise-Grade Modular Plugin System** - A production-ready, extensible plugin architecture designed for low-code platforms, featuring dependency management, lifecycle tracking, priority-based execution, and comprehensive error handling.

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

📖 **Read the detailed blog post**: [Designing a Modular Plugin Architecture for Low-Code Platforms](https://medium.com/@nivedhapalani08/designing-a-modular-plugin-architecture-for-low-code-platforms-6bb8590246e4)

## 🎯 Overview

This repository demonstrates a **production-ready plugin architecture** suitable for building extensible low-code platforms, content management systems, and any application requiring a robust plugin ecosystem. The architecture emphasizes:

- **🔌 Modular Design**: Clean separation of concerns with pluggable components
- **🔄 Lifecycle Management**: Complete plugin lifecycle from discovery to shutdown
- **🔗 Dependency Resolution**: Automatic dependency ordering and circular dependency detection
- **⚡ Priority-Based Execution**: Control plugin execution order via priority system
- **🛡️ Error Isolation**: Plugin failures don't crash the entire system
- **📊 Observability**: Built-in metrics, logging, and event history
- **🔒 Sandboxed APIs**: Secure plugin execution with capability-based access control

## 📋 Table of Contents

- [Architecture](#architecture)
- [Core Concepts](#core-concepts)
- [Getting Started](#getting-started)
- [Plugin Development](#plugin-development)
- [API Reference](#api-reference)
- [Advanced Features](#advanced-features)
- [Best Practices](#best-practices)
- [Examples](#examples)

## 🏗️ Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                    PluginPlatform                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │  EventBus    │  │   Registry   │  │    Loader    │     │
│  │              │  │              │  │              │     │
│  │ - Priority   │  │ - Lifecycle  │  │ - Discovery  │     │
│  │ - Middleware │  │ - Dependencies│ │ - Validation │     │
│  │ - History    │  │ - Stats      │  │ - Sandboxing │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
        ┌─────────────────────────────────────┐
        │         Plugin Instances             │
        │  ┌──────────┐  ┌──────────┐        │
        │  │ Plugin A │  │ Plugin B │  ...   │
        │  └──────────┘  └──────────┘        │
        └─────────────────────────────────────┘
```

### Component Responsibilities

#### **PluginPlatform** (Main Orchestrator)
- Coordinates plugin discovery, loading, and registration
- Manages platform lifecycle (init, shutdown)
- Provides unified API for event emission and plugin access
- Tracks platform-wide statistics and metrics

#### **EventBus** (Event System)
- Priority-based handler execution
- Middleware support for cross-cutting concerns
- Error isolation (one handler failure doesn't stop others)
- Event history and debugging capabilities
- Timeout support for long-running handlers

#### **PluginRegistry** (Plugin Management)
- Stores plugin metadata and instances
- Tracks plugin lifecycle states (registered, active, error, disabled)
- Dependency graph management and validation
- Topological sorting for dependency-ordered execution
- Plugin statistics and health monitoring

#### **Loader** (Plugin Discovery)
- Discovers plugins from directory structure
- Validates manifest schemas and types
- Loads and initializes plugin modules
- Creates sandboxed API for each plugin
- Handles errors gracefully with configurable strategies

## 🧩 Core Concepts

### 1. Plugin Manifest

Every plugin must declare a `manifest.json` file that describes its metadata, capabilities, and behavior:

```json
{
  "name": "my-plugin",
  "version": "1.0.0",
  "description": "Plugin description",
  "entry": "./index.js",
  "hooks": ["beforeSave", "afterSave"],
  "priority": 50,
  "enabled": true,
  "dependencies": ["other-plugin"],
  "capabilities": {
    "readRecord": true,
    "writeRecord": true
  },
  "config": {
    "customSetting": "value"
  }
}
```

**Required Fields:**
- `name`: Unique plugin identifier
- `version`: Semantic version (e.g., "1.0.0")
- `entry`: Path to plugin entry point (relative to plugin directory)
- `hooks`: Array of hook names this plugin subscribes to

**Optional Fields:**
- `priority`: Execution priority (lower = higher priority, default: 100)
- `enabled`: Enable/disable plugin (default: true)
- `dependencies`: Array of plugin names this plugin depends on
- `capabilities`: Object declaring plugin capabilities
- `config`: Plugin-specific configuration object
- `timeout`: Handler timeout in milliseconds

### 2. Plugin Implementation

Plugins export a default function that receives a sandboxed API and returns hook handlers:

```javascript
export default function myPlugin(api) {
  // Access plugin API
  api.log('Plugin initializing');
  api.warn('Warning message');
  api.error('Error message');
  
  // Access capabilities
  if (api.capabilities.writeRecord) {
    // Safe to write
  }
  
  // Access configuration
  const setting = api.config.customSetting;
  
  // Return hook handlers
  return {
    async beforeSave(record) {
      // Modify record before save
      record.modified = true;
      api.log('Record modified');
    },
    
    async afterSave(record) {
      // Post-save logic
      api.log('Record saved:', record.id);
    }
  };
}
```

### 3. Hook System

Hooks are events that plugins can subscribe to. The platform emits hooks at specific lifecycle points:

- **beforeSave**: Executed before a record is saved (allows modification)
- **afterSave**: Executed after a record is saved (read-only)
- **platform:shutdown**: Executed during platform shutdown (cleanup)

Plugins execute in priority order (lower priority number = executes first).

### 4. Dependency Management

Plugins can declare dependencies on other plugins:

```json
{
  "name": "plugin-b",
  "dependencies": ["plugin-a"]
}
```

The platform automatically:
- Validates all dependencies exist
- Detects circular dependencies
- Orders plugin execution based on dependency graph
- Loads dependencies before dependents

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/nivedhapalani96/lowcode-plugin-architecture-demo.git
cd lowcode-plugin-architecture-demo

# Install dependencies (none required, but keeps workflow familiar)
npm install
```

### Running Examples

```bash
# Run the main demo
npm run demo

# List all discovered plugins
npm run list:plugins
```

## 🔧 Plugin Development

### Creating a New Plugin

1. **Create plugin directory:**
   ```bash
   mkdir -p src/plugins/my-plugin
   ```

2. **Create manifest.json:**
   ```json
   {
     "name": "my-plugin",
     "version": "1.0.0",
     "description": "My awesome plugin",
     "entry": "./index.js",
     "hooks": ["beforeSave"],
     "priority": 100
   }
   ```

3. **Implement plugin (index.js):**
   ```javascript
   export default function myPlugin(api) {
     api.log('My plugin loaded');
     
     return {
       async beforeSave(record) {
         // Your logic here
         record.processedBy = 'my-plugin';
       }
     };
   }
   ```

4. **Test your plugin:**
   ```bash
   npm run demo
   ```

### Plugin API Reference

The `api` object provided to plugins includes:

#### Logging
- `api.log(...args)`: Log informational messages
- `api.warn(...args)`: Log warnings
- `api.error(...args)`: Log errors

#### Metadata
- `api.manifest`: Read-only plugin manifest
- `api.capabilities`: Read-only capabilities object
- `api.config`: Plugin configuration object

#### Platform Access
- `api.platform.emit(eventName, payload)`: Emit custom events
- `api.platform.getPlugin(name)`: Get another plugin instance

#### Utilities
- `api.utils.validate(value, schema)`: Validate values
- `api.utils.clone(obj)`: Deep clone objects

## 📚 API Reference

### PluginPlatform

#### Constructor

```javascript
const platform = new PluginPlatform(options);
```

**Options:**
- `pluginsDir` (string): Custom plugins directory path
- `eventBus` (object): EventBus configuration
  - `enableHistory` (boolean): Enable event history
  - `maxHistorySize` (number): Max history entries
  - `defaultPriority` (number): Default handler priority
- `loader` (object): Loader configuration
  - `enabledOnly` (boolean): Only load enabled plugins
  - `validateDependencies` (boolean): Validate dependencies
  - `onError` (string): Error handling strategy ('warn', 'throw', 'skip')

#### Methods

##### `async init(options)`
Initialize the platform and load all plugins.

```javascript
const result = await platform.init();
// Returns: { initialized, initTime, plugins, loadOrder }
```

##### `async emit(eventName, payload, options)`
Emit an event to all registered handlers.

```javascript
const result = await platform.emit('beforeSave', record, {
  stopOnError: false,
  timeout: 5000
});
// Returns: { success, executed, errors, duration }
```

##### `listPlugins()`
Get all registered plugin manifests.

```javascript
const plugins = platform.listPlugins();
```

##### `getPlugin(name)`
Get a specific plugin by name.

```javascript
const plugin = platform.getPlugin('my-plugin');
```

##### `getStats()`
Get platform statistics.

```javascript
const stats = platform.getStats();
// Returns: { initTime, totalEvents, totalErrors, plugins }
```

##### `use(middleware)`
Add event bus middleware.

```javascript
platform.use(async (payload, next) => {
  console.log('Before handlers');
  await next();
  console.log('After handlers');
});
```

##### `async shutdown()`
Shutdown the platform and cleanup.

```javascript
await platform.shutdown();
```

## 🎯 Advanced Features

### Priority-Based Execution

Control plugin execution order using the `priority` field:

```json
{
  "name": "high-priority-plugin",
  "priority": 10,  // Executes first (lower number = higher priority)
  "hooks": ["beforeSave"]
}
```

### Middleware

Add cross-cutting concerns using middleware:

```javascript
platform.use(async (payload, next) => {
  const start = Date.now();
  await next();
  console.log(`Event took ${Date.now() - start}ms`);
});
```

### Error Handling Strategies

Configure how the loader handles plugin errors:

```javascript
const platform = new PluginPlatform({
  loader: {
    onError: 'warn'  // Options: 'warn', 'throw', 'skip'
  }
});
```

### Event History

Enable event history for debugging:

```javascript
const platform = new PluginPlatform({
  eventBus: {
    enableHistory: true,
    maxHistorySize: 100
  }
});

// Access history
const history = platform.eventBus.getHistory();
```

### Dependency Validation

The platform automatically validates dependencies:

```javascript
// Circular dependency detection
// Missing dependency detection
// Automatic topological sorting
```

## 💡 Best Practices

### 1. Plugin Design

- **Single Responsibility**: Each plugin should do one thing well
- **Idempotency**: Hook handlers should be idempotent when possible
- **Error Handling**: Always handle errors gracefully within plugins
- **Logging**: Use appropriate log levels (log, warn, error)

### 2. Performance

- **Async Operations**: Use async/await for I/O operations
- **Timeouts**: Set reasonable timeouts for long-running operations
- **Priority**: Use priority to optimize critical path execution
- **Lazy Loading**: Defer heavy initialization until needed

### 3. Security

- **Capability Checks**: Always check capabilities before operations
- **Input Validation**: Validate and sanitize inputs
- **Sandboxing**: Don't expose sensitive platform internals
- **Dependencies**: Minimize plugin dependencies

### 4. Testing

- **Unit Tests**: Test plugin logic in isolation
- **Integration Tests**: Test plugin interactions
- **Error Scenarios**: Test error handling paths
- **Performance Tests**: Monitor plugin performance

### 5. Documentation

- **Clear Descriptions**: Write clear plugin descriptions
- **Hook Documentation**: Document what each hook does
- **Configuration**: Document configuration options
- **Examples**: Provide usage examples

## 📖 Examples

### Example 1: Basic Plugin

```javascript
// src/plugins/hello-world/index.js
export default function helloWorldPlugin(api) {
  return {
    async beforeSave(record) {
      record.greeting = 'Hello, World!';
      api.log('Added greeting to record');
    }
  };
}
```

### Example 2: Plugin with Dependencies

```json
// src/plugins/advanced-plugin/manifest.json
{
  "name": "advanced-plugin",
  "version": "1.0.0",
  "description": "Depends on another plugin",
  "entry": "./index.js",
  "hooks": ["beforeSave"],
  "dependencies": ["hello-world"],
  "priority": 50
}
```

### Example 3: Plugin with Configuration

```javascript
// src/plugins/configurable-plugin/index.js
export default function configurablePlugin(api) {
  const prefix = api.config.prefix || 'PREFIX';
  
  return {
    async beforeSave(record) {
      record.id = `${prefix}-${record.id}`;
      api.log(`Prefixed ID with: ${prefix}`);
    }
  };
}
```

### Example 4: Error Handling

```javascript
export default function robustPlugin(api) {
  return {
    async beforeSave(record) {
      try {
        // Risky operation
        if (!record.data) {
          throw new Error('Missing data');
        }
        // Process record
      } catch (error) {
        api.error('Failed to process record:', error.message);
        // Don't re-throw - allow other plugins to continue
      }
    }
  };
}
```

## 🏢 Production Considerations

For production deployments, consider:

1. **Monitoring**: Add metrics collection (Prometheus, DataDog, etc.)
2. **Logging**: Integrate with centralized logging (ELK, Splunk, etc.)
3. **Security**: Implement plugin signing and verification
4. **Performance**: Add caching, rate limiting, and resource quotas
5. **Testing**: Comprehensive test coverage and CI/CD pipelines
6. **Documentation**: API documentation and developer guides
7. **Versioning**: Plugin version management and migration strategies
8. **Rollback**: Ability to disable/rollback problematic plugins

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

This architecture is inspired by:
- WordPress plugin system
- VS Code extension architecture
- Webpack plugin system
- Modern microservices patterns

---

**Built with ❤️ for extensible platforms**
