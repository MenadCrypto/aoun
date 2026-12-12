import { useCallback, useEffect, useState } from 'react';
import { DOMAINS } from '../content';
import { useAoun } from '../store';
import { Btn, Card, Empty, Field, Section, useNav, useToast } from '../ui';

type Post = { id: string; group: string; kind: 'support' | 'story' | 'encourage'; body: string; alias: string; createdAt: string; hearts: number; official?: boolean; status?: string };

const GROUPS = [{ id: 'general', name: 'عام' }, ...DOMAINS.map((d) => ({ id: d.id, name: d.name }))];
const token = () => localStorage.getItem('aoun.token');

export default function Community() {
  const { state, update, session } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [group, setGroup] = useState('general');
  const [posts, setPosts] = useState<Post[]>([]);
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<Post['kind']>('support');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (g: string) => {
    setLoading(true);
    setError('');
    try {
      const r = await fetch(`/api/community/${g}`);
      if (!r.ok) throw new Error('fail');
      const data = await r.json();
      setPosts(data.posts ?? []);
    } catch {
      setError('تعذّر تحميل المجتمع. تحقق من اتصالك. يمكنك كتابة ملاحظتك في دفترك الخاص.');
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(group); }, [group, load]);

  const submit = async () => {
    if (!session) return nav.go('account');
    if (body.trim().length < 4) return toast('اكتب رسالة أطول قليلاً.');
    try {
      const r = await fetch(`/api/community/${group}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ body: body.trim(), kind }),
      });
      if (!r.ok) throw new Error('fail');
      setBody('');
      toast('نُشرت مشاركتك باسم مستعار.');
      void load(group);
    } catch {
      toast('تعذّر النشر. تحقق من تسجيل الدخول والاتصال.');
    }
  };

  const heart = async (id: string) => {
    if (!session) return nav.go('account');
    try {
      const r = await fetch(`/api/community/heart/${id}`, { method: 'POST', headers: { Authorization: `Bearer ${token()}` } });
      if (!r.ok) throw new Error('fail');
      const data = await r.json();
      setPosts((prev) => prev.map((p) => p.id === id ? { ...p, hearts: data.hearts } : p));
    } catch {
      toast('تعذّر إرسال التشجيع.');
    }
  };

  const report = async (id: string) => {
    if (!session) return nav.go('account');
    const reason = prompt('سبب التبليغ (محتوى مسيء، معلومات طبية خاطئة، إزعاج):');
    if (!reason) return;
    try {
      const r = await fetch(`/api/community/report/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ reason }),
      });
      if (!r.ok) throw new Error('fail');
      toast('أُرسل التبليغ إلى فريق الإشراف.');
    } catch {
      toast('تعذّر إرسال التبليغ.');
    }
  };

  const visible = posts.filter((p) => !state.community.blocked.includes(p.alias));

  return (
    <div className="page stack">
      <div className="row between">
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>المجتمع</h1>
          <p className="muted small">مشاركة باسم مستعار · دون كشف هويتك</p>
        </div>
        <button className="icon-btn" onClick={() => nav.go('settings')} aria-label="إعدادات المجتمع">⚙️</button>
      </div>

      <div className="tabs">
        {GROUPS.map((g) => <button key={g.id} className={group === g.id ? 'on' : ''} onClick={() => setGroup(g.id)}>{g.name}</button>)}
      </div>

      <Card className="stack">
        <div className="row between">
          <b className="small">اكتب مشاركة</b>
          <select value={kind} onChange={(e) => setKind(e.target.value as Post['kind'])} style={{ width: 130 }} aria-label="نوع المشاركة">
            <option value="support">طلب دعم</option>
            <option value="story">قصة نجاح</option>
            <option value="encourage">تشجيع</option>
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1200} placeholder="شارك ما تريد بصدق، دون تفاصيل تكشف هويتك أو شخصاً آخر." />
        <div className="row between">
          <small className="tiny muted">{session ? `ستظهر باسم: ${session.alias}` : 'تسجيل الدخول مطلوب للنشر'}</small>
          <Btn className="small" onClick={submit}>{session ? 'نشر' : 'سجّل الدخول'}</Btn>
        </div>
      </Card>

      <div className="danger-note">
        لا تشارك أرقام هواتف أو عناوين أو معلومات عن أشخاص. المحتوى الذي يخالف قواعد السلامة يُحذف. لا نستبدل المختص، ولا نسمح بوصف أدوية أو جرعات.
      </div>

      {loading && <p className="small muted center">جارٍ التحميل…</p>}
      {error && <p className="small center" style={{ color: 'var(--danger)' }}>{error}</p>}
      {!loading && !error && visible.length === 0 && (
        <Empty icon="🤝" title="لا توجد مشاركات بعد" text="كن أول من يشارك في هذه المجموعة. مشاركة صادقة قد تساعد شخصاً آخر." />
      )}

      <div className="list">
        {visible.map((p) => (
          <Card key={p.id} className="stack" style={p.official ? { borderColor: 'var(--gold-soft)', background: 'linear-gradient(160deg, var(--card), var(--green-3))' } : undefined}>
            <div className="row between">
              <b className="small">{p.alias} {p.official && p.alias !== 'فريق عَوْن' ? '· فريق عَوْن' : ''}</b>
              <span className="chip">{p.kind === 'story' ? 'قصة' : p.kind === 'encourage' ? 'تشجيع' : 'دعم'}</span>
            </div>
            <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>
            <div className="row between">
              <small className="tiny muted">{new Date(p.createdAt).toLocaleString('ar')}</small>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn ghost small" onClick={() => heart(p.id)}>🤍 {p.hearts}</button>
                <button className="btn ghost small" onClick={() => report(p.id)}>⚑ تبليغ</button>
                {!p.official && (
                  <button className="btn ghost small" onClick={() => {
                    update((s) => { s.community.blocked.push(p.alias); });
                    toast('حُجب هذا الاسم من عرضه لك.');
                  }}>حجب</button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {state.community.blocked.length > 0 && (
        <Section title="أسماء محجوبة">
          <Card>
            <div className="row wrap">
              {state.community.blocked.map((a) => (
                <span key={a} className="chip">{a} <button onClick={() => update((s) => { s.community.blocked = s.community.blocked.filter((x) => x !== a); })}>✕</button></span>
              ))}
            </div>
          </Card>
        </Section>
      )}

      <Section title="قواعد المجتمع">
        <Card>
          <ul className="small muted" style={{ lineHeight: 1.9 }}>
            <li>احترم الجميع. لا سخرية ولا لوم ولا وصم.</li>
            <li>لا تشارك أدوية أو جرعات أو تعليمات طبية.</li>
            <li>لا تشارك معلومات شخصية عنك أو عن غيرك.</li>
            <li>لا تروّج لمواد أو منتجات أو روابط مشبوهة.</li>
            <li>إذا رأيت محتوى خطراً، استخدم زر التبليغ فوراً.</li>
          </ul>
        </Card>
      </Section>
    </div>
  );
}
