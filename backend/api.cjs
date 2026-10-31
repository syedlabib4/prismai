const crypto = require('node:crypto');
const database = require('./database.cjs');
const providers = require('./providers.cjs');
const accounts = require('./accounts.cjs');
const knowledge = require('./knowledge.cjs');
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
    db.collection('documents').createIndex({ owner: 1, createdAt: -1 }),
    db.collection('chunks').createIndex({owner:1,documentId:1}),
    db.collection('audit').createIndex({expiresAt:1},{expireAfterSeconds:0})
  ]).catch(error => { indexes = undefined; throw error; });
  await indexes;
}
async function session(req, db) {
  const token = String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('prism_session='))?.slice(14);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) fail(401, 'SESSION_REQUIRED');
  const owner = hash(token);
  const row=await db.collection('sessions').findOne({ _id: owner, expiresAt: { $gt: new Date() } });
  if (!row) fail(401, 'SESSION_EXPIRED');
  return row.owner || owner;
}
async function limit(db, owner, units=1) {
  const hour = Math.floor(Date.now() / 3600000), key = `${owner}:${hour}`;
  await db.collection('limits').updateOne({ _id: key }, { $setOnInsert: { used: 0, expiresAt: new Date(Date.now() + 7200000) } }, { upsert: true });
  const updated = await db.collection('limits').findOneAndUpdate({ _id: key, used: { $lte: 60-units } }, { $inc: { used: units } }, { returnDocument: 'after' });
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
    if (path === '/api/providers' && req.method === 'GET') return send(res, 200, { providers: await providers.modelCatalog() });
    if (!['GET', 'POST', 'DELETE'].includes(req.method)) fail(405, 'METHOD_NOT_ALLOWED');
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (!origin || !['https://' + req.headers.host, 'http://' + req.headers.host].includes(origin)) fail(403, 'ORIGIN_REJECTED');
      if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'ORIGIN_REJECTED');
    }
    const db = await database.database();
    await initialize(db);
    if(path.startsWith('/api/auth/'))return send(res,200,await accounts.handle(req,res,db,path,req.method==='POST'?await body(req):null,fail));
    if (path === '/api/session' && req.method === 'POST') {
      try { await session(req, db); return send(res, 200, { ok: true }); } catch (e) { if (e.status !== 401) throw e; }
      const token = crypto.randomBytes(32).toString('hex');
      await db.collection('sessions').insertOne({ _id: hash(token), createdAt: new Date(), expiresAt: new Date(Date.now() + 30 * 86400000) });
      const secure = process.env.VERCEL || process.env.NODE_ENV === 'production';
      res.setHeader('Set-Cookie', `prism_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure ? '; Secure' : ''}`);
      return send(res, 201, { ok: true, identity: 'private-browser-session' });
    }
    const owner = await session(req, db);
    const featurePaths=['/api/audit','/api/knowledge/ask','/api/knowledge/index','/api/verify','/api/disagreements','/api/calculate','/api/scene/generate','/api/scenes','/api/analytics/insights','/api/research','/api/research/evaluate','/api/research/survey','/api/environments'];
    if(featurePaths.includes(path)||path.startsWith('/api/scenes/')){const result=await require('./features.cjs').handle(path,req,db,owner,req.method==='POST'?await body(req):null,fail,limit);if(result!==undefined)return send(res,200,result);}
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
      if (provider !== 'adaptive' && !(await providers.modelCatalog()).some(p => p.id === provider)) fail(400, 'Unknown provider.');
      await limit(db, owner);
      const answer = await providers.chat(provider, messages);
      if (!answer.ok) return send(res, 502, answer);
      const conversationId = validId(input.conversationId) ? input.conversationId : id();
      const existing=await db.collection('conversations').findOne({id:conversationId,owner},{projection:{_id:1}});
      const record = { _id: `${owner}:${conversationId}`, id: conversationId, owner, title: messages.find(m => m.role === 'user').content.slice(0, 70), messages: [...messages.map(m => ({ role: m.role, text: m.content })), { role: 'assistant', text: answer.text, provider: answer.provider, model: answer.model }], updatedAt: new Date() };
      try {
        if(existing)record._id=existing._id;
        await db.collection('conversations').replaceOne({ _id: record._id, owner }, record, { upsert: true });
        await accounts.audit(db,owner,'chat_completed',{provider:answer.provider,model:answer.model,tokens:answer.tokens,masking:input.masking!==false});
        return send(res, 200, { ...answer, conversationId, saved: true });
      } catch { return send(res, 200, { ...answer, conversationId, saved: false, warning: 'Response received, but history could not be saved.' }); }
    }
    if (path === '/api/compare' && req.method === 'POST') {
      const input = await body(req);
      if (!input || typeof input.question !== 'string' || !input.question.trim() || input.question.length > 8000) fail(400, 'Enter a question under 8,000 characters.');
      const modelList=await providers.modelCatalog();
      if (!Array.isArray(input.providers) || input.providers.length < 1 || input.providers.length > 5 || new Set(input.providers).size !== input.providers.length || input.providers.some(p => !modelList.some(d => d.id === p))) fail(400, 'Select between one and five models per request.');
      await limit(db, owner,input.providers.length);
      const question = input.masking === false ? input.question : providers.mask(input.question);
      const results = await Promise.all(input.providers.map(p => providers.generate(p, [{ role: 'user', content: question }])));
      return send(res, 200, { results, verification: 'Not independently verified. Agreement is not proof.' });
    }
    if (path === '/api/documents' && req.method === 'GET') return send(res, 200, { documents: await db.collection('documents').find({ owner }, { projection: { owner: 0 } }).sort({ createdAt: -1 }).limit(20).toArray() });
    if (path === '/api/documents' && req.method === 'POST') {
      const input = await body(req);
      if (await db.collection('documents').countDocuments({ owner }) >= 20) fail(409, 'Document limit reached. Remove a document first.');
      if(input?.allowEmbeddings===true)await limit(db,owner);
      const prepared=await knowledge.prepare(input,fail);
      const doc = { _id: id(), owner, name: input.name, text: prepared.text, indexMode:prepared.indexMode,truncated:prepared.truncated,createdAt: new Date() };
      await db.collection('documents').insertOne(doc);
      await db.collection('chunks').insertMany(prepared.parts.map((p,index)=>({_id:id(),owner,documentId:doc._id,index,...p})));
      await accounts.audit(db,owner,'document_uploaded',{format:input.name.split('.').at(-1),mode:prepared.indexMode,chunks:prepared.parts.length});
      const { owner: ignored, ...safe } = doc;
      return send(res, 201, { document: safe,warning:prepared.warning });
    }
    if (path.startsWith('/api/documents/') && req.method === 'DELETE') {
      const documentId = path.split('/').at(-1);
      if (!validId(documentId)) fail(400, 'Invalid document ID.');
      const deleted = await db.collection('documents').deleteOne({ _id: documentId, owner });
      if(deleted.deletedCount)await db.collection('chunks').deleteMany({documentId,owner});
      return send(res, deleted.deletedCount ? 200 : 404, { ok: Boolean(deleted.deletedCount) });
    }
    fail(404, 'NOT_FOUND');
  } catch (error) {
    const status = error.status || 503;
    send(res, status, { error: error.status ? error.message : 'Backend unavailable. Please retry.' });
  }
}
module.exports = handler;
