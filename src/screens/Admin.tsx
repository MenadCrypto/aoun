import { useState } from 'react';
import { Btn, Card, Field, useToast } from '../ui';

type Stats = {
  users: number;
  activeToday: number;
  encrypted: boolean;
  trackCounts: Record<string, number>;
  reports: { id: string; postId: string; reason: string; createdAt: string }[];
  posts: number;
  registrations: { date: string }[];
};

export default function Admin() {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);

  const login = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'فشل الدخول');
      setToken(data.token);
      setPassword('');
      const sr = await fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${data.token}` } });
      if (!sr.ok) throw new Error('تعذّر تحميل الإحصاءات.');
      setStats(await sr.json());
    } catch (e) {
      toast(e instanceof Error ? e.message : 'خطأ في الدخول.');
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (id: string, removePost: boolean) => {
    try {
      const r = await fetch(`/api/admin/reports/${id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ removePost }),
      });
      if (!r.ok) throw new Error('fail');
      setStats((s) => (s ? { ...s, reports: s.reports.filter((x) => x.id !== id) } : s));
      toast(removePost ? 'حُذف المنشور وأُغلق التبليغ.' : 'أُغلق التبليغ.');
    } catch {
      toast('تعذّر تنفيذ العملية.');
    }
  };

  if (!stats) {
    return (
      <div className="page stack">
        <h1 style={{ fontSize: '1.4rem' }}>لوحة الإدارة</h1>
        <Card className="stack">
          <p className="small">هذه الصفحة لفريق عَوْن. تُفتح بكلمة مرور الإدارة المضبوطة على الخادم فقط.</p>
          <Field label="كلمة مرور الإدارة"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Btn onClick={login} disabled={busy || !password}>{busy ? 'جارٍ…' : 'دخول'}</Btn>
          <p className="tiny muted">لو لم تُضبط ADMIN_PASSWORD على الخادم، سترفض الصفحة الدخول. لا كلمة مرور افتراضية.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>لوحة الإدارة</h1>
      <div className="grid-2">
        <div className="card stat"><b>{stats.users}</b><small>حساب مسجّل</small></div>
        <div className="card stat"><b>{stats.activeToday}</b><small>نشط آخر 24 ساعة</small></div>
        <div className="card stat"><b>{stats.posts}</b><small>منشور في المجتمع</small></div>
        <div className="card stat"><b>{stats.reports.length}</b><small>تبليغ مفتوح</small></div>
      </div>
      <Card className="stack">
        <h3>توزيع مجالات التعافي</h3>
        {Object.keys(stats.trackCounts).length === 0 ? <p className="small muted">لا بيانات مزامنة بعد.</p> : (
          <div className="list">
            {Object.entries(stats.trackCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="item"><span className="grow"><b className="small">{k}</b></span><span className="chip">{v}</span></div>
            ))}
          </div>
        )}
        <p className="tiny muted">الإحصاءات مجمّعة فقط. لا تُعرض هوية المستخدمين ولا محتوى ملفاتهم.</p>
      </Card>
      <Card className="stack">
        <h3>التبليغات</h3>
        {stats.reports.length === 0 && <p className="small muted">لا تبليغات مفتوحة.</p>}
        {stats.reports.map((r) => (
          <div key={r.id} className="item" style={{ alignItems: 'flex-start' }}>
            <span className="grow"><b className="small">{r.reason || 'بدون سبب مذكور'}</b><small>{new Date(r.createdAt).toLocaleString('ar')} · منشور {r.postId.slice(0, 8)}</small></span>
            <div className="col">
              <Btn variant="secondary" className="small" onClick={() => resolve(r.id, false)}>إغلاق</Btn>
              <Btn variant="danger" className="small" onClick={() => resolve(r.id, true)}>حذف المنشور</Btn>
            </div>
          </div>
        ))}
        <p className="tiny muted">التشفير على الخادم: {stats.encrypted ? 'مفعّل (AES-256-GCM)' : 'غير مفعّل — اضبط AOUN_SECRET في بيئة الخادم'}</p>
      </Card>
      <Btn variant="secondary" onClick={() => { setStats(null); setToken(''); }}>خروج</Btn>
    </div>
  );
}
