/**
 * عَوْن | AOUN — Cloudflare Worker API + استضافة الملفات الثابتة (D1).
 * يقابل واجهات server/index.mjs نفسها، مع تشفير AES-256-GCM عند ضبط AOUN_SECRET.
 */

const GROUP_IDS = ['cigarettes', 'drugs', 'meds', 'alcohol', 'porn', 'compulsive', 'digital', 'general'];
const GROUPS_SQL = `('cigarettes','drugs','meds','alcohol','porn','compulsive','digital','general')`;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });

const clean = (s, max = 200) => String(s ?? '').trim().slice(0, max);
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/* ---------- تشفير المزامنة ---------- */
async function syncKey(env) {
  const secret = env.AOUN_SECRET;
  if (!secret) return null;
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptJson(env, obj) {
  const key = await syncKey(env);
  if (!key) return JSON.stringify({ plain: obj });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))),
  );
  const tag = data.slice(data.length - 16);
  const body = data.slice(0, data.length - 16);
  return JSON.stringify({ iv: b64(iv), tag: b64(tag), data: b64(body) });
}
async function decryptJson(env, raw) {
  if (!raw) return null;
  let box;
  try {
    box = JSON.parse(raw);
  } catch {
    return null;
  }
  if (box?.plain !== undefined) return box.plain;
  const key = await syncKey(env);
  if (!key) return null;
  try {
    const iv = unb64(box.iv);
    const tag = unb64(box.tag);
    const body = unb64(box.data);
    const all = new Uint8Array(body.length + tag.length);
    all.set(body, 0);
    all.set(tag, body.length);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, all);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}

