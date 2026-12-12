import { useEffect, useState } from 'react';
import { ADHKAR, DAILY_SPIRIT_CHALLENGES, HOPE_MESSAGES, SPIRITUAL_LESSONS, todayKey } from '../content';
import { useAoun } from '../store';
import type { Dhikr } from '../content';
import { Btn, Card, Empty, Field, Section, useLocal, useToast } from '../ui';

type Tab = 'adhkar' | 'quran' | 'prayer' | 'lessons' | 'hope' | 'challenges';

export default function Spiritual() {
  const { state, update } = useAoun();
  const toast = useToast();
  const today = todayKey();
  const [tab, setTab] = useState<Tab>('adhkar');
  const [set, setSet] = useState<Dhikr['set']>('morning');
  const [pages, setPages] = useState(1);
  const [city, setCity] = useLocal('aoun.city', '');
  const [country, setCountry] = useLocal('aoun.country', 'الجزائر');
  const [timings, setTimings] = useState<Record<string, string> | null>(null);
  const [prayerErr, setPrayerErr] = useState('');
  const [hopeIdx, setHopeIdx] = useState(new Date().getDate() % HOPE_MESSAGES.length);
  const doneIds = state.spiritual.adhkar[today] ?? [];
  const challenge = DAILY_SPIRIT_CHALLENGES[new Date().getDate() % DAILY_SPIRIT_CHALLENGES.length];

  const toggleDhikr = (id: string) => {
    update((s) => {
      const list = new Set(s.spiritual.adhkar[today] ?? []);
      if (list.has(id)) list.delete(id);
      else {
        list.add(id);
        s.points += 3;
      }
      s.spiritual.adhkar[today] = Array.from(list);
    });
  };

  const loadPrayer = async () => {
    setPrayerErr('');
    if (!city.trim()) return setPrayerErr('أدخل اسم مدينتك أولاً.');
    try {
      const r = await fetch(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=2`);
      if (!r.ok) throw new Error('bad');
      const data = await r.json();
      const t = data?.data?.timings;
      if (!t) throw new Error('empty');
      setTimings({ الفجر: t.Fajr, الظهر: t.Dhuhr, العصر: t.Asr, المغرب: t.Maghrib, العشاء: t.Isha });
      localStorage.setItem('aoun.prayer', JSON.stringify({ city, country, at: new Date().toISOString() }));
    } catch {
      setPrayerErr('تعذّر جلب المواقيت الآن. تحقق من اتصالك واسم المدينة. يمكنك الاعتماد على مواقيت مسجدك المحلي.');
      setTimings(null);
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem('aoun.prayer');
      if (saved) setTimings(JSON.parse(saved).timings ?? null);
    } catch { /* ignore */ }
  }, []);

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>القسم الروحي</h1>
      <p className="muted small">قسم اختياري. لا يُفرض عليك شيء، وكل ما فيه موثّق بمصدره. الدين رحمة لا تخويف.</p>

      <div className="tabs">
        {([
          ['adhkar', 'الأذكار'], ['quran', 'القرآن'], ['prayer', 'الصلاة'], ['lessons', 'دروس وقصص'], ['hope', 'لا تيأس'], ['challenges', 'تحديات'],
        ] as [Tab, string][]).map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'adhkar' && (
        <>
          <div className="tabs">
            {([['morning', 'الصباح'], ['evening', 'المساء'], ['sleep', 'النوم'], ['wake', 'الاستيقاظ']] as [Dhikr['set'], string][]).map(([id, label]) => (
              <button key={id} className={set === id ? 'on' : ''} onClick={() => setSet(id)}>{label}</button>
            ))}
          </div>
          <Card className="stack">
            {ADHKAR.filter((d) => d.set === set).map((d) => {
              const on = doneIds.includes(d.id);
              return (
                <button key={d.id} className={`item ${on ? 'done' : ''}`} style={{ textAlign: 'start', alignItems: 'flex-start' }} onClick={() => toggleDhikr(d.id)}>
                  <span className={`check ${on ? 'on' : ''}`} style={{ marginTop: 3 }}>✓</span>
                  <span className="grow">
                    <b className="verse" style={{ fontWeight: 400 }}>{d.text}</b>
                    <small>{d.repeat} · {d.source}</small>
                  </span>
                </button>
              );
            })}
            <hr className="sep" />
            <div className="row between">
              <div>
                <b className="small">الاستغفار</b>
                <p className="tiny muted">أستغفر الله وأتوب إليه</p>
              </div>
              <div className="row">
                <span className="chip">{state.spiritual.istighfar}</span>
                <Btn variant="secondary" className="small" onClick={() => update((s) => { s.spiritual.istighfar += 1; if (s.spiritual.istighfar % 10 === 0) s.points += 1; })}>+1</Btn>
              </div>
            </div>
            <Btn variant="secondary" className="small" onClick={() => update((s) => { s.spiritual.istighfar += 100; s.points += 5; })}>+100</Btn>
            <p className="tiny muted">تُحفظ الأذكار يومياً على جهازك. المصادر مذكورة للحفاظ على الدقة.</p>
          </Card>
        </>
      )}

      {tab === 'quran' && (
        <Card className="stack">
          <h3>وردك من القرآن</h3>
          <p className="small">إجمالي ما سجّلته: <b>{state.spiritual.quranPages}</b> صفحة.</p>
          <Field label="كم صفحة قرأت اليوم؟">
            <div className="row">
              <input type="number" min={1} max={50} value={pages} onChange={(e) => setPages(Number(e.target.value))} />
              <Btn className="small" onClick={() => {
                update((s) => {
                  const t = todayKey();
                  const prev = s.spiritual.quranLog.find((l) => l.date === t);
                  if (prev) prev.pages += pages;
                  else s.spiritual.quranLog.unshift({ date: t, pages });
                  s.spiritual.quranPages += pages;
                  s.points += 4;
                });
                toast('سُجّل وردك اليوم.');
              }}>تسجيل</Btn>
            </div>
          </Field>
          <div className="list">
            {state.spiritual.quranLog.slice(0, 7).map((l) => (
              <div key={l.date} className="item"><span className="grow"><b className="small">{l.date}</b><small>{l.pages} صفحة</small></span></div>
            ))}
            {state.spiritual.quranLog.length === 0 && <p className="small muted">لا يوجد سجل بعد. ابدأ بصفحة واحدة اليوم.</p>}
          </div>
          <a className="btn secondary" href="https://quran.com" target="_blank" rel="noreferrer">فتح المصحف (quran.com)</a>
          <p className="tiny muted">رابط خارجي موثوق للمصحف الإلكتروني. التطبيق لا يخزّن نص المصحف لتجنب أي خطأ في النقل، ويمكن إضافة التلاوة الصوتية الرسمية لاحقاً.</p>
        </Card>
      )}

      {tab === 'prayer' && (
        <Card className="stack">
          <h3>مواقيت الصلاة</h3>
          <div className="grid-2">
            <Field label="المدينة"><input value={city} onChange={(e) => setCity(e.target.value)} placeholder="الجزائر" /></Field>
            <Field label="البلد"><input value={country} onChange={(e) => setCountry(e.target.value)} /></Field>
          </div>
          <Btn onClick={loadPrayer}>جلب المواقيت</Btn>
          {prayerErr && <p className="small" style={{ color: 'var(--danger)' }}>{prayerErr}</p>}
          {timings && (
            <div className="list">
              {Object.entries(timings).map(([k, v]) => (
                <div key={k} className="item"><span className="grow"><b className="small">{k}</b></span><span className="chip on">{v}</span></div>
              ))}
            </div>
          )}
          <p className="tiny muted">
            المواقيت تُجلب من خدمة Aladhan العامة. تحقق منها مع مسجدك، فقد تختلف طريقة الحساب. لا يعتمد التطبيق على الموقع الجغرافي.
          </p>
          <div className="item"><span className="grow"><b className="small">تذكير الأذكار</b><small>فعّله من الإعدادات ← التنبيهات</small></span></div>
        </Card>
      )}

      {tab === 'lessons' && (
        <div className="stack">
          {SPIRITUAL_LESSONS.map((l) => (
            <Card key={l.title} className="stack">
              <div className="row between"><h3 style={{ fontSize: '1rem' }}>{l.title}</h3><span className="chip">{l.tag}</span></div>
              {l.body.split('\n').map((p, i) => <p key={i} className="small" style={{ whiteSpace: 'pre-wrap' }}>{p}</p>)}
            </Card>
          ))}
          <p className="tiny muted">نعتمد فقط ما ثبت في المصادر المعروفة. راجع أهل العلم فيما يشكل عليك، واحترم اختلاف المذاهب.</p>
        </div>
      )}

      {tab === 'hope' && (
        <Card className="stack" style={{ background: 'linear-gradient(160deg, var(--green-3), var(--card))' }}>
          <h3 className="center">لا تيأس من رحمة الله</h3>
          <p className="verse" style={{ textAlign: 'center' }}>{HOPE_MESSAGES[hopeIdx]}</p>
          <Btn onClick={() => setHopeIdx((i) => (i + 1) % HOPE_MESSAGES.length)}>رسالة أخرى</Btn>
          <p className="tiny muted center">هذه رسائل أمل، وليست فتوى. ولا تُستخدم لإنكار مسؤوليتك أو تأخير طلب المساعدة.</p>
        </Card>
      )}

      {tab === 'challenges' && (
        <Card className="stack">
          <h3>تحدي اليوم</h3>
          <p>{challenge}</p>
          <Btn
            variant={state.spiritual.dailyChallengeDone[today] ? 'secondary' : 'gold'}
            onClick={() => update((s) => {
              if (s.spiritual.dailyChallengeDone[today]) return;
              s.spiritual.dailyChallengeDone[today] = challenge;
              s.points += 8;
            })}
          >
            {state.spiritual.dailyChallengeDone[today] ? '✓ أُنجز اليوم' : 'أنجزت التحدي'}
          </Btn>
          <hr className="sep" />
          <b className="small">أذكار وأعمال ثابتة</b>
          <div className="grid-2">
            <div className="stat"><b>{Object.values(state.spiritual.adhkar).reduce((a, b) => a + b.length, 0)}</b><small>ذكر منجز</small></div>
            <div className="stat"><b>{state.spiritual.quranPages}</b><small>صفحة قرآن</small></div>
          </div>
          {state.spiritual.quranLog.length === 0 && <Empty icon="📖" title="ابدأ وردك" text="صفحة واحدة يومياً تبني عادة تدوم." />}
        </Card>
      )}
    </div>
  );
}
