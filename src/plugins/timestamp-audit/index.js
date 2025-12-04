export default function timestampAuditPlugin(api) {
  api.log("initializing");

  return {
    async beforeSave(record) {
      const now = new Date().toISOString();
      if (!record.createdAt) {
        record.createdAt = now;
      }
      record.updatedAt = now;
      api.log(`timestamps set: createdAt=${record.createdAt}, updatedAt=${record.updatedAt}`);
    }
  };
}