/* ---------- كلمات المرور والرموز ---------- */
async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    base,
    256,
  );
  return `pbkdf2$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(pw, stored) {
  try {
    const [algo, saltB64, hashB64] = String(stored).split('$');
    if (algo !== 'pbkdf2') return false;
    const salt = unb64(saltB64);
    const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(
      await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, base, 256),
    );
    const want = unb64(hashB64);
    if (bits.length !== want.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ want[i];
    return diff === 0;
  } catch {
    return false;
  }
}
async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function safeEqual(a, b) {
  const ha = await sha256hex(a);
  const hb = await sha256hex(b);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}
const newToken = () =>
  [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
const uuid = () => crypto.randomUUID();

/* ---------- التهيئة ---------- */
let ready = null;
function init(env) {
  if (ready) return ready;
  ready = (async () => {
    await env.DB.batch([
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, alias TEXT, password TEXT NOT NULL, created_at TEXT, data TEXT, updated_at TEXT, consent INTEGER DEFAULT 0)`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL)`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, kind TEXT, body TEXT, alias TEXT, author_id TEXT, created_at TEXT, hearts INTEGER DEFAULT 0, status TEXT DEFAULT 'visible', official INTEGER DEFAULT 0)`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, post_id TEXT, reporter_id TEXT, reason TEXT, created_at TEXT, status TEXT DEFAULT 'open')`,
      ),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_tokens (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL)`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS audits (id TEXT PRIMARY KEY, type TEXT, at TEXT)`),
    ]);
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO posts (id, group_id, kind, body, alias, author_id, created_at, hearts, status, official) VALUES (?,?,?,?,?,?,?,0,'visible',1)`,
      ).bind(
        'official-welcome',
        'general',
        'encourage',
        'مرحباً بك في مجتمع عَوْن. هنا نتحدث باسم مستعار، بلا حكم ولا وصم. لا تشارك معلومات شخصية، ولا تطلب أو تعطِ وصفات دوائية. إن كنت في خطر، استخدم زر النجدة أو خدمات الطوارئ في بلدك.',
        'فريق عَوْن',
        'official',
        now,
      ),
      env.DB.prepare(
        `INSERT OR IGNORE INTO posts (id, group_id, kind, body, alias, author_id, created_at, hearts, status, official) VALUES (?,?,?,?,?,?,?,0,'visible',1)`,
      ).bind(
        'official-safety',
        'general',
        'support',
        'تذكير: التوقف المفاجئ عن الكحول أو المهدئات أو المسكنات الأفيونية قد يكون خطيراً. اطلب تقييماً طبياً أولاً. هذه المجموعة للدعم، وليست بديلاً عن المختص.',
        'فريق عَوْن',
        'official',
        now,
      ),
    ]);
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/* ---------- الجلسات ---------- */
function bearer(request) {
  const h = request.headers.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
}
async function authUser(request, env) {
  const token = bearer(request);
  if (!token) return null;
  const tokenHash = await sha256hex(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.username, u.alias, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.created_at > ?`,
  )
    .bind(tokenHash, Date.now() - 1000 * 60 * 60 * 24 * 60)
    .first();
  return row || null;
}
async function newSession(env, userId) {
  const token = newToken();
  await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?,?,?)`)
    .bind(await sha256hex(token), userId, Date.now())
    .run();
  return token;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/* ---------- API ---------- */
async function api(request, env, url) {
  const path = url.pathname;
  const method = request.method;
  const group = (g) => (GROUP_IDS.includes(g) ? g : 'general');

  /* الحساب */
  if (path === '/api/auth/register' && method === 'POST') {
    const b = await readJson(request);
    const username = clean(b.username, 40).toLowerCase();
    const password = String(b.password || '');
    const alias = clean(b.alias, 40);
    if (!/^[a-z0-9._-]{3,40}$/.test(username))
      return json({ error: 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل (حروف إنجليزية أو أرقام).' }, 400);
    if (password.length < 8) return json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' }, 400);
    const exists = await env.DB.prepare(`SELECT id FROM users WHERE username = ?`).bind(username).first();
    if (exists) return json({ error: 'اسم المستخدم مستخدم بالفعل.' }, 409);
    const id = uuid();
    await env.DB.prepare(
      `INSERT INTO users (id, username, alias, password, created_at, consent) VALUES (?,?,?,?,?,?)`,
    )
      .bind(id, username, alias || 'رفيق مجهول', await hashPassword(password), new Date().toISOString(), b.consent ? 1 : 0)
      .run();
    return json({ token: await newSession(env, id), alias: alias || 'رفيق مجهول' });
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const b = await readJson(request);
    const username = clean(b.username, 40).toLowerCase();
    const password = String(b.password || '');
    const user = await env.DB.prepare(`SELECT id, alias, password FROM users WHERE username = ?`).bind(username).first();
    if (!user || !(await verifyPassword(password, user.password)))
      return json({ error: 'بيانات الدخول غير صحيحة.' }, 401);
    return json({ token: await newSession(env, user.id), alias: user.alias });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    const token = bearer(request);
    if (token) await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(await sha256hex(token)).run();
    return json({ ok: true });
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'غير مسجل الدخول.' }, 401);
    return json({ alias: u.alias, username: u.username, createdAt: u.created_at, encrypted: Boolean(env.AOUN_SECRET) });
  }

  /* المزامنة */
  if (path === '/api/sync' && method === 'PUT') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'غير مسجل الدخول.' }, 401);
    const b = await readJson(request);
    const payload = b.state;
    if (!payload || typeof payload !== 'object') return json({ error: 'بيانات غير صالحة.' }, 400);
    if (JSON.stringify(payload).length > 1_500_000) return json({ error: 'حجم البيانات كبير.' }, 413);
    const updatedAt = new Date().toISOString();
    await env.DB.prepare(`UPDATE users SET data = ?, updated_at = ? WHERE id = ?`)
      .bind(await encryptJson(env, payload), updatedAt, u.id)
      .run();
    return json({ ok: true, encrypted: Boolean(env.AOUN_SECRET), updatedAt });
  }

  if (path === '/api/sync' && method === 'GET') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'غير مسجل الدخول.' }, 401);
    const row = await env.DB.prepare(`SELECT data, updated_at FROM users WHERE id = ?`).bind(u.id).first();
    return json({ state: await decryptJson(env, row?.data), updatedAt: row?.updated_at || null });
  }

  if (path === '/api/account' && method === 'DELETE') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'غير مسجل الدخول.' }, 401);
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(u.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(u.id),
      env.DB.prepare(`DELETE FROM reports WHERE reporter_id = ?`).bind(u.id),
    ]);
    return json({ ok: true });
  }

  /* المجتمع */
  if (path.startsWith('/api/community/') && method === 'GET' && path.split('/').length === 4) {
    const g = group(path.split('/')[3]);
    const res = await env.DB.prepare(
      `SELECT id, group_id AS "group", kind, body, alias, created_at AS createdAt, hearts, official FROM posts WHERE group_id = ? AND status != 'removed' ORDER BY created_at ASC LIMIT 100`,
    )
      .bind(g)
      .all();
    return json({ posts: res.results || [] });
  }

  if (path.startsWith('/api/community/') && method === 'POST' && path.split('/').length === 4) {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'سجّل الدخول للمشاركة في المجتمع.' }, 401);
    const b = await readJson(request);
    const body = clean(b.body, 1200);
    const kind = ['support', 'story', 'encourage'].includes(b.kind) ? b.kind : 'support';
    if (body.length < 4) return json({ error: 'الرسالة قصيرة جداً.' }, 400);
    const post = {
      id: uuid(),
      group: group(path.split('/')[3]),
      kind,
      body,
      alias: u.alias,
      createdAt: new Date().toISOString(),
      hearts: 0,
      official: 0,
    };
    await env.DB.prepare(
      `INSERT INTO posts (id, group_id, kind, body, alias, author_id, created_at, hearts, status, official) VALUES (?,?,?,?,?,?,?,0,'visible',0)`,
    )
      .bind(post.id, post.group, kind, body, u.alias, u.id, post.createdAt)
      .run();
    return json({ post });
  }

  if (path.startsWith('/api/community/heart/') && method === 'POST') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'سجّل الدخول أولاً.' }, 401);
    const id = path.split('/')[4];
    const post = await env.DB.prepare(`SELECT id, hearts FROM posts WHERE id = ?`).bind(id).first();
    if (!post) return json({ error: 'المنشور غير موجود.' }, 404);
    const hearts = Number(post.hearts || 0) + 1;
    await env.DB.prepare(`UPDATE posts SET hearts = ? WHERE id = ?`).bind(hearts, id).run();
    return json({ hearts });
  }

  if (path.startsWith('/api/community/report/') && method === 'POST') {
    const u = await authUser(request, env);
    if (!u) return json({ error: 'سجّل الدخول أولاً.' }, 401);
    const b = await readJson(request);
    await env.DB.prepare(`INSERT INTO reports (id, post_id, reporter_id, reason, created_at, status) VALUES (?,?,?,?,?,'open')`)
      .bind(uuid(), path.split('/')[4], u.id, clean(b.reason, 200), new Date().toISOString())
      .run();
    return json({ ok: true });
  }

  /* لوحة الإدارة */
  if (path === '/api/admin/login' && method === 'POST') {
    const expected = env.ADMIN_PASSWORD || '';
    if (!expected) return json({ error: 'كلمة مرور الإدارة غير مضبوطة على الخادم.' }, 503);
    const b = await readJson(request);
    if (!b.password || !(await safeEqual(String(b.password), expected)))
      return json({ error: 'كلمة المرور غير صحيحة.' }, 401);
    const token = newToken();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO admin_tokens (token_hash, created_at) VALUES (?,?)`)
        .bind(await sha256hex(token), Date.now()),
      env.DB.prepare(`INSERT INTO audits (id, type, at) VALUES (?,?,?)`).bind(uuid(), 'admin_login', new Date().toISOString()),
    ]);
    return json({ token });
  }

  const isAdmin = async () => {
    const token = bearer(request);
    if (!token) return false;
    const row = await env.DB.prepare(`SELECT created_at FROM admin_tokens WHERE token_hash = ?`)
      .bind(await sha256hex(token))
      .first();
    return Boolean(row && Date.now() - Number(row.created_at) < 1000 * 60 * 60 * 8);
  };

  if (path === '/api/admin/stats' && method === 'GET') {
    if (!(await isAdmin())) return json({ error: 'غير مصرح.' }, 401);
    const users = await env.DB.prepare(`SELECT id, data, updated_at, created_at FROM users ORDER BY created_at DESC`).all();
    const rows = users.results || [];
    const trackCounts = {};
    let activeToday = 0;
    for (const u of rows) {
      if (u.updated_at && Date.now() - new Date(u.updated_at).getTime() < 86400000) activeToday += 1;
      const state = await decryptJson(env, u.data);
      for (const t of state?.tracks || []) trackCounts[t.id] = (trackCounts[t.id] || 0) + 1;
    }
    const openReports = await env.DB.prepare(`SELECT id, post_id, reporter_id, reason, created_at FROM reports WHERE status = 'open'`).all();
    const postCount = await env.DB.prepare(`SELECT COUNT(*) AS n FROM posts`).first();
    return json({
      users: rows.length,
      activeToday,
      encrypted: Boolean(env.AOUN_SECRET),
      trackCounts,
      reports: openReports.results || [],
      posts: Number(postCount?.n || 0),
      registrations: rows.slice(0, 14).map((u) => ({ date: String(u.created_at).slice(0, 10) })),
    });
  }

  if (path.startsWith('/api/admin/reports/') && path.endsWith('/resolve') && method === 'POST') {
    if (!(await isAdmin())) return json({ error: 'غير مصرح.' }, 401);
    const id = path.split('/')[4];
    const rep = await env.DB.prepare(`SELECT id, post_id FROM reports WHERE id = ?`).bind(id).first();
    if (!rep) return json({ error: 'التبليغ غير موجود.' }, 404);
    const b = await readJson(request);
    const stmts = [env.DB.prepare(`UPDATE reports SET status = 'resolved' WHERE id = ?`).bind(id)];
    if (b.removePost) stmts.push(env.DB.prepare(`UPDATE posts SET status = 'removed' WHERE id = ?`).bind(rep.post_id));
    await env.DB.batch(stmts);
    return json({ ok: true });
  }

  /* الذكاء الاصطناعي — المفتاح على الخادم فقط */
  if (path === '/api/ai/status' && method === 'GET') {
    return json({ remote: Boolean(env.ARK_API_KEY && env.ARK_MODEL) });
  }

  if (path === '/api/ai/chat' && method === 'POST') {
    const key = env.ARK_API_KEY;
    const model = env.ARK_MODEL;
    if (!key || !model) return json({ error: 'AI_NOT_CONFIGURED' }, 503);
    const b = await readJson(request);
    const messages = Array.isArray(b.messages) ? b.messages.slice(-20) : [];
    if (!messages.length) return json({ error: 'لا توجد رسائل.' }, 400);
    const system = `أنت "رفيق عَوْن"، مساعد دعم عربي للتعافي من الإدمان والعادات القهرية.
قواعد صارمة: لا تشخّص أمراضاً، لا تصف أدوية، لا تنصح بإيقاف الكحول أو البنزوديازيبينات أو الأفيونيات فجأة،
واذكر دائماً أهمية التقييم الطبي عند احتمال اعتماد جسدي. لا تحكم على المستخدم ولا تخوّفه.
عند ذكر أفكار إيذاء النفس أو أعراض انسحاب خطيرة، اطلب الاتصال بالطوارئ أو مختص فوراً.
كن داعماً، عملياً، مختصراً (أقل من 180 كلمة)، بالعربية الفصحى المبسّطة أو الدارجة المغاربية إذا طلب المستخدم.`;
    try {
      const upstream = await fetch(`${env.ARK_BASE_URL || 'https://ark.volcengine.com/api/v3'}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: system }, ...messages],
          temperature: 0.6,
          max_tokens: 700,
        }),
      });
      if (!upstream.ok) return json({ error: 'AI_UPSTREAM_ERROR' }, 502);
      const data = await upstream.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text) return json({ error: 'AI_EMPTY' }, 502);
      return json({ text });
    } catch {
      return json({ error: 'AI_NETWORK' }, 502);
    }
  }

  return json({ error: 'NOT_FOUND' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (url.pathname === '/api/ai/status' && request.method === 'GET') return api(request, env, url);
    try {
      await init(env);
      return await api(request, env, url);
    } catch (e) {
      console.error('api error', e?.message || e);
      return json({ error: 'SERVER_ERROR' }, 500);
    }
  },
};
