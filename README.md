# Low-Code Plugin Architecture Demo

This repository contains a minimal, focused example of how to design and implement a modular plugin architecture suitable for low-code and extensible platforms.

It illustrates core concepts such as:

- Plugin manifests and metadata
- Plugin discovery and loading
- A plugin registry
- An event bus / hook system
- A simple execution lifecycle (load → register → execute)
- Basic safety boundaries (declared capabilities)

The code is intentionally small and readable so that the architectural ideas are clear.

## Project Structure

```text
lowcode-plugin-architecture-demo/
├── package.json
├── README.md
├── src/
│   ├── core/
│   │   ├── eventBus.js
│   │   ├── pluginRegistry.js
│   │   ├── loader.js
│   │   └── index.js
│   └── plugins/
│       ├── computed-total/
│       │   ├── manifest.json
│       │   └── index.js
│       └── timestamp-audit/
│           ├── manifest.json
│           └── index.js
└── examples/
    ├── demo.js
    └── list-plugins.js
```

## Concepts Demonstrated

### 1. Plugin Manifest

Each plugin declares its metadata, capabilities, and which hooks it participates in. Example (`src/plugins/computed-total/manifest.json`):

```json
{
  "name": "computed-total",
  "version": "1.0.0",
  "description": "Adds a computed `total` field based on `price * quantity`.",
  "entry": "./index.js",
  "hooks": ["beforeSave"],
  "capabilities": {
    "readRecord": true,
    "writeRecord": true
  }
}
```

### 2. Plugin Loader

The loader:

- Discovers plugin directories
- Reads and validates manifests
- Dynamically imports plugin modules
- Injects a scoped API object into each plugin

See `src/core/loader.js`.

### 3. Plugin Registry

The registry stores active plugins and exposes simple APIs to list and retrieve them.

See `src/core/pluginRegistry.js`.

### 4. Event Bus / Hook System

The event bus allows plugins to subscribe to events such as `beforeSave` or `afterSave`.

See `src/core/eventBus.js`.

### 5. Examples

- `examples/demo.js` simulates a low-code platform saving a record. It triggers the `beforeSave` hook, allowing plugins to modify the record.
- `examples/list-plugins.js` prints all discovered plugins and their metadata.

## Running the Demo

1. Install dependencies (none are required beyond Node.js itself, but this keeps the workflow familiar):

   ```bash
   npm install
   ```

2. Run the demo to see plugins in action:

   ```bash
   npm run demo
   ```

   You should see console output showing how the `computed-total` and `timestamp-audit` plugins modify the record before it is "saved".

3. List discovered plugins:

   ```bash
   npm run list:plugins
   ```

## Extending the System

To add a new plugin:

1. Create a new directory under `src/plugins/<your-plugin-name>/`.
2. Add a `manifest.json` file that declares:
   - `name`
   - `version`
   - `description`
   - `entry`
   - `hooks`
   - `capabilities` (optional but recommended)
3. Implement your plugin logic in `index.js`, exporting a function that receives the platform API and returns an object containing hook handlers.

Example skeleton:

```js
// src/plugins/my-plugin/index.js
export default function myPlugin(api) {
  return {
    async beforeSave(record) {
      // your logic here
    }
  };
}
```

This project is meant as a starting point and reference implementation — in a production system you would add stricter validation, sandboxing, error reporting, logging, and observability.
