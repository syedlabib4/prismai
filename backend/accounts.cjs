const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const digest = x => crypto.createHash('sha256').update(x).digest('hex');
const tokenFrom = req => String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('prism_session='))?.slice(14);
function cookie(res, token, age = 2592000) {
  res.setHeader('Set-Cookie', `prism_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${process.env.VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}
async function passwordHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  const key = await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });
  return `${salt}:${key.toString('hex')}`;
}
async function passwordMatches(password, encoded) {
  const [salt, key] = String(encoded).split(':');
  if (!/^[a-f0-9]{32}$/.test(salt || '') || !/^[a-f0-9]{128}$/.test(key || '')) return false;
  const candidate = await passwordHash(password, salt);
  return crypto.timingSafeEqual(Buffer.from(candidate.split(':')[1], 'hex'), Buffer.from(key, 'hex'));
}
async function current(req, db) {
  const token = tokenFrom(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db.collection('sessions').findOne({ _id: digest(token), expiresAt: { $gt: new Date() } });
}
async function issue(req, res, db, owner, userId) {
  const old = tokenFrom(req), token = crypto.randomBytes(32).toString('hex');
  await db.collection('sessions').insertOne({ _id: digest(token), owner, userId, createdAt: new Date(), expiresAt: new Date(Date.now() + 30 * 86400000) });
  if (old) await db.collection('sessions').deleteOne({ _id: digest(old) });
  cookie(res, token);
}
async function throttle(req, db) {
  const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0];
  const key = `auth:${digest(ip)}:${Math.floor(Date.now()/900000)}`;
  await db.collection('limits').updateOne({ _id:key }, { $setOnInsert:{used:0,expiresAt:new Date(Date.now()+1800000)} }, {upsert:true});
  if (!await db.collection('limits').findOneAndUpdate({_id:key,used:{$lt:12}},{$inc:{used:1}},{returnDocument:'after'})) throw Object.assign(new Error('Too many sign-in attempts. Retry in 15 minutes.'),{status:429});
}
async function audit(db, owner, event, details = {}) {
  await db.collection('audit').insertOne({ owner, event, details, at:new Date(), expiresAt:new Date(Date.now()+90*86400000) });
}
async function handle(req, res, db, path, input, fail) {
  await db.collection('users').createIndex({ email:1 }, {unique:true});
  const row = await current(req, db);
  if (path === '/api/auth/me' && req.method === 'GET') {
    const user = row?.userId ? await db.collection('users').findOne({_id:row.userId},{projection:{name:1,email:1}}) : null;
    return { user:user ? {id:user._id,name:user.name,email:user.email,emailVerified:false} : null };
  }
  if (path === '/api/auth/logout' && req.method === 'POST') {
    if (row) await db.collection('sessions').deleteOne({_id:row._id});
    cookie(res,'',0);
    return {ok:true};
  }
  if (!['/api/auth/register','/api/auth/login'].includes(path) || req.method !== 'POST') fail(404,'NOT_FOUND');
  if (!input || typeof input.email !== 'string' || input.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || typeof input.password !== 'string' || input.password.length<12 || input.password.length>128) fail(400,'Enter a valid email and a password of 12–128 characters.');
  await throttle(req,db);
  const email = input.email.trim().toLowerCase();
  let user;
  if (path.endsWith('register')) {
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.length>80) fail(400,'Enter your name (up to 80 characters).');
    user = {_id:crypto.randomUUID(),email,name:input.name.trim(),passwordHash:await passwordHash(input.password),createdAt:new Date()};
    try { await db.collection('users').insertOne(user); } catch(e) { if(e.code===11000) fail(409,'An account with this email already exists.'); throw e; }
    // Registering explicitly attaches this browser's existing guest workspace.
    if (row && !row.userId) {
      const previous = row.owner || row._id;
      for (const collection of ['conversations','documents','chunks','audit','scenes','experiments']) await db.collection(collection).updateMany({owner:previous},{$set:{owner:'account:'+user._id}});
    }
  } else {
    user = await db.collection('users').findOne({email});
    // Do the expensive calculation even for unknown accounts.
    const encoded = user?.passwordHash || ('0'.repeat(32)+':'+ '0'.repeat(128));
    if (!await passwordMatches(input.password,encoded) || !user) fail(401,'Email or password is incorrect.');
  }
  await issue(req,res,db,'account:'+user._id,user._id);
  await audit(db,'account:'+user._id,path.endsWith('register')?'account_created':'signed_in');
  return {user:{id:user._id,name:user.name,email:user.email,emailVerified:false}};
}
module.exports={current,handle,audit,passwordHash,passwordMatches};
