export default function computedTotalPlugin(api) {
  api.log("initializing");

  return {
    async beforeSave(record) {
      if (typeof record.price === "number" && typeof record.quantity === "number") {
        record.total = record.price * record.quantity;
        api.log(`computed total: ${record.total}`);
      } else {
        api.log("price or quantity missing, skipping total computation");
      }
    }
  };
}
