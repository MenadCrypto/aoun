import { useState } from 'react';
import { useAoun } from '../store';
import { Btn, Card, Empty, Field, Section, Toggle, useNav, useToast } from '../ui';

export default function Blocking() {
  const { state, update } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [pattern, setPattern] = useState('');
  const [label, setLabel] = useState('');
  const [testUrl, setTestUrl] = useState('');
  const [result, setResult] = useState<null | { blocked: boolean; rule?: string; host: string }>(null);

  const now = new Date();
  const hour = now.getHours();
  const inNight = hour >= 21 || hour < 6;
  const night = state.blocking.nightMode && inNight;

  const normalize = (raw: string) => {
    let s = raw.trim().toLowerCase();
    s = s.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    return s;
  };

  const addRule = () => {
    const p = normalize(pattern);
    if (!p || !p.includes('.')) return toast('أدخل نطاقاً صحيحاً، مثال: example.com');
    if (state.blocking.rules.some((r) => r.pattern === p)) return toast('هذا الموقع موجود في القائمة.');
    update((s) => {
      s.blocking.rules.push({ id: crypto.randomUUID(), pattern: p, label: label.trim() || 'موقع محفّز', enabled: true, category: 'custom' });
    });
    setPattern(''); setLabel('');
    toast('أُضيف الموقع إلى قائمة الحماية.');
  };

  const checkUrl = () => {
    const host = normalize(testUrl);
    if (!host) return toast('أدخل رابطاً أولاً.');
    const rule = state.blocking.rules.find((r) => r.enabled && (host === r.pattern || host.endsWith('.' + r.pattern)));
    const blocked = Boolean(rule) || night;
    setResult({ blocked, rule: rule?.pattern ?? (night ? 'وضع الحماية الليلي' : undefined), host });
    update((s) => {
      s.blocking.attempts.unshift({ at: new Date().toISOString(), pattern: host, blocked });
      s.blocking.attempts = s.blocking.attempts.slice(0, 100);
    });
  };

  const activeCount = state.blocking.rules.filter((r) => r.enabled).length;

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>الحماية الرقمية</h1>
      <p className="muted small">أدوات لتقليل الوصول إلى المحفزات، مع شرح صريح لحدود كل أداة.</p>

      <Card className="hero">
        <div className="row between">
          <div>
            <small className="muted">الحالة</small>
            <h2 style={{ fontSize: '1.2rem' }}>{night ? 'وضع الحماية الليلي نشط' : `${activeCount} موقع محظور`}</h2>
            <p className="small">محاولات مسجّلة: {state.blocking.attempts.length}</p>
          </div>
          <span style={{ fontSize: '2rem' }}>🛡️</span>
        </div>
      </Card>

      <Card className="stack">
        <div className="row between">
          <div><b className="small">وضع الحماية الليلي</b><p className="tiny muted">يزيد الحماية بين 21:00 و06:00.</p></div>
          <Toggle on={state.blocking.nightMode} onChange={(v) => update((s) => { s.blocking.nightMode = v; })} label="وضع الحماية الليلي" />
        </div>
        <div className="row between">
          <div><b className="small">الصرامة</b><p className="tiny muted">صارم: لا إمكانية لتجاوز سريع داخل التطبيق.</p></div>
          <select value={state.blocking.strictness} onChange={(e) => update((s) => { s.blocking.strictness = e.target.value as 'soft' | 'strict'; })} style={{ width: 120 }}>
            <option value="soft">مرن</option>
            <option value="strict">صارم</option>
          </select>
        </div>
      </Card>

      <Section title="قائمة المواقع المحظورة">
        <Card className="stack">
          {state.blocking.rules.length === 0 && <p className="small muted">لا توجد مواقع. أضف المواقع التي تريد الابتعاد عنها.</p>}
          {state.blocking.rules.map((r) => (
            <div key={r.id} className="item">
              <span className="grow"><b className="small">{r.pattern}</b><small>{r.label} · {r.category === 'adult' ? 'إباحي' : r.category === 'custom' ? 'مخصّص' : 'محفّز'}</small></span>
              <Toggle on={r.enabled} onChange={(v) => update((s) => { const x = s.blocking.rules.find((y) => y.id === r.id); if (x) x.enabled = v; })} label={`تفعيل ${r.pattern}`} />
              <button className="btn ghost small" aria-label="حذف" onClick={() => update((s) => { s.blocking.rules = s.blocking.rules.filter((x) => x.id !== r.id); })}>✕</button>
            </div>
          ))}
          <hr className="sep" />
          <div className="grid-2">
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="example.com" aria-label="الموقع" />
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="وصف (اختياري)" aria-label="وصف" />
          </div>
          <Btn variant="secondary" onClick={addRule}>+ إضافة موقع</Btn>
        </Card>
      </Section>

      <Section title="أوقات التركيز">
        <Card className="stack">
          {state.blocking.focusWindows.map((w, i) => (
            <div key={i} className="row">
              <input type="time" value={w.start} onChange={(e) => update((s) => { s.blocking.focusWindows[i].start = e.target.value; })} aria-label="من" />
              <span className="muted">—</span>
              <input type="time" value={w.end} onChange={(e) => update((s) => { s.blocking.focusWindows[i].end = e.target.value; })} aria-label="إلى" />
              <Toggle on={w.enabled} onChange={(v) => update((s) => { s.blocking.focusWindows[i].enabled = v; })} label="تفعيل وقت التركيز" />
            </div>
          ))}
          <p className="tiny muted">تُستخدم هذه الأوقات لتذكيرك ولوضع الحماية داخل التطبيق، ويمكن ربطها بوضع التركيز في نظام جهازك.</p>
        </Card>
      </Section>

      <Section title="اختبار رابط">
        <Card className="stack">
          <p className="small">ألصق رابطاً لتتحقق إن كان في قائمتك. هذا فحص ذاتي داخل التطبيق، وليس اعتراضاً لحركة الشبكة.</p>
          <div className="row">
            <input value={testUrl} onChange={(e) => setTestUrl(e.target.value)} placeholder="https://example.com" aria-label="رابط للفحص" />
            <Btn className="small" onClick={checkUrl}>فحص</Btn>
          </div>
          {result && (
            <div className={result.blocked ? 'danger-note' : 'item'}>
              {result.blocked ? (
                <>
                  <b>هذا الموقع محظور: {result.rule}</b>
                  <p className="small" style={{ marginTop: 4 }}>توقّف. لا تفتحه الآن. استخدم زر النجدة أو اتصل بشخص موثوق.</p>
                  <div className="row" style={{ marginTop: 8 }}>
                    <Btn variant="danger" className="small" onClick={() => nav.go('coach')}>تحدث مع رفيق عَوْن</Btn>
                  </div>
                </>
              ) : (
                <span className="small">{result.host} — غير موجود في قائمتك. يمكنك إضافته إن كان محفزاً.</span>
              )}
            </div>
          )}
        </Card>
      </Section>

      <Section title="تقارير المحاولات">
        {state.blocking.attempts.length === 0 ? (
          <Empty icon="📋" title="لا محاولات مسجّلة" text="كل فحص أو محاولة وصول داخل التطبيق تُسجَّل هنا لتعرف أوقات الخطر." />
        ) : (
          <Card>
            <div className="list">
              {state.blocking.attempts.slice(0, 10).map((a, i) => (
                <div key={i} className="item">
                  <span className="grow"><b className="small">{a.pattern}</b><small>{new Date(a.at).toLocaleString('ar')}</small></span>
                  <span className="chip" style={{ color: a.blocked ? 'var(--danger)' : 'var(--ok)' }}>{a.blocked ? 'محظور' : 'مسموح'}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </Section>

      <Section title="كيف تحمي جهازك فعلياً">
        <Card className="stack">
          <div className="danger-note">
            <b>حدود مهمة:</b> هذا التطبيق على الويب لا يستطيع حجب تطبيقات أو متصفحات أخرى على الهاتف. الحجب على مستوى النظام يحتاج تطبيق جوال أصلي وبأذونات من النظام.
          </div>
          <div>
            <b className="small">Android</b>
            <p className="tiny muted">
              استخدم «DNS الخاص» في إعدادات الشبكة مع مزود DNS عائلي (مثل عائلة Cloudflare 1.1.1.3). هذا يحجب مواقع البالغين على مستوى الجهاز.
              حلول متقدمة تستخدم خدمة VPN محلية (VpnService) أو إدارة الجهاز (Device Admin)، وكلها تتطلب موافقة صريحة.
            </p>
          </div>
          <div>
            <b className="small">iOS</b>
            <p className="tiny muted">
              استخدم «وقت الشاشة» ← «المحتوى والخصوصية» ← «تصفية المحتوى» لتقييد مواقع البالغين، واضبط رمزاً يضعها شخص موثوق.
              الحجب البرمجي الشامل يحتاج إطار Screen Time / Managed Settings مع موافقة المستخدم.
            </p>
          </div>
          <p className="tiny muted">لا نخدعك: الأدوات هنا مساعدة سلوكية، وليست جداراً تقنياً مطلقاً. أفضل حماية هي شخص تعرفه + بيئة نظيفة + خطة.</p>
        </Card>
      </Section>
    </div>
  );
}
