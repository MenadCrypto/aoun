/**
 * عَوْن | AOUN — خادم API + استضافة التطبيق.
 * قاعدة بيانات JSON مع تشفير AES-256-GCM للبيانات الحساسة.
 * لا يُرسل أي مفتاح سري إلى المتصفح.
 */
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'aoun.json');
const PORT = Number(process.env.PORT || 3001);

fs.mkdirSync(DATA_DIR, { recursive: true });

const FILE_SECRET = process.env.AOUN_SECRET || '';

function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { users: [], sessions: [], reports: [], audits: [], createdAt: new Date().toISOString() };
  }
}
let db = loadDb();

/* منشورات رسمية من فريق عَوْن عند أول تشغيل (ليست حسابات وهمية) */
if (!db.posts) {
  db.posts = [
    {
      id: 'official-welcome',
      group: 'general',
      kind: 'encourage',
      body: 'مرحباً بك في مجتمع عَوْن. هنا نتحدث باسم مستعار، بلا حكم ولا وصم. لا تشارك معلومات شخصية، ولا تطلب أو تعطِ وصفات دوائية. إن كنت في خطر، استخدم زر النجدة أو خدمات الطوارئ في بلدك.',
      alias: 'فريق عَوْن',
      authorId: 'official',
      createdAt: new Date().toISOString(),
      hearts: 0,
      status: 'visible',
      official: true,
    },
    {
      id: 'official-safety',
      group: 'general',
      kind: 'support',
      body: 'تذكير: التوقف المفاجئ عن الكحول أو المهدئات أو المسكنات الأفيونية قد يكون خطيراً. اطلب تقييماً طبياً أولاً. هذه المجموعة للدعم، وليست بديلاً عن المختص.',
      alias: 'فريق عَوْن',
      authorId: 'official',
      createdAt: new Date().toISOString(),
      hearts: 0,
      status: 'visible',
      official: true,
    },
  ];
  saveDb();
}

function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

/* ---------- التشفير ---------- */
function encKey() {
  if (!FILE_SECRET) return null;
  return crypto.createHash('sha256').update(FILE_SECRET).digest();
}
function encryptJson(obj) {
  const key = encKey();
  if (!key) return { plain: obj };
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function decryptJson(box) {
  if (!box || box.plain !== undefined) return box?.plain ?? null;
  const key = encKey();
  if (!key) return null;
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
}

/* ---------- كلمات المرور والجلسات ---------- */
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}
function verifyPassword(pw, stored) {
  try {
    const [algo, salt, hash] = String(stored).split('$');
    if (algo !== 'scrypt') return false;
    const h = crypto.scryptSync(pw, Buffer.from(salt, 'base64'), 64);
    return crypto.timingSafeEqual(h, Buffer.from(hash, 'base64'));
  } catch {
    return false;
  }
}
const tokenHash = (t) => crypto.createHash('sha256').update(t).digest('hex');

function newSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions.push({ id: crypto.randomUUID(), userId, token: tokenHash(token), createdAt: Date.now() });
  db.sessions = db.sessions.filter((s) => Date.now() - s.createdAt < 1000 * 60 * 60 * 24 * 60);
  saveDb();
  return token;
}
function authUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) return null;
  const s = db.sessions.find((x) => x.token === tokenHash(token));
  if (!s) return null;
  return db.users.find((u) => u.id === s.userId) || null;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

/* ---------- رؤوس الأمان ---------- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  next();
});

const clean = (s, max = 200) => String(s ?? '').trim().slice(0, max);

/* ---------- الحساب ---------- */
app.post('/api/auth/register', (req, res) => {
  const username = clean(req.body?.username, 40).toLowerCase();
  const password = String(req.body?.password || '');
  const alias = clean(req.body?.alias, 40);
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    return res.status(400).json({ error: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل (حروف إنجليزية أو أرقام).' });
  }
  if (password.length < 8) return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
  if (db.users.some((u) => u.username === username)) return res.status(409).json({ error: 'اسم المستخدم مستخدم بالفعل.' });
  const user = {
    id: crypto.randomUUID(),
    username,
    alias: alias || 'رفيق مجهول',
    password: hashPassword(password),
    createdAt: new Date().toISOString(),
    data: null,
    consent: Boolean(req.body?.consent),
  };
  db.users.push(user);
  saveDb();
  res.json({ token: newSession(user.id), alias: user.alias });
});

app.post('/api/auth/login', (req, res) => {
  const username = clean(req.body?.username, 40).toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.users.find((u) => u.username === username);
  if (!user || !verifyPassword(password, user.password)) return res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
  res.json({ token: newSession(user.id), alias: user.alias });
});

app.post('/api/auth/logout', (req, res) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  db.sessions = db.sessions.filter((s) => s.token !== tokenHash(token));
  saveDb();
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'غير مسجل الدخول.' });
  res.json({ alias: u.alias, username: u.username, createdAt: u.createdAt, encrypted: Boolean(encKey()) });
});

