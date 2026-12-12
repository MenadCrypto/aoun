import { useMemo } from 'react';
import {
  ACHIEVEMENTS, DAILY_CHALLENGES, DAILY_SPIRIT_CHALLENGES, HOPE_MESSAGES, SPORT_PROGRAMS,
  dayIndexFrom, levelOf, programDay, todayKey, trackById,
} from '../content';
import { useAoun, streak, moneySaved, unitsAvoided, streakParts, longestStreak } from '../store';
import { Btn, Card, Section, useNav, useNow } from '../ui';

export default function Home({ openSos }: { openSos: () => void }) {
  const { state, update } = useAoun();
  const nav = useNav();
  const now = useNow(1000);
  const dayIdx = dayIndexFrom(state.program.start, now);
  const dayNum = Math.min(90, Math.max(1, dayIdx));
  const today = todayKey();
  const done = Boolean(state.program.records[today]);
  const activeTrack = state.tracks[0];
  const t = activeTrack ? trackById(activeTrack.id) : null;
  const pd = programDay(dayNum, state.tracks.map((x) => x.id));
  const assessment = state.assessments.find((a) => a.date === today);
  const lvl = levelOf(state.points);
  const adhkarSets = ['morning', 'evening', 'sleep', 'wake'];
  const adhkarDone = adhkarSets.filter((s) => (state.spiritual.adhkar[today] ?? []).some((id) => id.startsWith(s))).length;
  const spiritualChallenge = DAILY_SPIRIT_CHALLENGES[new Date().getDate() % DAILY_SPIRIT_CHALLENGES.length];
  const sportDone = state.sport.logs.some((l) => l.date === today);
  const water = state.sport.water[today] ?? 0;
  const challengeIds = useMemo(() => {
    const seed = new Date().getDate();
    return [0, 1, 2].map((i) => DAILY_CHALLENGES[(seed + i * 3) % DAILY_CHALLENGES.length]);
  }, []);
  const doneChallenges = state.challengesDone[today] ?? [];
  const hour = now.getHours();
  const greeting = hour < 12 ? 'صباح الخير' : hour < 18 ? 'مساء الخير' : 'مساء الخير';
  const parts = activeTrack ? streakParts(activeTrack, now) : null;
  const name = state.profile?.name ?? 'رفيقي';

  const completeDay = () => {
    update((s) => {
      s.program.records[today] = { date: today, trackIds: s.tracks.map((x) => x.id) };
      if (!s.achievements[`day-${dayNum}`]) {
        s.points += 15;
        s.achievements[`day-${dayNum}`] = new Date().toISOString();
      }
    });
  };

  const toggleChallenge = (id: string) => {
    update((s) => {
      const list = new Set(s.challengesDone[today] ?? []);
      if (list.has(id)) list.delete(id);
      else {
        list.add(id);
        s.points += DAILY_CHALLENGES.find((c) => c.id === id)?.points ?? 5;
      }
      s.challengesDone[today] = Array.from(list);
    });
  };

  const treeGrowth = Math.min(1, (activeTrack ? streak(activeTrack) : 0) / 90);

  return (
    <div className="page stack">
      <div className="row between">
        <div>
          <p className="muted small">{greeting}،</p>
          <h1 style={{ fontSize: '1.5rem' }}>{name}</h1>
        </div>
        <button className="icon-btn" onClick={() => nav.go('settings')} aria-label="الإعدادات">⚙️</button>
      </div>

      {/* بطاقة العداد */}
      <Card className="hero">
        <div className="row between">
          <span className="chip" style={{ background: 'rgba(255,255,255,.12)', borderColor: 'rgba(255,255,255,.2)', color: '#fff' }}>
            {t ? t.name : 'لا يوجد مجال'}
          </span>
          <button className="btn ghost small" style={{ color: '#fff' }} onClick={() => nav.go('counters')}>كل العدادات ←</button>
        </div>
        {activeTrack && parts ? (
          <>
            <div style={{ marginTop: 12 }}>
              <span className="big-number">{parts.days}</span>
              <span style={{ marginInlineStart: 8, fontSize: '0.9rem', opacity: 0.85 }}>يوم</span>
            </div>
            <div className="counter-units" dir="rtl">
              <div><b>{parts.hours}</b><small>ساعة</small></div>
              <div><b>{parts.minutes}</b><small>دقيقة</small></div>
              <div><b>{parts.seconds}</b><small>ثانية</small></div>
            </div>
            <div className="row between" style={{ marginTop: 14 }}>
              <small>الأطول: {longestStreak(activeTrack)} يوم</small>
              <small>وفّرت ≈ {moneySaved(activeTrack)} دج</small>
              <small>تجنّبت {unitsAvoided(activeTrack)} {t?.unit}</small>
            </div>
            <div className="progress" style={{ marginTop: 12, background: 'rgba(255,255,255,.18)' }}>
              <span style={{ width: `${Math.min(100, (streak(activeTrack) / 90) * 100)}%`, background: 'linear-gradient(90deg,#f0d98a,#c9a227)' }} />
            </div>
            <p className="tiny" style={{ marginTop: 6, opacity: 0.75 }}>
              بدأت في {new Date(activeTrack.startedAt).toLocaleDateString('ar')} — مرّ {Math.min(100, Math.round((streak(activeTrack) / 90) * 100))}% من برنامج التسعين يوماً.
            </p>
          </>
        ) : (
          <p className="small">أضف مجالاً من الإعدادات لتبدأ العدّاد.</p>
        )}
      </Card>

      {state.tracks.length > 1 && (
        <div className="tabs">
          {state.tracks.map((tr) => (
            <button key={tr.id} className={activeTrack?.id === tr.id ? 'on' : ''} onClick={() => {
              update((s) => {
                const i = s.tracks.findIndex((x) => x.id === tr.id);
                if (i > 0) {
                  const [m] = s.tracks.splice(i, 1);
                  s.tracks.unshift(m);
                }
              });
            }}>{trackById(tr.id).name} · {streak(tr)}</button>
          ))}
        </div>
      )}

      {/* مهام اليوم */}
      <Card>
        <div className="card-title">
          <div>
            <small className="muted">مهمة اليوم {dayNum} · {pd.phase.name}</small>
            <h3 style={{ marginTop: 2 }}>{pd.task}</h3>
          </div>
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>💡 {pd.healthTip}</p>
        <div className="row" style={{ marginTop: 12 }}>
          <Btn variant={done ? 'secondary' : 'gold'} onClick={completeDay} disabled={done}>
            {done ? '✓ أُنجز اليوم' : 'أنجزت مهمة اليوم'}
          </Btn>
          <Btn variant="secondary" onClick={() => nav.go('program')}>البرنامج</Btn>
        </div>
      </Card>

      {/* النجدة ورفيق عون */}
      <div className="grid-2">
        <button className="card hero-sos" style={{ textAlign: 'start' }} onClick={openSos}>
          <div style={{ fontSize: '1.6rem' }}>🆘</div>
          <b style={{ display: 'block', marginTop: 6 }}>زر النجدة</b>
          <small className="muted">لحظة صعبة؟ ابدأ هنا</small>
        </button>
        <button className="card" style={{ textAlign: 'start', background: 'linear-gradient(150deg,#f6efd8,#fff)' }} onClick={() => nav.go('coach')}>
          <div style={{ fontSize: '1.6rem' }}>🤖</div>
          <b style={{ display: 'block', marginTop: 6 }}>رفيق عَوْن</b>
          <small className="muted">دعم على مدار الساعة</small>
        </button>
      </div>

      {/* تقييم اليوم */}
      <Card>
        <div className="card-title">
          <h3>تقرير حالتك اليومية</h3>
          <small>{assessment ? 'مكتمل اليوم' : 'لم يُسجَّل'}</small>
        </div>
        {assessment ? (
          <div className="grid-3">
            <div className="stat"><b>{assessment.mood} من 5</b><small>المزاج</small></div>
            <div className="stat"><b>{assessment.craving} من 10</b><small>الرغبة</small></div>
            <div className="stat"><b>{assessment.stress} من 10</b><small>التوتر</small></div>
          </div>
        ) : (
          <p className="small muted">سجّل مزاجك ورغبتك وتوترك في دقيقة، وستُخصّص رسائل اليوم بناءً عليها.</p>
        )}
        <Btn variant="secondary" className="" onClick={() => nav.go('assessment')} >{assessment ? 'تعديل التقييم' : 'بدء التقييم اليومي'}</Btn>
      </Card>

      {/* النشاط والروحانية */}
      <div className="grid-2">
        <Card className="tight">
          <div className="row between"><b className="small">🏃 الرياضة</b><small className="muted">{water}/8 💧</small></div>
          <p className="tiny muted" style={{ margin: '6px 0' }}>{sportDone ? 'أنجزت نشاطاً اليوم' : state.sport.programId ? SPORT_PROGRAMS.find((p) => p.id === state.sport.programId)?.name : 'اختر برنامجاً رياضياً'}</p>
          <Btn variant="secondary" className="small" onClick={() => nav.go('sport')}>فتح</Btn>
        </Card>
        <Card className="tight">
          <div className="row between"><b className="small">🕌 الورد اليومي</b><small className="muted">{adhkarDone}/4</small></div>
          <p className="tiny muted" style={{ margin: '6px 0' }}>{spiritualChallenge.slice(0, 46)}…</p>
          <Btn variant="secondary" className="small" onClick={() => nav.go('spiritual')}>فتح</Btn>
        </Card>
      </div>

      {/* شجرة النمو */}
      <Card>
        <div className="card-title">
          <h3>شجرة نموّك</h3>
          <small className="muted">{Math.round(treeGrowth * 100)}% من 90 يوماً</small>
        </div>
        <Tree growth={treeGrowth} />
        <p className="tiny muted center" style={{ marginTop: 4 }}>تنمو الشجرة مع أيام الالتزام. الانتكاسة تُبطئ النمو، لا تُحرقه.</p>
      </Card>

      {/* التحديات */}
      <Section title="تحديات اليوم">
        <Card>
          <div className="list">
            {challengeIds.map((c) => (
              <button key={c.id} className={`item ${doneChallenges.includes(c.id) ? 'done' : ''}`} onClick={() => toggleChallenge(c.id)} style={{ textAlign: 'start' }}>
                <span className={`check ${doneChallenges.includes(c.id) ? 'on' : ''}`}>✓</span>
                <span className="grow"><b>{c.label}</b><small>+{c.points} نقطة</small></span>
              </button>
            ))}
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>المكافآت مرتبطة بالمجهود والاستمرارية، لا بسلسلة الأيام فقط.</p>
        </Card>
      </Section>

      {/* الإنجازات */}
      <Section title="أقرب إنجاز" action={<button onClick={() => nav.go('achievements')}>الكل</button>}>
        <Card>
          <div className="row">
            <span className={`badge ${Object.keys(state.achievements).length ? 'on' : ''}`}>🏅</span>
            <div className="grow">
              <b className="small">المستوى: {lvl.name} · {state.points} نقطة</b>
              <p className="tiny muted">أُنشئ {Object.keys(state.achievements).filter((k) => ACHIEVEMENTS.some((a) => a.id === k)).length} من {ACHIEVEMENTS.length} شارة.</p>
            </div>
          </div>
        </Card>
      </Section>

      <Card style={{ background: 'var(--green-3)' }}>
        <p className="verse" style={{ margin: 0 }}>{HOPE_MESSAGES[new Date().getDate() % HOPE_MESSAGES.length]}</p>
        <button className="btn ghost small" style={{ marginTop: 6, color: 'var(--green-2)' }} onClick={() => nav.go('spiritual')}>المزيد في القسم الروحي ←</button>
      </Card>

      <div className="row" style={{ justifyContent: 'center', marginTop: 4 }}>
        <small className="muted">عَوْن – كل يوم خطوة نحو حياة أفضل</small>
      </div>
    </div>
  );
}

