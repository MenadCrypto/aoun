import { useMemo, useState } from 'react';
import { PHASES, dayIndexFrom, phaseOfDay, programDay, todayKey } from '../content';
import { useAoun } from '../store';
import { Btn, Card, Empty, Section, arabicDate, useNav, useToast } from '../ui';

export default function Program() {
  const { state, update } = useAoun();
  const nav = useNav();
  const toast = useToast();
  const today = todayKey();
  const todayIdx = Math.min(90, Math.max(1, dayIndexFrom(state.program.start)));
  const [day, setDay] = useState(todayIdx);
  const [showFaith, setShowFaith] = useState(true);
  const [phaseFilter, setPhaseFilter] = useState<1 | 2 | 3>(phaseOfDay(todayIdx).id);

  const pd = useMemo(() => programDay(day, state.tracks.map((t) => t.id)), [day, state.tracks]);
  const doneCount = Object.keys(state.program.records).length;
  const progress = Math.round((doneCount / 90) * 100);
  const isDone = Boolean(state.program.records[today]) && day === todayIdx;

  const markDone = () => {
    if (state.tracks.length === 0) return toast('أضف مجال تعافٍ أولاً.');
    update((s) => {
      s.program.records[today] = { date: today, trackIds: s.tracks.map((t) => t.id) };
    });
    toast('أُنجز يوم اليوم. خطوة حقيقية.');
  };

  const notes = state.journal.filter((j) => j.kind !== 'note').slice(0, 3);

  return (
    <div className="page stack">
      <div className="row between">
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>برنامج 90 يوماً</h1>
          <p className="muted small">{doneCount} يوم منجز · {progress}%</p>
        </div>
        <button className="icon-btn" onClick={() => nav.go('plan')} aria-label="خطة منع الانتكاس">🧭</button>
      </div>

      <Card>
        <div className="progress"><span style={{ width: `${progress}%` }} /></div>
        <div className="row between" style={{ marginTop: 8 }}>
          <small className="muted">المرحلة الحالية: {phaseOfDay(todayIdx).name}</small>
          <small className="muted">اليوم {todayIdx} من 90</small>
        </div>
        <p className="tiny muted" style={{ marginTop: 8 }}>
          البرنامج دعم ذاتي متدرّج، ولا يضمن الشفاء في 90 يوماً ولا يعوّض العلاج المتخصص. بعض أنواع الاعتماد تحتاج خطة طبية.
        </p>
      </Card>

      <div className="tabs">
        {PHASES.map((p) => (
          <button key={p.id} className={phaseFilter === p.id ? 'on' : ''} onClick={() => { setPhaseFilter(p.id); setDay(p.days[0]); }}>
            المرحلة {p.id} · {p.name}
          </button>
        ))}
      </div>

      <Card>
        <div className="card-title">
          <div>
            <small className="muted">اليوم {pd.day} · {pd.phase.name} · الأسبوع {pd.week}</small>
            <h2 style={{ marginTop: 2 }}>{pd.title}</h2>
          </div>
          {isDone && <span className="chip on">✓ منجز</span>}
        </div>

        <div className="stack" style={{ marginTop: 6 }}>
          <Block icon="🎯" title="المهمة اليومية" text={pd.task} />
          {pd.trackTask && <Block icon="🧩" title="خاص بمجالك" text={pd.trackTask} />}
          <Block icon="💚" title="نصيحة صحية" text={pd.healthTip} />
          <Block icon="🧠" title="تمرين نفسي / سلوكي" text={pd.exercise} />
          <Block icon="🏃" title="نشاط رياضي" text={pd.sport} />
          <Block icon="✨" title="رسالة تحفيزية" text={pd.motivation} />
          {showFaith && <Block icon="🕌" title="محتوى إيماني (اختياري)" text={pd.faith} />}
        </div>

        <hr className="sep" />
        <div className="row between">
          <label className="row small muted">
            <input type="checkbox" checked={showFaith} onChange={(e) => setShowFaith(e.target.checked)} style={{ width: 18, height: 18 }} />
            إظهار المحتوى الإيماني
          </label>
          <div className="row" style={{ gap: 6 }}>
            <Btn variant="secondary" className="small" onClick={() => setDay((d) => Math.max(1, d - 1))}>← السابق</Btn>
            <Btn variant="secondary" className="small" onClick={() => setDay((d) => Math.min(90, d + 1))}>التالي →</Btn>
          </div>
        </div>
        {day === todayIdx ? (
          <Btn style={{ marginTop: 10 }} variant={isDone ? 'secondary' : 'gold'} onClick={markDone} disabled={isDone}>
            {isDone ? '✓ أُنجز اليوم' : 'أنجزت مهام اليوم'}
          </Btn>
        ) : (
          <p className="tiny muted" style={{ marginTop: 10 }}>يمكنك تسجيل الإنجاز في يومك الحالي فقط ({arabicDate(new Date())}).</p>
        )}
      </Card>

      <Section title="أهداف المرحلة">
        <Card>
          <div className="list">
            {pd.phase.goals.map((g) => (
              <div key={g} className="item" style={{ padding: '8px 10px' }}>
                <span className="check on" style={{ width: 22, height: 22, fontSize: '0.7rem' }}>•</span>
                <span className="small">{g}</span>
              </div>
            ))}
          </div>
        </Card>
      </Section>

      <Section title="خريطة الأيام">
        <Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 6 }}>
            {Array.from({ length: 90 }).map((_, i) => {
              const d = i + 1;
              const rec = state.program.records[Object.keys(state.program.records).find((k) => new Date(k).getTime() === new Date(state.program.start).getTime() + (d - 1) * 86400000) ?? ''];
              const doneDay = Boolean(rec);
              return (
                <button
                  key={d}
                  onClick={() => setDay(d)}
                  aria-label={`اليوم ${d}`}
                  style={{
                    aspectRatio: '1', borderRadius: 9, border: d === day ? '2px solid var(--gold)' : '1px solid var(--line)',
                    background: doneDay ? 'var(--green-2)' : d < todayIdx ? 'var(--green-3)' : 'var(--card-2)',
                    color: doneDay ? '#fff' : 'var(--muted)', fontSize: '0.65rem', fontWeight: 600,
                  }}
                >{d}</button>
              );
            })}
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>
            الأخضر الغامق: يوم مسجّل. الأخضر الفاتح: يوم مضى دون تسجيل. يمكنك تسجيل الأيام من جديد بفتحها.
          </p>
        </Card>
      </Section>

      {notes.length > 0 && (
        <Section title="آخر ملاحظاتك">
          <div className="list">
            {notes.map((n) => (
              <Card key={n.id} className="tight">
                <small className="muted">{arabicDate(n.at)} · {n.kind === 'victory' ? 'انتصار' : 'ملاحظة'}</small>
                <p className="small">{n.text}</p>
              </Card>
            ))}
          </div>
        </Section>
      )}

      {state.tracks.length === 0 && (
        <Empty title="لا يوجد مجال تعافٍ" text="أضف مجالاً من الإعدادات لتخصيص البرنامج والعداد." action={<Btn onClick={() => nav.go('settings')}>الإعدادات</Btn>} />
      )}
    </div>
  );
}

function Block({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="item" style={{ alignItems: 'flex-start', padding: 12 }}>
      <span style={{ fontSize: '1.05rem' }}>{icon}</span>
      <span className="grow">
        <small className="muted">{title}</small>
        <b style={{ fontWeight: 500, fontSize: '0.88rem', lineHeight: 1.7 }}>{text}</b>
      </span>
    </div>
  );
}
