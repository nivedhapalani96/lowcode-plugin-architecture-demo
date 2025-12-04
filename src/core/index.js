import path from "path";
import url from "url";
import { EventBus } from "./eventBus.js";
import { PluginRegistry } from "./pluginRegistry.js";
import { loadPluginsFromDir } from "./loader.js";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export class PluginPlatform {
  constructor() {
    this.eventBus = new EventBus();
    this.registry = new PluginRegistry();
  }

  async init() {
    const pluginsDir = path.join(__dirname, "..", "plugins");
    const loadedPlugins = await loadPluginsFromDir(pluginsDir);

    for (const { manifest, instance } of loadedPlugins) {
      this.registry.register(manifest, instance);
      this.registerHooks(manifest, instance);
    }
  }

  registerHooks(manifest, instance) {
    for (const hook of manifest.hooks) {
      if (typeof instance[hook] !== "function") {
        console.warn(`Plugin ${manifest.name} declares hook '${hook}' but does not implement it.`);
        continue;
      }

      this.eventBus.on(hook, async (payload) => {
        try {
          await instance[hook](payload);
        } catch (err) {
          console.error(`Error in plugin '${manifest.name}' hook '${hook}':`, err.message);
        }
      });
    }
  }

  async emit(eventName, payload) {
    await this.eventBus.emit(eventName, payload);
  }

  listPlugins() {
    return this.registry.list();
  }
}