/* ---------- المزامنة ---------- */
app.put('/api/sync', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'غير مسجل الدخول.' });
  const payload = req.body?.state;
  if (!payload || typeof payload !== 'object') return res.status(400).json({ error: 'بيانات غير صالحة.' });
  if (JSON.stringify(payload).length > 1_500_000) return res.status(413).json({ error: 'حجم البيانات كبير.' });
  u.data = encryptJson(payload);
  u.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ ok: true, encrypted: Boolean(encKey()), updatedAt: u.updatedAt });
});

app.get('/api/sync', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'غير مسجل الدخول.' });
  res.json({ state: decryptJson(u.data), updatedAt: u.updatedAt || null });
});

app.delete('/api/account', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'غير مسجل الدخول.' });
  db.users = db.users.filter((x) => x.id !== u.id);
  db.sessions = db.sessions.filter((s) => s.userId !== u.id);
  db.reports = db.reports.filter((r) => r.authorId !== u.id);
  saveDb();
  res.json({ ok: true });
});

/* ---------- المجتمع ---------- */
const GROUP_IDS = ['cigarettes', 'drugs', 'meds', 'alcohol', 'porn', 'compulsive', 'digital', 'general'];

app.get('/api/community/:group', (req, res) => {
  const group = GROUP_IDS.includes(req.params.group) ? req.params.group : 'general';
  const posts = db.posts || [];
  res.json({
    posts: posts
      .filter((p) => p.group === group && p.status !== 'removed')
      .slice(-100)
      .map((p) => ({ ...p, id: p.id })),
  });
});

app.post('/api/community/:group', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'سجّل الدخول للمشاركة في المجتمع.' });
  const group = GROUP_IDS.includes(req.params.group) ? req.params.group : 'general';
  const body = clean(req.body?.body, 1200);
  const kind = ['support', 'story', 'encourage'].includes(req.body?.kind) ? req.body.kind : 'support';
  if (body.length < 4) return res.status(400).json({ error: 'الرسالة قصيرة جداً.' });
  db.posts = db.posts || [];
  const post = {
    id: crypto.randomUUID(),
    group,
    kind,
    body,
    alias: u.alias,
    authorId: u.id,
    createdAt: new Date().toISOString(),
    hearts: 0,
    status: 'visible',
    official: false,
  };
  db.posts.push(post);
  saveDb();
  res.json({ post });
});

app.post('/api/community/heart/:id', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'سجّل الدخول أولاً.' });
  const post = (db.posts || []).find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'المنشور غير موجود.' });
  post.hearts = (post.hearts || 0) + 1;
  saveDb();
  res.json({ hearts: post.hearts });
});

app.post('/api/community/report/:id', (req, res) => {
  const u = authUser(req);
  if (!u) return res.status(401).json({ error: 'سجّل الدخول أولاً.' });
  const reason = clean(req.body?.reason, 200);
  db.reports.push({
    id: crypto.randomUUID(),
    postId: req.params.id,
    reporterId: u.id,
    reason,
    createdAt: new Date().toISOString(),
    status: 'open',
  });
  saveDb();
  res.json({ ok: true });
});

/* ---------- لوحة الإدارة ---------- */
app.post('/api/admin/login', (req, res) => {
  const pw = String(req.body?.password || '');
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected) return res.status(503).json({ error: 'كلمة مرور الإدارة غير مضبوطة على الخادم.' });
  if (!pw || !crypto.timingSafeEqual(Buffer.from(crypto.createHash('sha256').update(pw).digest()), Buffer.from(crypto.createHash('sha256').update(expected).digest()))) {
    return res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
  }
  req.session = { admin: true };
  const token = crypto.randomBytes(24).toString('base64url');
  db.audits.push({ id: crypto.randomUUID(), type: 'admin_login', at: new Date().toISOString() });
  db.adminTokens = db.adminTokens || [];
  db.adminTokens.push({ token: tokenHash(token), createdAt: Date.now() });
  saveDb();
  res.json({ token });
});

