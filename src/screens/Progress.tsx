import { useMemo, useState } from 'react';
import {
  ACHIEVEMENTS, DAILY_CHALLENGES, DOMAINS, LEVELS, TRACKS, levelOf, programDay, todayKey, trackById,
} from '../content';
import { longestStreak, moneySaved, streak, streakParts, unitsAvoided, useAoun } from '../store';
import type { Assessment, Relapse } from '../types';
import { Btn, Card, Empty, Field, Line, Modal, Ring, Section, arabicDate, localDateTimeInput, useNav, useToast } from '../ui';

/* ============================ العدادات ============================ */
export function Counters({ openSos }: { openSos: () => void }) {
  const { state, update } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [addOpen, setAddOpen] = useState(false);
  const [domain, setDomain] = useState(DOMAINS[0].id);
  const [trackId, setTrackId] = useState(TRACKS[0].id);
  const [startAt, setStartAt] = useState(() => localDateTimeInput());
  const [relapseFor, setRelapseFor] = useState<string | null>(null);
  const [cause, setCause] = useState('ضغط نفسي');
  const [trigger, setTrigger] = useState('');
  const [feeling, setFeeling] = useState(7);
  const [note, setNote] = useState('');

  const add = () => {
    if (state.tracks.some((t) => t.id === trackId)) return toast('هذا المجال موجود بالفعل.');
    update((s) => {
      s.tracks.push({ id: trackId, startedAt: new Date(startAt).toISOString(), bestDays: 0, totalCleanDays: 0, relapses: [] });
    });
    setAddOpen(false);
    toast('أُضيف العداد.');
  };

  const saveRelapse = () => {
    if (!relapseFor) return;
    update((s) => {
      const tr = s.tracks.find((x) => x.id === relapseFor);
      if (!tr) return;
      const days = streak(tr);
      tr.bestDays = Math.max(tr.bestDays, days);
      tr.totalCleanDays += days;
      const r: Relapse = {
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        cause,
        trigger: trigger.trim(),
        feeling,
        note: note.trim() || undefined,
        returnedAt: new Date().toISOString(),
      };
      tr.relapses.unshift(r);
      tr.startedAt = new Date().toISOString();
    });
    setRelapseFor(null);
    setTrigger('');
    setNote('');
    toast('سُجّلت العودة. عدّاد جديد بدأ الآن، وأيامك السابقة محفوظة.');
  };

  const removeTrack = (id: string) => {
    if (!confirm('حذف هذا العداد وسجلّه؟ لا يمكن التراجع.')) return;
    update((s) => { s.tracks = s.tracks.filter((t) => t.id !== id); });
  };

  const totalMoney = state.tracks.reduce((a, t) => a + moneySaved(t), 0);

  return (
    <div className="page stack">
      <div className="row between">
        <h1 style={{ fontSize: '1.4rem' }}>عدادات التعافي</h1>
        <Btn variant="secondary" className="small" onClick={() => setAddOpen(true)}>+ عداد</Btn>
      </div>

      {state.tracks.length === 0 && (
        <Empty title="لا يوجد عدّاد بعد" text="أضف مجالاً واحداً أو أكثر. لكل مجال عدّاد مستقل وإحصاءات خاصة." action={<Btn onClick={() => setAddOpen(true)}>إضافة عدّاد</Btn>} />
      )}

      {state.tracks.map((tr) => {
        const t = trackById(tr.id);
        const parts = streakParts(tr);
        const pct = Math.min(100, (streak(tr) / 90) * 100);
        return (
          <Card key={tr.id} className="stack">
            <div className="row between">
              <div>
                <b>{t.name}</b>
                <p className="tiny muted">بدأ: {arabicDate(tr.startedAt)} · {DOMAINS.find((d) => d.id === t.domain)?.name}</p>
              </div>
              <Ring value={pct / 100} size={64} stroke={7} label={`${Math.round(pct)}%`} />
            </div>
            <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: '2.2rem', fontWeight: 800 }}>{parts.days}</span>
              <span className="small muted">يوم · {parts.hours} ساعة · {parts.minutes} دقيقة</span>
            </div>
            <div className="progress"><span style={{ width: `${pct}%` }} /></div>
            <div className="grid-2">
              <div className="stat"><b>{longestStreak(tr)} يوم</b><small>أطول فترة نجاح</small></div>
              <div className="stat"><b>{tr.totalCleanDays + streak(tr)} يوم</b><small>أيام حافظت فيها على الهدف</small></div>
              <div className="stat"><b>{moneySaved(tr)} دج</b><small>مال موفّر</small></div>
              <div className="stat"><b>{unitsAvoided(tr)} {t.unit}</b><small>تم تجنّبها</small></div>
            </div>
            <div className="row">
              <Btn variant="secondary" className="small" onClick={() => setRelapseFor(tr.id)}>تسجيل انتكاسة</Btn>
              <Btn variant="ghost" className="small" onClick={() => removeTrack(tr.id)}>حذف</Btn>
            </div>
            {tr.relapses.length > 0 && (
              <details className="faq">
                <summary>سجل الانتكاسات ({tr.relapses.length})</summary>
                <div className="list" style={{ marginTop: 8 }}>
                  {tr.relapses.map((r) => (
                    <div key={r.id} className="item" style={{ alignItems: 'flex-start' }}>
                      <span className="grow">
                        <b className="small">{arabicDate(r.at)} · {r.cause}</b>
                        <small>المحفز: {r.trigger || 'غير محدّد'} · الشدة: {r.feeling}/10</small>
                        {r.note && <small>ملاحظة: {r.note}</small>}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </Card>
        );
      })}

      <Section title="إحصاءات التقدم">
        <Card>
          <div className="grid-3">
            <div className="stat"><b>{state.tracks.length}</b><small>مجالات</small></div>
            <div className="stat"><b>{totalMoney}</b><small>دج موفّرة</small></div>
            <div className="stat"><b>{state.tracks.reduce((a, t) => a + t.relapses.length, 0)}</b><small>انتكاسات مسجّلة</small></div>
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>المال الموفّر تقديري بناءً على استهلاكك اليومي الذي أدخلته. يمكنك تعديله من الإعدادات.</p>
        </Card>
      </Section>

      <Card className="hero">
        <b>الانتكاسة لا تلغي كل ما بنيته.</b>
        <p className="small" style={{ marginTop: 4 }}>تعلّم مما حدث، اطلب المساعدة إذا احتجت، وابدأ خطوتك التالية.</p>
        <div className="row" style={{ marginTop: 10 }}>
          <Btn variant="gold" onClick={() => nav.go('plan')}>خطة العودة</Btn>
          <Btn variant="secondary" onClick={openSos}>النجدة</Btn>
        </div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="إضافة عدّاد">
        <Field label="المجال">
          <select value={domain} onChange={(e) => { setDomain(e.target.value as typeof domain); const first = TRACKS.find((t) => t.domain === e.target.value); if (first) setTrackId(first.id); }}>
            {DOMAINS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="التفصيل">
          <select value={trackId} onChange={(e) => setTrackId(e.target.value)}>
            {TRACKS.filter((t) => t.domain === domain).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="بداية التعافي"><input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} /></Field>
        <Btn onClick={add}>إضافة</Btn>
      </Modal>

      <Modal open={Boolean(relapseFor)} onClose={() => setRelapseFor(null)} title="تسجيل انتكاسة">
        <div className="danger-note" style={{ marginBottom: 10 }}>
          هذه خطوة شجاعة، وليست نهاية الطريق. سنحفظ أيامك السابقة ونبدأ عدّاداً جديداً الآن.
        </div>
        <Field label="ما الذي سبق العودة؟">
          <select value={cause} onChange={(e) => setCause(e.target.value)}>
            {['ضغط نفسي', 'ملل وفراغ', 'وحدة', 'أصدقاء أو مكان', 'تعب وقلة نوم', 'مناسبة أو حفلة', 'محفز رقمي', 'لم أعرف السبب'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="المحفز المحدد" hint="ماذا كان يحدث قبلها بدقائق؟">
          <input value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="مثال: خلاف في العمل ثم جلست وحدي" />
        </Field>
        <Field label={`شدة الرغبة عند العودة: ${feeling} من 10`}>
          <input type="range" min={1} max={10} value={feeling} onChange={(e) => setFeeling(Number(e.target.value))} />
        </Field>
        <Field label="ملاحظة قصيرة (اختياري)">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </Field>
        <Btn variant="danger" onClick={saveRelapse}>تسجيل والبدء من جديد</Btn>
      </Modal>
    </div>
  );
}

/* ============================ التقييم النفسي ============================ */
const TRIGGER_OPTIONS = ['وحدة', 'ضغط عمل/دراسة', 'خلاف عائلي', 'ملل وفراغ', 'قلة نوم', 'أصدقاء', 'مكان معيّن', 'محتوى رقمي', 'جوع', 'تعب', 'لا شيء'];

export function AssessmentScreen() {
  const { state, update } = useAoun();
  const toast = useToast();
  const today = todayKey();
  const existing = state.assessments.find((a) => a.date === today);
  const [mood, setMood] = useState(existing?.mood ?? 3);
  const [craving, setCraving] = useState(existing?.craving ?? 3);
  const [stress, setStress] = useState(existing?.stress ?? 4);
  const [sleep, setSleep] = useState(existing?.sleep ?? 3);
  const [activity, setActivity] = useState(existing?.activity ?? 2);
  const [adherence, setAdherence] = useState(existing?.adherence ?? 3);
  const [triggers, setTriggers] = useState<string[]>(existing?.triggers ?? []);
  const [note, setNote] = useState(existing?.note ?? '');

  const save = () => {
    update((s) => {
      const entry: Assessment = {
        date: today, mood, craving, stress, sleep, activity, adherence, triggers, note: note.trim() || undefined, hour: new Date().getHours(),
      };
      const i = s.assessments.findIndex((a) => a.date === today);
      if (i >= 0) s.assessments[i] = entry;
      else s.assessments.unshift(entry);
      s.points += 5;
    });
    toast('حُفظ تقييم اليوم. شكراً لصدقك.');
  };

  const week = useMemo(() => state.assessments.slice(0, 7), [state.assessments]);
  const avg = (k: keyof Assessment) => {
    if (!week.length) return 0;
    const nums = week.map((a) => Number(a[k]) || 0);
    return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
  };
  const peaks = week.filter((a) => a.craving >= 6).map((a) => `${a.hour}:00`);
  const freqTriggers = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of week) for (const t of a.triggers) m.set(t, (m.get(t) ?? 0) + 1);
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [week]);

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>التقييم اليومي</h1>
      <p className="muted small">دقيقة واحدة تساعدنا على تخصيص مهامك ورسائلك. هذا ليس تشخيصاً طبياً.</p>

      <Card className="stack">
        <Scale label="الحالة النفسية" value={mood} min={1} max={5} onChange={setMood} labels={['سيئة جداً', 'سيئة', 'متوسطة', 'جيدة', 'جيدة جداً']} />
        <Scale label="الرغبة في العودة للسلوك" value={craving} min={0} max={10} onChange={setCraving} />
        <Scale label="مستوى التوتر" value={stress} min={0} max={10} onChange={setStress} />
        <Scale label="جودة النوم" value={sleep} min={1} max={5} onChange={setSleep} labels={['سيئ جداً', 'سيئ', 'مقبول', 'جيد', 'ممتاز']} />
        <Scale label="مستوى النشاط اليوم" value={activity} min={0} max={5} onChange={setActivity} />
        <Scale label="الالتزام بالبرنامج" value={adherence} min={0} max={5} onChange={setAdherence} />
        <div>
          <b className="small">المحفزات التي تعرضت لها اليوم</b>
          <div className="row wrap" style={{ marginTop: 6 }}>
            {TRIGGER_OPTIONS.map((t) => (
              <button key={t} className={`chip ${triggers.includes(t) ? 'on' : ''}`} onClick={() => setTriggers((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])}>{t}</button>
            ))}
          </div>
        </div>
        <Field label="ملاحظة (اختياري)"><textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="ماذا حدث اليوم؟" /></Field>
        <Btn onClick={save}>{existing ? 'تحديث تقييم اليوم' : 'حفظ تقييم اليوم'}</Btn>
      </Card>

      <Section title="التقرير الأسبوعي">
        {week.length === 0 ? (
          <Empty icon="📊" title="لا توجد بيانات كافية" text="سجّل تقييمك اليومي، وسيُبنى التقرير الأسبوعي من بياناتك الحقيقية." />
        ) : (
          <Card className="stack">
            <Line points={[...week].reverse().map((a) => a.craving)} labels={[...week].reverse().map((a) => a.date.slice(5))} />
            <div className="grid-2">
              <div className="stat"><b>{avg('mood')} من 5</b><small>متوسط المزاج</small></div>
              <div className="stat"><b>{avg('craving')} من 10</b><small>متوسط الرغبة</small></div>
              <div className="stat"><b>{avg('stress')} من 10</b><small>متوسط التوتر</small></div>
              <div className="stat"><b>{avg('sleep')} من 5</b><small>متوسط النوم</small></div>
            </div>
            <div>
              <b className="small">نقاط القوة</b>
              <ul className="small muted">
                {avg('adherence') >= 3.5 && <li>التزام جيد بالبرنامج ({avg('adherence')}/5).</li>}
                {avg('sleep') >= 3 && <li>نومك في مستوى مقبول، حافظ على موعده.</li>}
                {week.filter((a) => a.activity >= 3).length >= 3 && <li>نشاط بدني منتظم في معظم الأيام.</li>}
                {avg('craving') < 5 && <li>مستوى الرغبة تحت السيطرة في المتوسط.</li>}
                {avg('adherence') < 3.5 && avg('sleep') < 3 && <li>أنت مستمر في التسجيل؛ الوعي نفسه إنجاز.</li>}
              </ul>
            </div>
            <div>
              <b className="small">الصعوبات المتكررة</b>
              <ul className="small muted">
                {freqTriggers.length === 0 && <li>لم تُسجَّل محفزات متكررة هذا الأسبوع.</li>}
                {freqTriggers.map(([t, n]) => <li key={t}>{t} — تكرّر {n} مرة.</li>)}
                {peaks.length > 0 && <li>أوقات ارتفاع الرغبة: {Array.from(new Set(peaks)).join('، ')}.</li>}
                {avg('stress') >= 6 && <li>توتر مرتفع: جرّب التنفس والمشي قبل أن يتحول إلى رغبة.</li>}
              </ul>
            </div>
            <div>
              <b className="small">الأهداف القادمة</b>
              <ul className="small muted">
                <li>{avg('sleep') < 3 ? 'تقديم موعد النوم 30 دقيقة لمدة 5 أيام.' : 'الحفاظ على موعد النوم الحالي خلال الأسبوع.'}</li>
                <li>{avg('activity') < 2 ? 'ثلاث جلسات مشي 15 دقيقة هذا الأسبوع.' : 'إضافة تمرين قوة بسيط مرتين أسبوعياً.'}</li>
                <li>{freqTriggers[0] ? `خطة بديلة لمحفز «${freqTriggers[0][0]}».` : 'مراجعة خطة منع الانتكاس وتحديثها.'}</li>
              </ul>
            </div>
            <p className="tiny muted">هذه قراءة ذاتية للبيانات، وليست تشخيصاً للاكتئاب أو أي اضطراب. إذا استمرت الأعراض أسبوعين أو أثّرت على حياتك، تواصل مع مختص.</p>
          </Card>
        )}
      </Section>

      <Section title="آخر التقييمات">
        <div className="list">
          {state.assessments.slice(0, 8).map((a) => (
            <div key={a.date} className="item">
              <span className="grow"><b className="small">{arabicDate(a.date)}</b><small>مزاج {a.mood}/5 · رغبة {a.craving}/10 · توتر {a.stress}/10</small></span>
              <span className="chip">{a.triggers.length || 0} محفز</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Scale({ label, value, min, max, onChange, labels }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; labels?: string[] }) {
  return (
    <div>
      <div className="row between">
        <b className="small">{label}</b>
        <span className="chip on">{labels ? `${value} · ${labels[value - min] ?? ''}` : `${value} من ${max}`}</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </div>
  );
}

/* ============================ خطة منع الانتكاس ============================ */
export function PlanScreen() {
  const { state, update } = useAoun();
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [planFor, setPlanFor] = useState('');
  const [person, setPerson] = useState('');
  const [place, setPlace] = useState('');
  const [alt, setAlt] = useState('');
  const [sign, setSign] = useState('');
  const [returnPlan, setReturnPlan] = useState(state.plan.returnPlan);
  const [saved, setSaved] = useState(false);

  const addTrigger = () => {
    if (!label.trim() || !planFor.trim()) return toast('اكتب المحفز والخطة البديلة.');
    update((s) => { s.plan.triggers.push({ id: crypto.randomUUID(), label: label.trim(), plan: planFor.trim() }); });
    setLabel(''); setPlanFor('');
  };
  const addTag = (field: 'riskyPeople' | 'riskyPlaces' | 'alternatives' | 'warningSigns', value: string, clear: () => void) => {
    if (!value.trim()) return;
    update((s) => { s.plan[field].push(value.trim()); });
    clear();
  };
  const savePlan = () => {
    update((s) => { s.plan.returnPlan = returnPlan; s.points += 10; });
    setSaved(true);
    toast('حُفظت خطة العودة.');
    setTimeout(() => setSaved(false), 2000);
  };

  const allRelapses = state.tracks.flatMap((t) => t.relapses.map((r) => ({ ...r, track: trackById(t.id).name })));

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>خطة الحماية من الانتكاس</h1>
      <p className="muted small">خطة مكتوبة قبل الأزمة تعمل أفضل من قرار في وسطها.</p>

      <Card className="stack">
        <h3>المحفزات والخطط البديلة</h3>
        {state.plan.triggers.length === 0 && <p className="small muted">أضف أول محفز. مثال: «بعد العمل، وحدتي في السيارة» → «أمشي 10 دقائق قبل الدخول، وأتصل بأخي».</p>}
        <div className="list">
          {state.plan.triggers.map((t) => (
            <div key={t.id} className="item" style={{ alignItems: 'flex-start' }}>
              <span className="grow"><b className="small">⚠️ {t.label}</b><small>↳ {t.plan}</small></span>
              <button className="btn ghost small" onClick={() => update((s) => { s.plan.triggers = s.plan.triggers.filter((x) => x.id !== t.id); })}>حذف</button>
            </div>
          ))}
        </div>
        <div className="grid-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="المحفز" />
          <input value={planFor} onChange={(e) => setPlanFor(e.target.value)} placeholder="الخطة البديلة" />
        </div>
        <Btn variant="secondary" onClick={addTrigger}>+ إضافة محفز</Btn>
      </Card>

      <Card className="stack">
        <h3>الناس والأماكن عالية الخطورة</h3>
        <TagList field="riskyPeople" title="أشخاص" values={state.plan.riskyPeople} value={person} setValue={setPerson} add={addTag} />
        <TagList field="riskyPlaces" title="أماكن" values={state.plan.riskyPlaces} value={place} setValue={setPlace} add={addTag} />
      </Card>

      <Card className="stack">
        <h3>أنشطة تجاوز الرغبة</h3>
        <TagList field="alternatives" title="أنشطة" values={state.plan.alternatives} value={alt} setValue={setAlt} add={addTag} />
      </Card>

      <Card className="stack">
        <h3>علامات الإنذار المبكر</h3>
        <TagList field="warningSigns" title="علامات" values={state.plan.warningSigns} value={sign} setValue={setSign} add={addTag} />
        <p className="tiny muted">أمثلة: الانسحاب من الناس، إهمال النوم، الاقتراب من أماكن قديمة، الكذب الصغير.</p>
      </Card>

      <Card className="stack">
        <h3>خطة العودة إلى التعافي</h3>
        <p className="small muted">اكتب خطواتك إن حدثت انتكاسة. الأفضل أن تكون أربع خطوات فقط.</p>
        <textarea value={returnPlan} onChange={(e) => setReturnPlan(e.target.value)} maxLength={800} placeholder="1) أتوقف عن اللوم وأتصل بـ…&#10;2) أسجّل الانتكاسة وأحدد المحفز&#10;3) أزيل أدوات الوصول من المنزل&#10;4) أبدأ عدّاداً جديداً وأبلغ شخصاً موثوقاً" />
        <Btn onClick={savePlan}>{saved ? '✓ حُفظت' : 'حفظ الخطة'}</Btn>
        <div className="row wrap">
          <a className="btn secondary small" href={`sms:${(state.contacts[0]?.phone ?? '').replace(/\s/g, '')}`}>مراسلة جهة الاتصال</a>
          <Btn variant="secondary" className="small" onClick={() => window.print()}>طباعة / PDF</Btn>
        </div>
      </Card>

      <Section title="سجل الانتكاسات">
        {allRelapses.length === 0 ? (
          <Empty icon="🛡️" title="لا توجد انتكاسات مسجّلة" text="إن حدثت، سجّلها بصدق. السجل يساعدك على رؤية النمط لا على لوم نفسك." />
        ) : (
          <div className="list">
            {allRelapses.map((r) => (
              <Card key={r.id} className="tight">
                <div className="row between"><b className="small">{arabicDate(r.at)}</b><span className="chip">{r.track}</span></div>
                <p className="small">السبب: {r.cause} · المحفز: {r.trigger || 'غير محدد'} · الشدة: {r.feeling}/10</p>
                {r.note && <p className="tiny muted">«{r.note}»</p>}
              </Card>
            ))}
          </div>
        )}
      </Section>

      <Card className="hero">
        <p className="verse" style={{ margin: 0 }}>الانتكاسة لا تلغي كل ما بنيته. تعلّم مما حدث، اطلب المساعدة إذا احتجت، وابدأ خطوتك التالية.</p>
      </Card>
    </div>
  );
}

function TagList({ field, title, values, value, setValue, add }: {
  field: 'riskyPeople' | 'riskyPlaces' | 'alternatives' | 'warningSigns'; title: string;
  values: string[]; value: string; setValue: (v: string) => void;
  add: (field: 'riskyPeople' | 'riskyPlaces' | 'alternatives' | 'warningSigns', value: string, clear: () => void) => void;
}) {
  const { update } = useAoun();
  return (
    <div>
      <small className="muted">{title}</small>
      <div className="row wrap" style={{ margin: '6px 0' }}>
        {values.length === 0 && <small className="muted">لا شيء بعد.</small>}
        {values.map((v) => (
          <span key={v} className="chip">{v} <button aria-label={`حذف ${v}`} onClick={() => update((s) => { s.plan[field] = s.plan[field].filter((x) => x !== v); })}>✕</button></span>
        ))}
      </div>
      <div className="row">
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={`إضافة ${title}`} />
        <Btn variant="secondary" className="small" onClick={() => add(field, value, () => setValue(''))}>+</Btn>
      </div>
    </div>
  );
}

/* ============================ الإنجازات ============================ */
export function Achievements() {
  const { state } = useAoun();
  const lvl = levelOf(state.points);
  const next = LEVELS.find((l) => l.min > state.points);
  const today = todayKey();
  const month = new Date().getMonth();
  const monthLogs = state.sport.logs.filter((l) => new Date(l.date).getMonth() === month);
  const monthAssess = state.assessments.filter((a) => new Date(a.date).getMonth() === month);
  const monthRecords = Object.keys(state.program.records).filter((d) => new Date(d).getMonth() === month);
  const challenges = Object.values(state.challengesDone).flat().length;

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>الإنجازات والمكافآت</h1>
      <Card className="hero">
        <div className="row between">
          <div>
            <small className="muted">مستوى التعافي</small>
            <h2 style={{ fontSize: '1.5rem' }}>{lvl.name}</h2>
            <p className="small">{state.points} نقطة</p>
          </div>
          <Ring value={next ? (state.points - lvl.min) / (next.min - lvl.min) : 1} size={84} label={next ? `${next.min - state.points}` : 'أعلى'} sub={next ? 'نقطة للمستوى التالي' : 'مستوى مكتمل'} />
        </div>
        <p className="tiny" style={{ marginTop: 8, opacity: 0.8 }}>
          النقاط تُمنح للمجهود: التقييم، الرياضة، الورد، التحديات، وإنجاز المهام — لا لسلسلة الأيام فقط.
        </p>
      </Card>

      <Section title="الشارات">
        <div className="grid-3">
          {ACHIEVEMENTS.map((a) => {
            const on = Boolean(state.achievements[a.id]);
            return (
              <Card key={a.id} className="tight center" style={{ opacity: on ? 1 : 0.62 }}>
                <span className={`badge ${on ? 'on' : ''}`} style={{ margin: '0 auto 6px' }}>{a.icon}</span>
                <b style={{ fontSize: '0.78rem', display: 'block' }}>{a.name}</b>
                <small className="tiny muted">{on ? 'مُحقّق' : a.kind === 'days' ? `${a.days} يوم` : a.desc}</small>
              </Card>
            );
          })}
        </div>
      </Section>

      <Section title="التقرير الشهري">
        <Card className="stack">
          <div className="grid-2">
            <div className="stat"><b>{monthRecords.length}</b><small>مهمة يومية منجزة</small></div>
            <div className="stat"><b>{monthLogs.length}</b><small>جلسة رياضة</small></div>
            <div className="stat"><b>{monthAssess.length}</b><small>تقييم نفسي</small></div>
            <div className="stat"><b>{challenges}</b><small>تحدي منجز</small></div>
          </div>
          <p className="small">
            {monthRecords.length >= 15
              ? 'شهر قوي: أكثر من نصف الأيام أنجزت فيها مهمتك. هذا هو البناء الحقيقي.'
              : monthRecords.length > 0
                ? 'شهر فيه حركة حقيقية. زد يوماً واحداً فقط في الشهر القادم؛ الاستمرارية أهم من الشدة.'
                : 'ابدأ بمهمة واحدة اليوم. التسجيل بصدق أول خطوة.'}
          </p>
          <p className="tiny muted">التقرير محسوب من بياناتك المحلية فقط. لا مقارنة مع مستخدمين آخرين.</p>
          <Btn variant="secondary" className="small" onClick={() => {
            const data = JSON.stringify({ exportedAt: new Date().toISOString(), achievements: state.achievements, points: state.points, program: state.program }, null, 2);
            const blob = new Blob([data], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'aoun-achievements.json';
            a.click();
          }}>تصدير التقرير</Btn>
        </Card>
      </Section>

      <Section title="مهام اليوم">
        <Card>
          <div className="list">
            {DAILY_CHALLENGES.slice(0, 4).map((c) => (
              <div key={c.id} className="item">
                <span className={`check ${(state.challengesDone[today] ?? []).includes(c.id) ? 'on' : ''}`}>✓</span>
                <span className="grow"><b className="small">{c.label}</b><small>+{c.points} نقطة</small></span>
              </div>
            ))}
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>أكمل التحديات من الشاشة الرئيسية. لا نستخدم إشعارات مخيفة ولا تلاعباً نفسياً.</p>
        </Card>
      </Section>
    </div>
  );
}

export function todayProgramHint(day: number) {
  return programDay(day, []).task;
}
