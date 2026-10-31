const { test } = require('node:test');
const assert = require('node:assert/strict');
const { configured, health } = require('./database.cjs');
test('placeholder credentials are not a configured connection', () => {
  assert.equal(configured({}), false);
  assert.equal(configured({ MONGODB_URI: 'mongodb+srv://<user>:<password>@<host>/prismai' }), false);
  assert.equal(configured({ MONGODB_URI: 'mongodb://localhost:27017/prismai' }), true);
});
test('health does not disclose connection configuration', async () => {
  const original = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  try { assert.deepEqual(await health(), { status: 'not_configured' }); }
  finally { if (original !== undefined) process.env.MONGODB_URI = original; }
});
