import fs from "fs";
import path from "path";
import url from "url";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

function validateManifest(manifest) {
  if (!manifest.name) throw new Error("Manifest missing 'name'");
  if (!manifest.entry) throw new Error(`Manifest for ${manifest.name} is missing 'entry'`);
  if (!Array.isArray(manifest.hooks)) {
    throw new Error(`Manifest for ${manifest.name} must declare 'hooks' as an array`);
  }
}

function createSandboxAPI(manifest) {
  return {
    log: (...args) => console.log(`[plugin:${manifest.name}]`, ...args),
    capabilities: manifest.capabilities || {}
  };
}

export async function loadPluginsFromDir(pluginsDir) {
  const pluginDirs = fs.readdirSync(pluginsDir).filter((entry) => {
    const fullPath = path.join(pluginsDir, entry);
    return fs.statSync(fullPath).isDirectory();
  });

  const loaded = [];

  for (const dir of pluginDirs) {
    const manifestPath = path.join(pluginsDir, dir, "manifest.json");
    if (!fs.existsSync(manifestPath)) {
      console.warn(`Skipping plugin '${dir}': manifest.json not found`);
      continue;
    }

    const raw = fs.readFileSync(manifestPath, "utf-8");
    const manifest = JSON.parse(raw);
    validateManifest(manifest);

    const entryPath = path.join(pluginsDir, dir, manifest.entry);
    const module = await import(url.pathToFileURL(entryPath).href);

    if (typeof module.default !== "function") {
      throw new Error(`Plugin ${manifest.name} does not export a default function`);
    }

    const api = createSandboxAPI(manifest);
    const instance = module.default(api);

    loaded.push({ manifest, instance });
  }

  return loaded;
}
