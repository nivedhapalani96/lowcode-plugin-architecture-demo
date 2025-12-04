import { PluginPlatform } from "../src/core/index.js";

async function main() {
  const platform = new PluginPlatform();
  await platform.init();

  console.log("Loaded plugins:");
  console.log(platform.listPlugins());

  const record = {
    id: "order_1001",
    price: 499,
    quantity: 2,
    note: "Sample order"
  };

  console.log("\nRecord before 'beforeSave' hooks:");
  console.log(record);

  await platform.emit("beforeSave", record);

  console.log("\nRecord after 'beforeSave' hooks:");
  console.log(record);

  console.log("\nAt this point, a real low-code platform would persist the record to the database.");
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