export function Tree({ growth }: { growth: number }) {
  const leaves = Math.round(8 + growth * 28);
  const trunkH = 26 + growth * 34;
  return (
    <svg viewBox="0 0 240 170" className="tree" role="img" aria-label={`شجرة النمو ${Math.round(growth * 100)}%`}>
      <defs>
        <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2e8b63" />
          <stop offset="1" stopColor="#0b3d2e" />
        </linearGradient>
      </defs>
      <rect x="0" y="136" width="240" height="24" rx="12" fill="var(--card-2)" />
      <rect x="114" y={136 - trunkH} width="12" height={trunkH} rx="6" fill="#8a6a3f" />
      <ellipse cx="120" cy={128 - trunkH} rx={30 + growth * 55} ry={22 + growth * 34} fill="url(#leaf)" opacity="0.92" />
      {Array.from({ length: leaves }).map((_, i) => {
        const a = (i / leaves) * Math.PI * 2;
        const r = 16 + growth * 44;
        return (
          <circle key={i} cx={120 + Math.cos(a) * r} cy={128 - trunkH + Math.sin(a) * r * 0.62} r={3 + growth * 3} fill={i % 5 === 0 ? '#c9a227' : '#2e8b63'} opacity={0.75} />
        );
      })}
      <text x="120" y="160" textAnchor="middle" fontSize="9" fill="var(--muted)">{Math.round(growth * 90)} / 90 يوماً</text>
    </svg>
  );
}
