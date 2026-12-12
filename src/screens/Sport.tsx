import { useState } from 'react';
import { EXERCISES, SPORT_PROGRAMS, sportPlanDay, todayKey } from '../content';
import { useAoun } from '../store';
import type { Exercise } from '../content';
import { Bars, Btn, Card, Field, Modal, Section, useToast } from '../ui';

export default function Sport() {
  const { state, update } = useAoun();
  const toast = useToast();
  const today = todayKey();
  const [logOpen, setLogOpen] = useState(false);
  const [picked, setPicked] = useState(EXERCISES[0].id);
  const [minutes, setMinutes] = useState(15);
  const [sleepInput, setSleepInput] = useState(state.sport.sleep[today] ?? 7);
  const [weightInput, setWeightInput] = useState('');
  const [stepsInput, setStepsInput] = useState(state.sport.steps[today] ?? 0);
  const [detail, setDetail] = useState<Exercise | null>(null);
  const [timer, setTimer] = useState<{ on: boolean; left: number } | null>(null);

  const startDay = state.sport.programStart ? new Date(state.sport.programStart) : null;
  const progDay = startDay ? Math.floor((Date.now() - startDay.getTime()) / 86400000) + 1 : 1;
  const plan = sportPlanDay(state.sport.programId, Math.max(1, progDay));
  const water = state.sport.water[today] ?? 0;
  const todayLogs = state.sport.logs.filter((l) => l.date === today);

  const setWater = (n: number) => update((s) => { s.sport.water[today] = Math.max(0, Math.min(20, n)); });
  const addLog = () => {
    const ex = EXERCISES.find((e) => e.id === picked) ?? EXERCISES[0];
    update((s) => {
      s.sport.logs.unshift({ id: crypto.randomUUID(), date: today, name: ex.name, minutes, kind: ex.kind });
      s.points += 5;
    });
    setLogOpen(false);
    toast('سُجّل النشاط. استمر بوتيرة معتدلة.');
  };

  const last7 = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = todayKey(d);
    const m = state.sport.logs.filter((l) => l.date === key).reduce((a, l) => a + l.minutes, 0);
    return { label: d.toLocaleDateString('ar', { weekday: 'short' }).slice(0, 3), value: m };
  });

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>الرياضة واللياقة</h1>
      <p className="muted small">الحركة تخفف التوتر وتدعم النوم. الرياضة ليست بديلاً عن العلاج.</p>

      <Card className="hero">
        <div className="row between">
          <div>
            <small className="muted">البرنامج الحالي</small>
            <h2 style={{ fontSize: '1.2rem', marginTop: 2 }}>{state.sport.programId ? SPORT_PROGRAMS.find((p) => p.id === state.sport.programId)?.name : 'لم يُختر برنامج'}</h2>
            <p className="small">{startDay ? `اليوم ${progDay}` : 'اختر برنامجاً للبدء'}</p>
          </div>
          <span style={{ fontSize: '2rem' }}>🏃</span>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <select
            value={state.sport.programId ?? ''}
            onChange={(e) => {
              const id = (e.target.value || null) as typeof state.sport.programId;
              update((s) => { s.sport.programId = id; s.sport.programStart = id ? new Date().toISOString() : null; });
            }}
            aria-label="اختر برنامجاً رياضياً"
          >
            <option value="">— اختر برنامجاً —</option>
            {SPORT_PROGRAMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </Card>

      <Section title="برنامج اليوم">
        <Card className="stack">
          {state.sport.programId ? (
            <>
              <b>{plan.title}</b>
              <div className="list">
                {plan.items.map((e) => (
                  <button key={e.id} className="item" style={{ textAlign: 'start' }} onClick={() => setDetail(e)}>
                    <span style={{ fontSize: '1.1rem' }}>{e.kind === 'walk' ? '🚶' : e.kind === 'run' ? '🏃' : e.kind === 'breath' ? '🫁' : e.kind === 'stretch' ? '🧘' : '💪'}</span>
                    <span className="grow"><b className="small">{e.name}</b><small>{e.minutes} دقيقة · مستوى {e.level === 'low' ? 'خفيف' : e.level === 'medium' ? 'متوسط' : 'متقدم'}</small></span>
                  </button>
                ))}
              </div>
              <Btn variant="secondary" className="small" onClick={() => setLogOpen(true)}>تسجيل نشاط</Btn>
            </>
          ) : (
            <p className="small muted">اختر برنامجاً من البطاقة أعلاه ليظهر جدول يومك.</p>
          )}
        </Card>
      </Section>

      <div className="grid-2">
        <Card className="tight">
          <div className="row between"><b className="small">💧 الماء</b><small>{water}/8</small></div>
          <div className="row" style={{ marginTop: 8, gap: 6 }}>
            <Btn variant="secondary" className="small" onClick={() => setWater(water - 1)}>−</Btn>
            <div style={{ flex: 1, textAlign: 'center', fontSize: '1.3rem', fontWeight: 700 }}>{water}</div>
            <Btn variant="secondary" className="small" onClick={() => setWater(water + 1)}>+</Btn>
          </div>
          <small className="tiny muted">أكواب اليوم</small>
        </Card>
        <Card className="tight">
          <div className="row between"><b className="small">😴 النوم</b><small>{state.sport.sleep[today] ?? '—'} س</small></div>
          <div className="row" style={{ marginTop: 8 }}>
            <input type="number" min={0} max={14} value={sleepInput} onChange={(e) => setSleepInput(Number(e.target.value))} aria-label="ساعات النوم" />
            <Btn variant="secondary" className="small" onClick={() => update((s) => { s.sport.sleep[today] = sleepInput; })}>حفظ</Btn>
          </div>
          <small className="tiny muted">الهدف 7–8 ساعات</small>
        </Card>
      </div>

      <Section title="النشاط في 7 أيام">
        <Card>
          <Bars data={last7.map((d) => d.value)} labels={last7.map((d) => d.label)} suffix=" دقيقة" />
          <p className="tiny muted" style={{ marginTop: 8 }}>المجموع: {last7.reduce((a, d) => a + d.value, 0)} دقيقة.</p>
        </Card>
      </Section>

      <Section title="متابعة إضافية (اختيارية)">
        <Card className="stack">
          <div className="grid-2">
            <Field label="الوزن (كغ)">
              <div className="row">
                <input type="number" step="0.1" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} placeholder="—" />
                <Btn variant="secondary" className="small" onClick={() => {
                  const kg = Number(weightInput);
                  if (!kg) return toast('أدخل وزناً صحيحاً.');
                  update((s) => { s.sport.weight.unshift({ date: today, kg }); });
                  setWeightInput('');
                }}>حفظ</Btn>
              </div>
            </Field>
            <Field label="الخطوات اليوم">
              <div className="row">
                <input type="number" value={stepsInput} onChange={(e) => setStepsInput(Number(e.target.value))} />
                <Btn variant="secondary" className="small" onClick={() => update((s) => { s.sport.steps[today] = stepsInput; })}>حفظ</Btn>
              </div>
            </Field>
          </div>
          {state.sport.weight.length > 0 && (
            <div className="row wrap">
              {state.sport.weight.slice(0, 4).map((w) => <span key={w.date} className="chip">{w.date}: {w.kg} كغ</span>)}
            </div>
          )}
          <p className="tiny muted">
            الخطوات تُدخل يدوياً في هذه النسخة. عدّاد الخطوات التلقائي يحتاج إذن مستشعر الحركة في تطبيق الجوال الأصلي.
          </p>
        </Card>
      </Section>

      <Section title="مكتبة التمارين">
        <div className="list">
          {EXERCISES.map((e) => (
            <button key={e.id} className="item" style={{ textAlign: 'start' }} onClick={() => setDetail(e)}>
              <span className="grow"><b className="small">{e.name}</b><small>{e.minutes} دقيقة · {e.how.slice(0, 52)}…</small></span>
              <span className="chip">تفاصيل</span>
            </button>
          ))}
        </div>
        <p className="tiny muted" style={{ marginTop: 8 }}>الفيديوهات التوضيحية ستُضاف في تطبيق الجوال. الشرح النصي هنا كافٍ للبدء الآمن.</p>
      </Section>

      <Card className="stack">
        <b className="small">تنبيه صحي</b>
        <p className="tiny muted">
          خصّص الجهد حسب عمرك ولياقتك وحالتك الصحية. أوقف التمرين عند ألم الصدر أو ضيق النفس أو الدوار، واطلب مساعدة طبية.
          إن كنت تتعافى من مادة تؤثر على القلب أو الضغط، اسأل طبيبك قبل بدء برنامج مكثف.
        </p>
        <div className="row">
          <a className="btn secondary small" href="https://www.who.int/news-room/fact-sheets/detail/physical-activity" target="_blank" rel="noreferrer">إرشادات النشاط (WHO)</a>
        </div>
      </Card>

      {todayLogs.length > 0 && (
        <Section title="نشاط اليوم المسجّل">
          <div className="list">
            {todayLogs.map((l) => <div key={l.id} className="item"><span className="grow"><b className="small">{l.name}</b><small>{l.minutes} دقيقة</small></span></div>)}
          </div>
        </Section>
      )}

      <Modal open={logOpen} onClose={() => setLogOpen(false)} title="تسجيل نشاط">
        <Field label="التمرين">
          <select value={picked} onChange={(e) => setPicked(e.target.value)}>
            {EXERCISES.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </Field>
        <Field label={`المدة: ${minutes} دقيقة`}>
          <input type="range" min={3} max={90} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </Field>
        <Btn onClick={addLog}>حفظ</Btn>
      </Modal>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.name ?? ''}>
        {detail && (
          <div className="stack">
            <p className="small">{detail.how}</p>
            {detail.caution && <div className="danger-note">{detail.caution}</div>}
            <div className="row between">
              <span className="chip">{detail.minutes} دقيقة</span>
              <span className="chip">{detail.level === 'low' ? 'خفيف' : detail.level === 'medium' ? 'متوسط' : 'متقدم'}</span>
            </div>
            <div className="row">
              <Btn variant="secondary" onClick={() => setTimer({ on: true, left: detail.minutes * 60 })}>بدء مؤقت</Btn>
              <Btn onClick={() => { setPicked(detail.id); setMinutes(detail.minutes); setDetail(null); setLogOpen(true); }}>تسجيل</Btn>
            </div>
            {timer && (
              <Card className="center">
                <div style={{ fontSize: '2rem', fontWeight: 800 }}>{String(Math.floor(timer.left / 60)).padStart(2, '0')}:{String(timer.left % 60).padStart(2, '0')}</div>
                <div className="row">
                  <Btn variant="secondary" className="small" onClick={() => {
                    const id = window.setInterval(() => {
                      setTimer((t) => {
                        if (!t || t.left <= 1) { window.clearInterval(id); return { on: false, left: 0 }; }
                        return { ...t, left: t.left - 1 };
                      });
                    }, 1000);
                    setTimeout(() => window.clearInterval(id), detail.minutes * 60 * 1000 + 2000);
                  }}>تشغيل</Btn>
                  <Btn variant="secondary" className="small" onClick={() => setTimer(null)}>إغلاق</Btn>
                </div>
              </Card>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
