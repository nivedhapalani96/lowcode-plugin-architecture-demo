import { PluginPlatform } from "../src/core/index.js";

async function main() {
  const platform = new PluginPlatform();
  await platform.init();

  console.log("Discovered plugins:");
  for (const manifest of platform.listPlugins()) {
    console.log(`- ${manifest.name} (${manifest.version}): ${manifest.description}`);
  }
}

main().catch((err) => {
  console.error("Failed to list plugins:", err);
  process.exit(1);
});
