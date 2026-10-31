let client, connecting;
function configured(env = process.env) {
  return Boolean(env.MONGODB_URI && !env.MONGODB_URI.includes('<'));
}
async function database() {
  if (!configured()) throw new Error('DATABASE_NOT_CONFIGURED');
  if (!connecting) {
    connecting = (async () => {
      const { MongoClient } = require('mongodb');
      client = new MongoClient(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 15000, connectTimeoutMS: 10000, maxPoolSize: 10, family: 4,
        // Require modern TLS while allowing the server to negotiate TLS 1.3.
        secureContext: require('node:tls').createSecureContext({ minVersion: 'TLSv1.2' })
      });
      await client.connect();
      return client.db(process.env.MONGODB_DB || 'prismai');
    })().catch(async error => {
      const reasons = [...(error.reason?.servers?.values() || [])].map(server => ({
        type: server.error?.name || server.type,
        code: server.error?.code || null,
        cause: server.error?.cause?.code || null
      }));
      // Log only error classifications; never connection strings or driver messages.
      console.warn(JSON.stringify({ event: 'database_connection_failed', type: error.name, code: error.code || null, reasons }));
      if (client) await client.close().catch(() => {});
      client = undefined;
      connecting = undefined;
      // Driver errors may contain credentials; never forward them.
      throw new Error('DATABASE_UNAVAILABLE');
    });
  }
  return connecting;
}
async function health() {
  if (!configured()) return { status: 'not_configured' };
  try {
    const db = await database();
    await db.command({ ping: 1 });
    return { status: 'connected' };
  } catch { return { status: 'unavailable' }; }
}
async function close() {
  if (client) await client.close();
  client = undefined;
  connecting = undefined;
}
module.exports = { configured, database, health, close };
