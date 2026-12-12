import { useEffect, useRef, useState } from 'react';
import { HOPE_MESSAGES } from '../content';
import { coachReply, remoteReply } from '../coach';
import { useAoun } from '../store';
import { Btn, Card, useNav, useNow, useToast } from '../ui';

type Msg = { id: string; role: 'user' | 'assistant'; text: string; at: string; emergency?: boolean };

const QUICK = [
  'عندي رغبة قوية الآن',
  'انتكست وأشعر أنني فشلت',
  'لا أستطيع النوم',
  'أشعر بالوحدة',
  'أريد خطة لليوم',
  'أشعر بالذنب',
];

export default function Coach({ openSos }: { openSos: () => void }) {
  const { state, update } = useAoun();
  const nav = useNav();
  const toast = useToast();
  const now = useNow(30000);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [showBreath, setShowBreath] = useState(false);
  const [breathLeft, setBreathLeft] = useState(120);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<any>(null);
  const messages: Msg[] = state.ai.messages;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, busy]);

  useEffect(() => {
    if (!showBreath) return;
    setBreathLeft(120);
    const id = window.setInterval(() => setBreathLeft((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [showBreath]);

  const push = (m: Msg) => update((s) => { s.ai.messages.push(m); });

  const send = async (text?: string) => {
    const body = (text ?? input).trim();
    if (!body || busy) return;
    setInput('');
    push({ id: crypto.randomUUID(), role: 'user', text: body, at: new Date().toISOString() });
    setBusy(true);
    const local = coachReply(body, {
      profile: state.profile,
      tracks: state.tracks,
      dialect: state.settings.dialect,
      craving: state.assessments[0]?.craving,
    });
    const history = [...messages, { role: 'user' as const, text: body }]
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.text }));
    const remote = await remoteReply(history);
    const reply: Msg = {
      id: crypto.randomUUID(),
      role: 'assistant',
      text: remote ?? local.text,
      at: new Date().toISOString(),
      emergency: local.emergency,
    };
    push(reply);
    setBusy(false);
    if (local.emergency) toast('هذه حالة تحتاج مساعدة بشرية. استخدم زر النجدة.');
    if (state.settings.dialect === 'fusha' && 'speechSynthesis' in window && body.length < 400) {
      // لا نقرأ تلقائياً إلا إذا فعّل المستخدم الصوت
    }
  };

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return toast('جهازك لا يدعم قراءة النص.');
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar';
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return toast('المتصفح لا يدعم تحويل الكلام إلى نص. جرّب Chrome.');
    const rec = new SR();
    rec.lang = 'ar';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e: any) => {
      const text = e.results[0][0].transcript;
      setInput(text);
      void send(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); toast('تعذّر التعرف على الصوت. تحقق من إذن الميكروفون.'); };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopVoice = () => {
    recRef.current?.stop();
    setListening(false);
  };

  const emergency = messages.some((m) => m.emergency);

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', minHeight: 'calc(100vh - 200px)', paddingBottom: 118 }}>
      <div className="row between">
        <div>
          <h1 style={{ fontSize: '1.4rem' }}>رفيق عَوْن</h1>
          <p className="muted small">دعم عربي · دون حكم · على مدار الساعة</p>
        </div>
        <button className="icon-btn" onClick={openSos} aria-label="زر النجدة">🆘</button>
      </div>

      <div className="row wrap" style={{ margin: '10px 0' }}>
        <div className="tabs" style={{ flex: 1, padding: 0 }}>
          <button className={state.settings.dialect === 'fusha' ? 'on' : ''} onClick={() => update((s) => { s.settings.dialect = 'fusha'; })}>العربية الفصحى</button>
          <button className={state.settings.dialect === 'maghrebi' ? 'on' : ''} onClick={() => update((s) => { s.settings.dialect = 'maghrebi'; })}>الدارجة المغاربية</button>
        </div>
        {messages.length > 0 && (
          <button className="btn ghost small" onClick={() => update((s) => { s.ai.messages = []; })}>مسح</button>
        )}
      </div>

      {emergency && (
        <div className="danger-note" style={{ marginBottom: 8 }}>
          في المحادثة إشارة إلى حالة قد تكون طارئة. لا تبقَ وحدك: اتصل بالطوارئ أو بشخص موثوق الآن.
          <div className="row" style={{ marginTop: 8 }}>
            <Btn variant="danger" className="small" onClick={openSos}>فتح زر النجدة</Btn>
          </div>
        </div>
      )}

              <div ref={scrollRef} className="chat" style={{ flex: 1, overflowY: 'auto', maxHeight: '46vh', paddingInline: 2 }}>
        {messages.length === 0 && (
          <Card className="stack">
            <p style={{ fontWeight: 700 }}>أهلاً {state.profile?.name ?? ''}، أنا رفيق عَوْن.</p>
            <p className="small">
              أستمع إليك دون حكم، وأساعدك بخطوات عملية. لا أقدّم تشخيصاً ولا أوصف أدوية، وأحوّلك إلى مساعدة بشرية عند الحاجة.
            </p>
            <p className="small muted">يمكنك الكتابة أو التحدث بالصوت. كل ما يُكتب يبقى في جهازك.</p>
            <div className="row wrap">
              {QUICK.slice(0, 4).map((q) => (
                <button key={q} className="chip" onClick={() => void send(q)}>{q}</button>
              ))}
            </div>
          </Card>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.role} ${m.emergency ? 'emergency' : ''}`}>
            {m.text}
            {m.role === 'assistant' && (
              <div className="row" style={{ gap: 10, marginTop: 6 }}>
                <button className="btn ghost small" style={{ color: 'var(--green-2)', minHeight: 24 }} onClick={() => speak(m.text)}>🔊 استماع</button>
                {m.emergency && <button className="btn ghost small" style={{ color: 'var(--danger)', minHeight: 24 }} onClick={openSos}>النجدة</button>}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="msg assistant muted">يكتب…</div>}
      </div>

      {messages.length > 0 && (
        <div className="row wrap" style={{ margin: '8px 0' }}>
          {QUICK.slice(4).map((q) => (
            <button key={q} className="chip" onClick={() => void send(q)}>{q}</button>
          ))}
        </div>
      )}

      <div className="chat-input">
        <button className={`mic ${listening ? 'on' : ''}`} onClick={listening ? stopVoice : startVoice} aria-label="إدخال صوتي">{listening ? '⏹' : '🎙️'}</button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void send(); }}
          placeholder="اكتب ما تشعر به الآن…"
          aria-label="رسالتك"
        />
        <button className="btn" style={{ width: 54, padding: 0 }} onClick={() => void send()} disabled={!input.trim() || busy} aria-label="إرسال">➤</button>
      </div>

      <div className="grid-2" style={{ marginTop: 8 }}>
        <Btn variant="secondary" className="small" onClick={() => setShowBreath(true)}>🫁 تمرين تنفّس</Btn>
        <Btn variant="secondary" className="small" onClick={() => nav.go('plan')}>🧭 خطة شخصية</Btn>
      </div>

      <p className="tiny muted" style={{ marginTop: 10 }}>
        رفيق عَوْن مساعد دعم وليس طبيباً. عند وجود أعراض انسحاب خطيرة أو أفكار إيذاء النفس، اتصل بالطوارئ أو بمختص فوراً.
      </p>

      {showBreath && (
        <Card style={{ marginTop: 10, background: 'var(--green-3)' }}>
          <div className="row between"><b className="small">تمرين التنفس</b><small>{Math.floor(breathLeft / 60)}:{String(breathLeft % 60).padStart(2, '0')}</small></div>
          <p className="small">شهيق 4 · حبس 4 · زفير 6. كرّر مع الدائرة في شاشة النجدة.</p>
          <p className="verse" style={{ margin: '6px 0' }}>{HOPE_MESSAGES[new Date().getMinutes() % HOPE_MESSAGES.length]}</p>
          <Btn variant="secondary" className="small" onClick={() => setShowBreath(false)}>إغلاق</Btn>
        </Card>
      )}
    </div>
  );
}
