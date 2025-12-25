import { PluginPlatform } from "../src/core/index.js";

async function main() {
  console.log("🔍 Discovering and loading plugins...\n");

  const platform = new PluginPlatform();
  const initResult = await platform.init();

  console.log("📦 Discovered Plugins:\n");
  console.log(`Total: ${initResult.plugins.total}\n`);

  for (const manifest of platform.listPlugins()) {
    const plugin = platform.getPlugin(manifest.name);
    
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`📌 ${manifest.name} v${manifest.version}`);
    console.log(`   Description: ${manifest.description || 'N/A'}`);
    console.log(`   Entry Point: ${manifest.entry}`);
    console.log(`   Hooks: ${manifest.hooks.join(', ')}`);
    console.log(`   Priority: ${manifest.priority ?? 100} (lower = higher priority)`);
    console.log(`   State: ${plugin.state}`);
    console.log(`   Load Time: ${plugin.loadTime}ms`);
    
    if (manifest.dependencies && manifest.dependencies.length > 0) {
      console.log(`   Dependencies: ${manifest.dependencies.join(', ')}`);
    }
    
    if (manifest.capabilities) {
      const caps = Object.entries(manifest.capabilities)
        .filter(([_, value]) => value === true)
        .map(([key]) => key);
      if (caps.length > 0) {
        console.log(`   Capabilities: ${caps.join(', ')}`);
      }
    }
    
    if (plugin.errors && plugin.errors.length > 0) {
      console.log(`   ⚠️  Errors: ${plugin.errors.length}`);
      plugin.errors.forEach(err => {
        console.log(`      - ${err.error}`);
      });
    }
    
    console.log();
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("\n📊 Summary:");
  console.log(`   Load Order: ${initResult.loadOrder.join(' → ')}`);
  console.log(`   Average Load Time: ${initResult.plugins.averageLoadTime.toFixed(2)}ms`);
  console.log(`   Total Load Time: ${initResult.plugins.totalLoadTime}ms`);
  console.log(`   Plugins with Errors: ${initResult.plugins.withErrors}`);
  
  // Note: Dependency validation is done during initialization
  // In a production system, you might expose this via a public API
  console.log("\n✅ Plugin discovery complete");
}

main().catch((err) => {
  console.error("❌ Failed to list plugins:", err);
  process.exit(1);
});
