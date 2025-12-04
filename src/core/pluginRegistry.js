export class PluginRegistry {
  constructor() {
    this.plugins = new Map();
  }

  register(manifest, instance) {
    this.plugins.set(manifest.name, { manifest, instance });
  }

  get(name) {
    return this.plugins.get(name);
  }

  list() {
    return Array.from(this.plugins.values()).map(p => p.manifest);
  }
}
