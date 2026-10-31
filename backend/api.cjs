const crypto = require('node:crypto');
const database = require('./database.cjs');
const providers = require('./providers.cjs');
let indexes;
const id = () => crypto.randomUUID();
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const validId = value => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
function fail(code, message) { const e = new Error(message); e.status = code; throw e; }
function send(res, code, data) { res.writeHead(code); res.end(JSON.stringify(data)); }
async function body(req) {
  if (!String(req.headers['content-type'] || '').includes('application/json')) fail(415, 'JSON_REQUIRED');
  if (req.body !== undefined) {
    if (JSON.stringify(req.body).length > 2200000) fail(413, 'BODY_TOO_LARGE');
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  let size = 0, chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2200000) fail(413, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch { fail(400, 'INVALID_JSON'); }
}
async function initialize(db) {
  if (!indexes) indexes = Promise.all([
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('conversations').createIndex({ owner: 1, updatedAt: -1 }),
    db.collection('documents').createIndex({ owner: 1, createdAt: -1 })
  ]).catch(error => { indexes = undefined; throw error; });
  await indexes;
}
async function session(req, db) {
  const token = String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('prism_session='))?.slice(14);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) fail(401, 'SESSION_REQUIRED');
  const owner = hash(token);
  if (!await db.collection('sessions').findOne({ _id: owner, expiresAt: { $gt: new Date() } })) fail(401, 'SESSION_EXPIRED');
  return owner;
}
async function limit(db, owner) {
  const hour = Math.floor(Date.now() / 3600000), key = `${owner}:${hour}`;
  await db.collection('limits').updateOne({ _id: key }, { $setOnInsert: { used: 0, expiresAt: new Date(Date.now() + 7200000) } }, { upsert: true });
  const updated = await db.collection('limits').findOneAndUpdate({ _id: key, used: { $lt: 30 } }, { $inc: { used: 1 } }, { returnDocument: 'after' });
  if (!updated) fail(429, 'Hourly limit reached. Try again later.');
}
async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  try {
    if (path === '/api/health' && req.method === 'GET') {
      const db = await database.health();
      return send(res, db.status === 'connected' ? 200 : 503, { service: 'PrismAI', database: db.status, providers: providers.catalog() });
    }
    if (path === '/api/providers' && req.method === 'GET') return send(res, 200, { providers: providers.catalog() });
    if (!['GET', 'POST', 'DELETE'].includes(req.method)) fail(405, 'METHOD_NOT_ALLOWED');
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (!origin || !['https://' + req.headers.host, 'http://' + req.headers.host].includes(origin)) fail(403, 'ORIGIN_REJECTED');
      if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'ORIGIN_REJECTED');
    }
    const db = await database.database();
    await initialize(db);
    if (path === '/api/session' && req.method === 'POST') {
      try { await session(req, db); return send(res, 200, { ok: true }); } catch (e) { if (e.status !== 401) throw e; }
      const token = crypto.randomBytes(32).toString('hex');
      await db.collection('sessions').insertOne({ _id: hash(token), createdAt: new Date(), expiresAt: new Date(Date.now() + 30 * 86400000) });
      const secure = process.env.VERCEL || process.env.NODE_ENV === 'production';
      res.setHeader('Set-Cookie', `prism_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure ? '; Secure' : ''}`);
      return send(res, 201, { ok: true, identity: 'private-browser-session' });
    }
    const owner = await session(req, db);
    if (path === '/api/conversations' && req.method === 'GET') {
      return send(res, 200, { conversations: await db.collection('conversations').find({ owner }, { projection: { owner: 0 } }).sort({ updatedAt: -1 }).limit(30).toArray() });
    }
    if (path === '/api/conversations' && req.method === 'DELETE') {
      await db.collection('conversations').deleteMany({ owner });
      return send(res, 200, { ok: true });
    }
    if (path === '/api/chat' && req.method === 'POST') {
      const input = await body(req);
      if (!input || !Array.isArray(input.messages) || !input.messages.length || input.messages.length > 30) fail(400, 'Invalid conversation.');
      let total = 0;
      const messages = input.messages.map(m => {
        if (!m || !['user', 'assistant'].includes(m.role) || typeof m.text !== 'string') fail(400, 'Invalid message.');
        total += m.text.length;
        return { role: m.role, content: input.masking === false ? m.text : providers.mask(m.text) };
      });
      if (total > 30000 || messages.at(-1).role !== 'user') fail(400, 'Conversation exceeds limits. Start a new conversation.');
      const provider = input.provider || 'adaptive';
      if (provider !== 'adaptive' && !providers.catalog().some(p => p.id === provider)) fail(400, 'Unknown provider.');
      await limit(db, owner);
      const answer = await providers.chat(provider, messages);
      if (!answer.ok) return send(res, 502, answer);
      const conversationId = validId(input.conversationId) ? input.conversationId : id();
      const record = { _id: `${owner}:${conversationId}`, id: conversationId, owner, title: messages.find(m => m.role === 'user').content.slice(0, 70), messages: [...messages.map(m => ({ role: m.role, text: m.content })), { role: 'assistant', text: answer.text, provider: answer.provider, model: answer.model }], updatedAt: new Date() };
      try {
        await db.collection('conversations').replaceOne({ _id: record._id, owner }, record, { upsert: true });
        return send(res, 200, { ...answer, conversationId, saved: true });
      } catch { return send(res, 200, { ...answer, conversationId, saved: false, warning: 'Response received, but history could not be saved.' }); }
    }
    if (path === '/api/compare' && req.method === 'POST') {
      const input = await body(req);
      if (!input || typeof input.question !== 'string' || !input.question.trim() || input.question.length > 8000) fail(400, 'Enter a question under 8,000 characters.');
      if (!Array.isArray(input.providers) || input.providers.length < 1 || input.providers.length > 5 || new Set(input.providers).size !== input.providers.length || input.providers.some(p => !providers.catalog().some(d => d.id === p))) fail(400, 'Select between one and five providers.');
      await limit(db, owner);
      const question = input.masking === false ? input.question : providers.mask(input.question);
      const results = await Promise.all(input.providers.map(p => providers.generate(p, [{ role: 'user', content: question }])));
      return send(res, 200, { results, verification: 'Not independently verified. Agreement is not proof.' });
    }
    if (path === '/api/documents' && req.method === 'GET') return send(res, 200, { documents: await db.collection('documents').find({ owner }, { projection: { owner: 0 } }).sort({ createdAt: -1 }).limit(20).toArray() });
    if (path === '/api/documents' && req.method === 'POST') {
      const input = await body(req);
      if (!input || typeof input.name !== 'string' || input.name.length > 200 || !/\.(txt|md)$/i.test(input.name) || typeof input.text !== 'string' || !input.text.trim() || Buffer.byteLength(input.text) > 2000000) fail(400, 'Choose a non-empty text or Markdown file under 2 MB.');
      if (await db.collection('documents').countDocuments({ owner }) >= 20) fail(409, 'Document limit reached. Remove a document first.');
      const doc = { _id: id(), owner, name: input.name, text: input.text, createdAt: new Date() };
      await db.collection('documents').insertOne(doc);
      const { owner: ignored, ...safe } = doc;
      return send(res, 201, { document: safe });
    }
    if (path.startsWith('/api/documents/') && req.method === 'DELETE') {
      const documentId = path.split('/').at(-1);
      if (!validId(documentId)) fail(400, 'Invalid document ID.');
      const deleted = await db.collection('documents').deleteOne({ _id: documentId, owner });
      return send(res, deleted.deletedCount ? 200 : 404, { ok: Boolean(deleted.deletedCount) });
    }
    fail(404, 'NOT_FOUND');
  } catch (error) {
    const status = error.status || 503;
    send(res, status, { error: error.status ? error.message : 'Backend unavailable. Please retry.' });
  }
}
module.exports = handler;
