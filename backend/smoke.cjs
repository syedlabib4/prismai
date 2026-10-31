const { catalog, generate } = require('./providers.cjs');
const db = require('./database.cjs');
(async () => {
  console.log('Database:', JSON.stringify(await db.health()));
  const results = await Promise.all(catalog().map(p => generate(p.id, [{ role: 'user', content: 'Reply with only the word OK.' }], { maxOutputTokens: 64 })));
  for (const r of results) console.log(JSON.stringify({ provider: r.provider, ok: r.ok, error: r.error, latencyMs: r.latencyMs, text: r.ok ? r.text.slice(0,80) : undefined }));
  await db.close();
})().catch(() => { console.error('Smoke check failed.'); process.exitCode = 1; });
