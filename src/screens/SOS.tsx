import { useEffect, useMemo, useRef, useState } from 'react';
import { useAoun } from '../store';
import { BREATH_STEPS, coachReply } from '../coach';
import { Btn, Card, Modal, useToast } from '../ui';
import { useNav } from '../ui';

type Step = 'home' | 'breathe' | 'distract' | 'timer' | 'message';

export default function SosModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [step, setStep] = useState<Step>('home');
  const [craving, setCraving] = useState(6);
  const [used, setUsed] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [timerLeft, setTimerLeft] = useState(600);
  const [timerOn, setTimerOn] = useState(false);

  const trusted = state.contacts.filter((c) => c.kind === 'trusted');
  const clinician = state.contacts.filter((c) => c.kind === 'clinician');
  const primary = trusted[0];
  const sosText = `أنا في لحظة صعبة وأحتاج دعمك. هل يمكنك الاتصال بي أو البقاء معي قليلاً؟ (رسالة من تطبيق عَوْن)`;

  useEffect(() => {
    if (!open) {
      setStep('home');
      setUsed([]);
      setSessionId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!timerOn) return;
    const id = window.setInterval(() => {
      setTimerLeft((v) => {
        if (v <= 1) {
          window.clearInterval(id);
          setTimerOn(false);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerOn]);

  const logUse = (action: string) => {
    setUsed((prev) => (prev.includes(action) ? prev : [...prev, action]));
    if (!sessionId) {
      const id = crypto.randomUUID();
      setSessionId(id);
      update((s) => {
        s.sos.push({ id, at: new Date().toISOString(), craving, used: [action] });
      });
    } else {
      update((s) => {
        const sess = s.sos.find((x) => x.id === sessionId);
        if (sess && !sess.used.includes(action)) sess.used.push(action);
      });
    }
  };

  const close = () => {
    if (sessionId) {
      update((s) => {
        const sess = s.sos.find((x) => x.id === sessionId);
        if (sess && !sess.endedAt) sess.endedAt = new Date().toISOString();
      });
    }
    onClose();
  };

  const call = (phone: string, label: string) => {
    if (!phone) return toast('لا يوجد رقم محفوظ.');
    logUse(`اتصال: ${label}`);
    window.location.href = `tel:${phone.replace(/\s/g, '')}`;
  };

  const emergency = () => {
    if (!state.profile?.emergencyNumber) return toast('أضف رقم الطوارئ المحلي من الإعدادات بعد التحقق منه.');
    logUse('طوارئ');
    window.location.href = `tel:${state.profile.emergencyNumber.replace(/\s/g, '')}`;
  };

  const openCoach = () => {
    logUse('رفيق عون');
    close();
    nav.go('coach');
  };

  return (
    <Modal open={open} onClose={close} title={step === 'home' ? 'أنت في أمان الآن' : 'أداة تهدئة'}>
      {step === 'home' && (
        <div className="stack">
          <div className="card hero-sos" style={{ padding: 16 }}>
            <p style={{ fontSize: '1.02rem', fontWeight: 700, lineHeight: 1.8 }}>
              أنت تمر بلحظة صعبة، لا تتخذ قراراً متسرعاً. اطلب المساعدة الآن.
            </p>
            <p className="small muted" style={{ marginTop: 6 }}>
              الرغبة موجة، وتمرّ. ابدأ بأداة واحدة، ثم تحدث مع شخص.
            </p>
          </div>

          <Card className="tight">
            <label className="field" style={{ marginBottom: 4 }}>
              <span>شدّة الرغبة الآن: {craving} من 10</span>
              <input type="range" min={0} max={10} value={craving} onChange={(e) => { setCraving(Number(e.target.value)); }} />
            </label>
            <p className="tiny muted">
              {craving >= 8 ? 'شدة عالية: الاتصال بشخص موثوق الآن أهم من أي تمرين.' : craving >= 5 ? 'شدة متوسطة: جرّب التنفس ثم اتصل بشخص.' : 'جيد أنك لاحظت الرغبة مبكراً. استثمر هذه الدقائق.'}
            </p>
          </Card>

          <div className="grid-2">
            <Btn variant="secondary" onClick={() => { logUse('اتصال بشخص موثوق'); call(primary?.phone ?? '', primary?.name ?? ''); }}>
              📞 {primary ? primary.name : 'شخص موثوق'}
            </Btn>
            <Btn variant="secondary" onClick={() => { logUse('اتصال بالمختص'); call(clinician[0]?.phone ?? '', clinician[0]?.name ?? ''); }}>
              🩺 {clinician[0] ? clinician[0].name : 'المختص'}
            </Btn>
            <Btn variant="secondary" onClick={emergency}>🚑 الطوارئ</Btn>
            <Btn variant="secondary" onClick={openCoach}>🤖 رفيق عَوْن</Btn>
          </div>

          <Btn variant="gold" onClick={() => { logUse('تنفس'); setStep('breathe'); }}>🫁 تمرين تنفّس (دقيقتان)</Btn>
          <Btn variant="secondary" onClick={() => { logUse('إبعاد المحفز'); setStep('distract'); }}>🚶 إبعاد نفسي عن المحفز</Btn>
          <Btn variant="secondary" onClick={() => { logUse('مؤقت تهدئة'); setStep('timer'); setTimerLeft(600); setTimerOn(true); }}>⏱️ مؤقت تهدئة 10 دقائق</Btn>
          <Btn variant="secondary" onClick={() => { logUse('رسالة استغاثة'); setStep('message'); }}>💬 إرسال رسالة لشخص موثوق</Btn>

          <div className="danger-note">
            <b>تنبيه مهم:</b> هذه الأدوات للتهدئة لا تعالج أعراض الانسحاب الخطيرة. إذا ظهرت رجفة شديدة، تشنج، هلوسة، ألم صدر، أو ضيق نفس شديد، اتصل بالطوارئ فوراً ولا تبقَ وحدك.
          </div>
          <p className="tiny muted">أُضيفت هذه الجلسة إلى سجل النجدة: {used.length} خطوة استخدمتها.</p>
        </div>
      )}

      {step === 'breathe' && <Breathing onDone={() => setStep('home')} />}

      {step === 'distract' && (
        <div className="stack">
          <p className="small"><b>خطة الإبعاد في 5 خطوات:</b></p>
          <ol className="small" style={{ paddingInlineStart: 20, lineHeight: 2 }}>
            <li>قف الآن وغيّر مكانك (غرفة أخرى، الشارع، الدرج).</li>
            <li>ضع هاتفك بعيداً عن متناول يدك لمدة 10 دقائق.</li>
            <li>اشرب كوب ماء بارد ببطء، واغسل وجهك.</li>
            <li>افتح نافذة أو اخرج وتنفّس هواءً جديداً دقيقتين.</li>
            <li>اتصل بشخص موثوق أو اكتب في دفترك ما تشعر به.</li>
          </ol>
          <div className="item"><span className="grow"><b>اسأل نفسك</b><small>ماذا سأفعل في الساعة القادمة بدل السلوك القديم؟</small></span></div>
          <Btn onClick={() => { setStep('timer'); setTimerLeft(600); setTimerOn(true); }}>ابدأ مؤقت 10 دقائق</Btn>
          <Btn variant="secondary" onClick={() => setStep('home')}>رجوع</Btn>
        </div>
      )}

      {step === 'timer' && (
        <div className="stack center">
          <p className="small muted">ابقَ هنا 10 دقائق. عند الانتهاء، الرغبة ستكون أخف في الغالب.</p>
          <div style={{ fontSize: '3.2rem', fontWeight: 800, letterSpacing: 2 }}>
            {String(Math.floor(timerLeft / 60)).padStart(2, '0')}:{String(timerLeft % 60).padStart(2, '0')}
          </div>
          <div className="progress"><span style={{ width: `${((600 - timerLeft) / 600) * 100}%` }} /></div>
          <Btn variant="secondary" onClick={() => setTimerOn((v) => !v)}>{timerOn ? 'إيقاف مؤقت' : 'متابعة'}</Btn>
          <p className="small">أثناء الانتظار: تنفّس، امشِ في الغرفة، اشرب ماء، ولا تفتح التطبيقات المحفزة.</p>
          <Btn onClick={() => setStep('home')}>انتهيت</Btn>
        </div>
      )}

      {step === 'message' && (
        <div className="stack">
          <p className="small">أرسل رسالة قصيرة دون كشف تفاصيل إدمانك. اختر الوسيلة:</p>
          <div className="item"><span className="grow"><small>{sosText}</small></span></div>
          <div className="grid-2">
            <a className="btn secondary" href={`https://wa.me/${(primary?.phone ?? '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(sosText)}`} target="_blank" rel="noreferrer" onClick={() => logUse('واتساب')}>واتساب</a>
            <a className="btn secondary" href={`sms:${(primary?.phone ?? '').replace(/\s/g, '')}?body=${encodeURIComponent(sosText)}`} onClick={() => logUse('رسالة نصية')}>رسالة نصية</a>
          </div>
          <Btn variant="secondary" onClick={() => { navigator.clipboard?.writeText(sosText); toast('نُسخت الرسالة.'); }}>نسخ النص</Btn>
          <Btn variant="secondary" onClick={() => setStep('home')}>رجوع</Btn>
          <p className="tiny muted">لا يُرسل التطبيق أي رسالة تلقائياً. أنت من يرسلها بعد موافقتك.</p>
        </div>
      )}
    </Modal>
  );
}

export function Breathing({ onDone, seconds = 120 }: { onDone?: () => void; seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [running, setRunning] = useState(true);
  const tick = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      tick.current += 1;
      setLeft((v) => Math.max(0, v - 1));
      const total = BREATH_STEPS.reduce((s, x) => s + x.seconds, 0);
      const pos = tick.current % total;
      let acc = 0;
      for (let i = 0; i < BREATH_STEPS.length; i++) {
        acc += BREATH_STEPS[i].seconds;
        if (pos < acc) { setStep(i); break; }
      }
      if (tick.current % total === 0) setCycle((c) => c + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (left === 0) setRunning(false);
  }, [left]);

  const label = BREATH_STEPS[step];
  const inhaling = label.label === 'شهيق';
  const exhaling = label.label === 'زفير';

  return (
    <div className="stack center">
      <p className="small muted">شهيق 4 · حبس 4 · زفير 6 — اتبع الدائرة</p>
      <div className={`breathe-circle ${inhaling ? 'inhale' : exhaling ? 'exhale' : ''}`}>
        <div>
          <div style={{ fontSize: '1.5rem' }}>{label.label}</div>
          <div style={{ fontSize: '0.8rem', opacity: 0.8 }}>{label.seconds} ثوانٍ</div>
        </div>
      </div>
      <p className="muted small">الدورة {cycle + 1} · المتبقي {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
      <p className="small">إذا شعرت بدوار، عد إلى تنفسك الطبيعي وتوقف.</p>
      <Btn variant="secondary" onClick={() => setRunning((v) => !v)}>{running ? 'إيقاف مؤقت' : 'متابعة'}</Btn>
      <Btn onClick={() => { setRunning(false); onDone?.(); }}>إنهاء</Btn>
    </div>
  );
}

/** رد سريع من رفيق عون من داخل شاشة النجدة */
export function SosCoachLine({ craving }: { craving: number }) {
  const { state } = useAoun();
  const reply = useMemo(
    () => coachReply('عندي رغبة قوية الآن', { profile: state.profile, tracks: state.tracks, dialect: state.settings.dialect, craving }),
    [craving, state.profile, state.tracks, state.settings.dialect],
  );
  return <p className="small">{reply.text}</p>;
}
