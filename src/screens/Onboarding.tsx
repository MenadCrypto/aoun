import { useMemo, useState } from 'react';
import { DOMAINS, HIGH_RISK_DOMAINS, TRACKS, domainOf, trackById, tracksOfDomain } from '../content';
import { useAoun } from '../store';
import type { Contact, DomainId, TrackDef } from '../types';
import { Btn, Card, Field, localDateTimeInput, useToast } from '../ui';

export default function Onboarding() {
  const { update } = useAoun();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState('');
  const [alias, setAlias] = useState(true);
  const [ageGroup, setAgeGroup] = useState<'under18' | '18-29' | '30-44' | '45-59' | '60plus'>('30-44');
  const [fitness, setFitness] = useState<'low' | 'medium' | 'high'>('low');
  const [domains, setDomains] = useState<DomainId[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [startAt, setStartAt] = useState(() => localDateTimeInput());
  const [goalNote, setGoalNote] = useState('');
  const [medicalAck, setMedicalAck] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([
    { id: crypto.randomUUID(), name: '', phone: '', relation: 'صديق', kind: 'trusted', notify: true },
  ]);
  const [emergencyNumber, setEmergencyNumber] = useState('');
  const [country, setCountry] = useState('');

  const tracks: TrackDef[] = useMemo(() => selected.map(trackById), [selected]);
  const highRisk = domains.some((d) => HIGH_RISK_DOMAINS.includes(d));

  const toggleDomain = (id: DomainId) => {
    setDomains((prev) => {
      const on = prev.includes(id);
      if (on) {
        setSelected((s) => s.filter((t) => domainOf(t).id !== id));
        return prev.filter((d) => d !== id);
      }
      // نختار افتراضياً أول تفصيل في المجال، ويمكن للمستخدم إضافة غيره
      setSelected((s) => (s.some((t) => domainOf(t).id === id) ? s : [...s, tracksOfDomain(id)[0].id]));
      return [...prev, id];
    });
  };
  const toggleTrack = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const next = () => {
    if (step === 0 && !consent) return toast('يجب الموافقة على سياسة الخصوصية للمتابعة.');
    if (step === 2 && selected.length === 0) return toast('اختر مجالاً واحداً على الأقل.');
    if (step === 2 && highRisk && !medicalAck) return toast('أكّد قراءة التنبيه الطبي للمتابعة.');
    if (step === 4 && contacts.every((c) => !c.name.trim() || !c.phone.trim())) return toast('أضف شخصاً موثوقاً واحداً على الأقل.');
    setStep((s) => Math.min(6, s + 1));
  };

  const finish = () => {
    if (!contacts.some((c) => c.name.trim() && c.phone.trim())) return toast('أضف شخصاً موثوقاً واحداً على الأقل.');
    const startISO = new Date(startAt || Date.now()).toISOString();
    update((s) => {
      s.profile = {
        name: name.trim() || 'رفيقي',
        alias,
        createdAt: new Date().toISOString(),
        programStart: startISO,
        country: country.trim(),
        emergencyNumber: emergencyNumber.trim(),
        medicalAck,
        consent,
        ageGroup,
        fitness,
        contact: '',
      };
      s.tracks = tracks.map((t) => ({
        id: t.id,
        startedAt: startISO,
        bestDays: 0,
        totalCleanDays: 0,
        relapses: [],
        goalNote: goalNote.trim() || undefined,
      }));
      s.program = { start: startISO, records: {} };
      s.contacts = contacts.filter((c) => c.name.trim() && c.phone.trim());
      s.community.alias = alias ? 'رفيق مجهول' : name.trim() || 'رفيق عون';
    });
    toast('مرحباً بك في عَوْن. البداية الآن.');
  };

  return (
    <div className="onboarding">
      <img className="logo" src="/logo.svg" alt="شعار عَوْن" />
      <div className="center">
        <h1 style={{ fontSize: '1.55rem' }}>عَوْن</h1>
        <p className="muted small">كل يوم خطوة نحو حياة أفضل</p>
      </div>
      <div className="steps" aria-hidden>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}
      </div>

      {step === 0 && (
        <Card className="stack">
          <h2>قبل أن نبدأ</h2>
          <p className="small">عَوْن رفيق يومي للتعافي، وليس بديلاً عن الطبيب أو المختص. لا يقدّم تشخيصاً ولا وصفات دوائية.</p>
          <div className="danger-note">
            <b>تنبيه السلامة:</b> إذا كنت تشرب الكحول يومياً أو تستخدم مهدئات أو مسكنات أفيونية لفترة طويلة، فقد يكون الانسحاب خطيراً. لا تتوقف فجأة قبل استشارة طبية.
          </div>
          <p className="small muted">
            بياناتك تُخزّن على جهازك أولاً. المزامنة اختيارية وتُشفّر على الخادم. لا نبيع بياناتك ولا نشاركها.
          </p>
          <details className="faq">
            <summary>ملخّص سياسة الخصوصية</summary>
            <p>نجمع فقط ما تكتبه في التطبيق لتخصيص برنامجك. يمكنك تصدير بياناتك أو حذف حسابك في أي وقت من الإعدادات. لا إعلانات ولا بيع بيانات.</p>
          </details>
          <label className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 22, height: 22, marginTop: 4 }} />
            <span className="small">أوافق على سياسة الخصوصية والشروط، وأفهم أن التطبيق أداة دعم وليس خدمة طبية طارئة.</span>
          </label>
          <Btn onClick={next} disabled={!consent}>متابعة</Btn>
        </Card>
      )}

      {step === 1 && (
        <Card className="stack">
          <h2>من أنت؟</h2>
          <Field label="الاسم أو الكنية" hint="يمكنك استخدام اسم مستعار. لن يظهر اسمك في المجتمع إن اخترت الخصوصية.">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أمين" maxLength={40} />
          </Field>
          <label className="row small">
            <input type="checkbox" checked={alias} onChange={(e) => setAlias(e.target.checked)} style={{ width: 20, height: 20 }} />
            استخدام اسم مستعار في المجتمع
          </label>
          <Field label="الفئة العمرية">
            <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as typeof ageGroup)}>
              <option value="under18">أقل من 18</option>
              <option value="18-29">18 – 29</option>
              <option value="30-44">30 – 44</option>
              <option value="45-59">45 – 59</option>
              <option value="60plus">60 وأكثر</option>
            </select>
          </Field>
          <Field label="مستوى نشاطك البدني الحالي" hint="سنستخدمه لتخصيص التمارين. لا تبدأ ببرنامج قاسٍ مباشرة.">
            <select value={fitness} onChange={(e) => setFitness(e.target.value as typeof fitness)}>
              <option value="low">قليل الحركة</option>
              <option value="medium">متوسط</option>
              <option value="high">نشيط</option>
            </select>
          </Field>
          <Btn onClick={next}>متابعة</Btn>
        </Card>
      )}

      {step === 2 && (
        <Card className="stack">
          <h2>مجالات التعافي</h2>
          <p className="small muted">اختر مجالاً واحداً أو أكثر. لكل مجال عداد وبرنامج خاص، وتجتمع كلها في لوحة واحدة.</p>
          <div className="list">
            {DOMAINS.map((d) => (
              <button key={d.id} type="button" className={`domain-card ${domains.includes(d.id) ? 'on' : ''}`} onClick={() => toggleDomain(d.id)} aria-pressed={domains.includes(d.id)}>
                <span className="ico">{d.icon}</span>
                <span style={{ flex: 1 }}>
                  <b>{d.name}</b>
                  <small>{d.desc}</small>
                </span>
                {domains.includes(d.id) && <span className="gold">✓</span>}
              </button>
            ))}
          </div>
          {domains.length > 0 && (
            <>
              <hr className="sep" />
              <h3 className="small">حدِّد التفاصيل بدقة (اختياري)</h3>
              <div className="col">
                {domains.map((d) => (
                  <div key={d} className="col">
                    <small className="muted">{DOMAINS.find((x) => x.id === d)?.name}</small>
                    <div className="row wrap">
                      {tracksOfDomain(d).map((t) => (
                        <button key={t.id} type="button" className={`chip ${selected.includes(t.id) ? 'on' : ''}`} onClick={() => toggleTrack(t.id)}>{t.name}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {highRisk && (
            <label className="danger-note row" style={{ alignItems: 'flex-start' }}>
              <input type="checkbox" checked={medicalAck} onChange={(e) => setMedicalAck(e.target.checked)} style={{ width: 20, height: 20, marginTop: 4 }} />
              <span>أفهم أنني بحاجة إلى تقييم طبي قبل التوقف إذا كان الاستخدام يومياً أو طويلاً، وأن الانسحاب المفاجئ من الكحول أو المهدئات أو الأفيونيات قد يكون خطيراً.</span>
            </label>
          )}
          <Btn onClick={next}>متابعة</Btn>
        </Card>
      )}

      {step === 3 && (
        <Card className="stack">
          <h2>بداية العدّاد</h2>
          <Field label="تاريخ ووقت بدء التعافي" hint="يمكنك اختيار تاريخ سابق إن بدأت قبل اليوم. العداد يحسب منه.">
            <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </Field>
          <Field label="هدفك في جملة واحدة" hint="مثال: أريد أن أستعيد نومي ومالي وثقة عائلتي.">
            <textarea value={goalNote} onChange={(e) => setGoalNote(e.target.value)} maxLength={200} placeholder="لماذا تبدأ اليوم؟" />
          </Field>
          <div className="grid-2">
            <Field label="البلد (اختياري)"><input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="الجزائر" /></Field>
            <Field label="رقم الطوارئ المحلي" hint="تحقق منه بنفسك."><input inputMode="tel" value={emergencyNumber} onChange={(e) => setEmergencyNumber(e.target.value)} placeholder="مثال: 14" /></Field>
          </div>
          <Btn onClick={next}>متابعة</Btn>
        </Card>
      )}

      {step === 4 && (
        <Card className="stack">
          <h2>شبكة الأمان</h2>
          <p className="small muted">زر النجدة يحتاج شخصاً يمكنك الاتصال به. يمكنك إضافة معالج أو مختص أيضاً.</p>
          {contacts.map((c, i) => (
            <div key={c.id} className="card tight stack" style={{ background: 'var(--card-2)' }}>
              <div className="row between"><b className="small">جهة اتصال {i + 1}</b>
                {contacts.length > 1 && <button className="btn ghost small" onClick={() => setContacts((prev) => prev.filter((x) => x.id !== c.id))}>حذف</button>}
              </div>
              <div className="grid-2">
                <input placeholder="الاسم" value={c.name} onChange={(e) => setContacts((prev) => prev.map((x) => x.id === c.id ? { ...x, name: e.target.value } : x))} />
                <input placeholder="الهاتف" inputMode="tel" value={c.phone} onChange={(e) => setContacts((prev) => prev.map((x) => x.id === c.id ? { ...x, phone: e.target.value } : x))} />
              </div>
              <div className="grid-2">
                <select value={c.kind} onChange={(e) => setContacts((prev) => prev.map((x) => x.id === c.id ? { ...x, kind: e.target.value as Contact['kind'] } : x))}>
                  <option value="trusted">شخص موثوق</option>
                  <option value="clinician">مختص / معالج</option>
                </select>
                <input placeholder="صفة (صديق، أخ، طبيب)" value={c.relation} onChange={(e) => setContacts((prev) => prev.map((x) => x.id === c.id ? { ...x, relation: e.target.value } : x))} />
              </div>
            </div>
          ))}
          <Btn variant="secondary" onClick={() => setContacts((prev) => [...prev, { id: crypto.randomUUID(), name: '', phone: '', relation: '', kind: 'trusted', notify: true }])}>+ إضافة جهة اتصال</Btn>
          <Btn onClick={next}>متابعة</Btn>
        </Card>
      )}

      {step === 5 && (
        <Card className="stack">
          <h2>ملخّص البداية</h2>
          <div className="item"><span className="grow"><b>{name || 'رفيقي'}</b><small>{alias ? 'اسم مستعار في المجتمع' : 'الاسم الحقيقي في المجتمع'}</small></span></div>
          <div className="item"><span className="grow"><b>{tracks.map((t) => t.name).join('، ')}</b><small>{tracks.length} عدّاد تعافٍ</small></span></div>
          <div className="item"><span className="grow"><b>البداية:</b> {new Date(startAt).toLocaleString('ar')}</span></div>
          <div className="item"><span className="grow"><b>جهات الاتصال:</b> {contacts.filter((c) => c.name.trim()).map((c) => c.name).join('، ') || '—'}</span></div>
          {highRisk && (
            <div className="danger-note">خطتك تتضمن مجالاً قد يسبب انسحاباً خطيراً. ابدأ بتقييم طبي، ولا توقف المادة أو الدواء فجأة. أدوات التهدئة في التطبيق لا تُغني عن الطوارئ الطبية.</div>
          )}
          <p className="tiny muted">بالضغط على «ابدأ» تُنشأ بياناتك محلياً على جهازك. المزامنة السحابية اختيارية من الإعدادات.</p>
          <Btn variant="gold" onClick={finish}>ابدأ رحلتي</Btn>
        </Card>
      )}

      {step > 0 && (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <Btn variant="ghost" onClick={() => setStep((s) => s - 1)}>رجوع</Btn>
          <small className="muted">خطوة {step + 1} من 6</small>
        </div>
      )}

      {selected.length > 0 && step === 2 && (
        <p className="tiny muted center">تم اختيار: {TRACKS.filter((t) => selected.includes(t.id)).map((t) => t.name).join('، ')}</p>
      )}
    </div>
  );
}