function isAdmin(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  return (db.adminTokens || []).some((t) => t.token === tokenHash(token) && Date.now() - t.createdAt < 1000 * 60 * 60 * 8);
}

app.get('/api/admin/stats', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'غير مصرح.' });
  const users = db.users || [];
  const states = users.map((u) => decryptJson(u.data)).filter(Boolean);
  const trackCounts = {};
  for (const s of states) for (const t of s.tracks || []) trackCounts[t.id] = (trackCounts[t.id] || 0) + 1;
  res.json({
    users: users.length,
    activeToday: users.filter((u) => u.updatedAt && Date.now() - new Date(u.updatedAt).getTime() < 86400000).length,
    encrypted: Boolean(encKey()),
    trackCounts,
    reports: (db.reports || []).filter((r) => r.status === 'open'),
    posts: (db.posts || []).length,
    registrations: users.slice(-14).map((u) => ({ date: u.createdAt.slice(0, 10) })),
  });
});

app.post('/api/admin/reports/:id/resolve', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'غير مصرح.' });
  const r = (db.reports || []).find((x) => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: 'التبليغ غير موجود.' });
  r.status = 'resolved';
  if (req.body?.removePost) {
    const p = (db.posts || []).find((x) => x.id === r.postId);
    if (p) p.status = 'removed';
  }
  saveDb();
  res.json({ ok: true });
});

/* ---------- الذكاء الاصطناعي (عبر الخادم فقط) ---------- */
app.get('/api/ai/status', (_req, res) => {
  res.json({ remote: Boolean(process.env.ARK_API_KEY && process.env.ARK_MODEL) });
});

app.post('/api/ai/chat', async (req, res) => {
  const key = process.env.ARK_API_KEY;
  const model = process.env.ARK_MODEL;
  if (!key || !model) return res.status(503).json({ error: 'AI_NOT_CONFIGURED' });
  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
  if (!messages.length) return res.status(400).json({ error: 'لا توجد رسائل.' });
  const system = `أنت "رفيق عَوْن"، مساعد دعم عربي للتعافي من الإدمان والعادات القهرية.
قواعد صارمة: لا تشخّص أمراضاً، لا تصف أدوية، لا تنصح بإيقاف الكحول أو البنزوديازيبينات أو الأفيونيات فجأة،
واذكر دائماً أهمية التقييم الطبي عند احتمال اعتماد جسدي. لا تحكم على المستخدم ولا تخوّفه.
عند ذكر أفكار إيذاء النفس أو أعراض انسحاب خطيرة، اطلب الاتصال بالطوارئ أو مختص فوراً.
كن داعماً، عملياً، مختصراً (أقل من 180 كلمة)، بالعربية الفصحى المبسّطة أو الدارجة المغاربية إذا طلب المستخدم.`;
  try {
    const upstream = await fetch(`${process.env.ARK_BASE_URL || 'https://ark.volcengine.com/api/v3'}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, ...messages],
        temperature: 0.6,
        max_tokens: 700,
      }),
    });
    if (!upstream.ok) {
      const text = await upstream.text();
      console.error('AI upstream error', upstream.status, text.slice(0, 500));
      return res.status(502).json({ error: 'AI_UPSTREAM_ERROR' });
    }
    const data = await upstream.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) return res.status(502).json({ error: 'AI_EMPTY' });
    res.json({ text });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'AI_NETWORK' });
  }
});

/* ---------- الملفات الثابتة ---------- */
const DIST = path.join(ROOT, 'dist');
app.use(express.static(DIST, { index: false, maxAge: '1h' }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(DIST, 'index.html'), (err) => {
    if (err) res.status(404).send('Build the app first: npm run build');
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AOUN server on http://0.0.0.0:${PORT} | AI remote: ${Boolean(process.env.ARK_API_KEY)} | encryption: ${Boolean(encKey())}`);
});
