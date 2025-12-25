import { PluginPlatform } from "../src/core/index.js";

async function main() {
  console.log("🚀 Initializing Plugin Platform...\n");

  const platform = new PluginPlatform({
    eventBus: {
      enableHistory: true,
      maxHistorySize: 50
    }
  });

  const initResult = await platform.init();
  
  console.log("✅ Platform initialized successfully!");
  console.log(`   Init time: ${initResult.initTime}ms`);
  console.log(`   Plugins loaded: ${initResult.plugins.total}`);
  console.log(`   Load order: ${initResult.loadOrder.join(' → ')}\n`);

  console.log("📦 Loaded plugins:");
  for (const manifest of platform.listPlugins()) {
    const plugin = platform.getPlugin(manifest.name);
    console.log(`   - ${manifest.name} v${manifest.version}`);
    console.log(`     Description: ${manifest.description}`);
    console.log(`     Hooks: ${manifest.hooks.join(', ')}`);
    console.log(`     Priority: ${manifest.priority ?? 100}`);
    console.log(`     Load time: ${plugin.loadTime}ms`);
    console.log(`     State: ${plugin.state}\n`);
  }

  const record = {
    id: "order_1001",
    price: 499,
    quantity: 2,
    note: "Sample order"
  };

  console.log("📝 Record before 'beforeSave' hooks:");
  console.log(JSON.stringify(record, null, 2));
  console.log();

  const emitResult = await platform.emit("beforeSave", record, {
    stopOnError: false
  });

  console.log("📝 Record after 'beforeSave' hooks:");
  console.log(JSON.stringify(record, null, 2));
  console.log();

  console.log("📊 Event execution results:");
  console.log(`   Success: ${emitResult.success}`);
  console.log(`   Handlers executed: ${emitResult.executed}`);
  console.log(`   Duration: ${emitResult.duration}ms`);
  if (emitResult.errors.length > 0) {
    console.log(`   Errors: ${emitResult.errors.length}`);
    emitResult.errors.forEach(err => {
      console.log(`     - ${err.pluginName}: ${err.error}`);
    });
  }
  console.log();

  console.log("💾 At this point, a real low-code platform would persist the record to the database.\n");

  // Show platform statistics
  const stats = platform.getStats();
  console.log("📈 Platform Statistics:");
  console.log(`   Total events: ${stats.events.total}`);
  console.log(`   Total errors: ${stats.events.errors}`);
  console.log(`   Plugin stats:`, stats.plugins);
  console.log();

  // Cleanup
  await platform.shutdown();
  console.log("👋 Platform shutdown complete.");
}

main().catch((err) => {
  console.error("❌ Demo failed:", err);
  process.exit(1);
});
