import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavProvider, ToastProvider, useToast } from './ui';
import type { Route } from './ui';
import { AounProvider, useAoun } from './store';
import Onboarding from './screens/Onboarding';
import Home from './screens/Home';
import Program from './screens/Program';
import Coach from './screens/Coach';
import SosModal from './screens/SOS';
import Community from './screens/Community';
import { AccountScreen, AboutScreen, JournalScreen, More, PremiumScreen, PrivacyScreen, SettingsScreen } from './screens/More';
import { Achievements, AssessmentScreen, Counters, PlanScreen } from './screens/Progress';
import Spiritual from './screens/Spiritual';
import Sport from './screens/Sport';
import Blocking from './screens/Blocking';
import Admin from './screens/Admin';

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: 'home', label: 'الرئيسية', icon: '🏠' },
  { route: 'program', label: 'البرنامج', icon: '📅' },
  { route: 'coach', label: 'رفيق عون', icon: '🤖' },
  { route: 'community', label: 'المجتمع', icon: '🤝' },
  { route: 'more', label: 'المزيد', icon: '☰' },
];

function useReminders() {
  const { state } = useAoun();
  const fired = useRef<Record<string, string>>({});

  useEffect(() => {
    const tick = () => {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const r = state.settings.reminders;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const day = now.toDateString();
      const send = (key: string, when: string, enabled: boolean, body: string) => {
        if (!enabled || when !== hhmm) return;
        const k = key + day + hhmm;
        if (fired.current[k] || localStorage.getItem('aoun.fired.' + key) === day) return;
        fired.current[k] = '1';
        localStorage.setItem('aoun.fired.' + key, day);
        new Notification('عَوْن', { body, icon: '/logo.svg', tag: key });
      };
      send('task', r.taskTime, r.tasks, 'لحظة من أجلك: مهمة اليوم الصغيرة تنتظرك.');
      send('adhkar', r.taskTime, r.adhkar, 'وقت وردك اليومي. دقيقتان تكفيان للبدء.');
      send('sport', r.sportTime, r.sport, 'تحرّك عشر دقائق. جسدك يستفيد.');
      send('sleep', r.sleepTime, r.sleep, 'اقترب موعد النوم. أطفئ الشاشات تدريجياً.');
      send('encourage', '12:00', r.encouragement, 'تذكّر: كل يوم خطوة، والخطوات الصغيرة تُكمل الطريق.');
      send('danger', r.dangerTimes, r.danger, 'إن كانت هذه ساعة صعبة، افتح عَوْن. أدوات النجدة جاهزة.');
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, [state.settings.reminders]);
}

function Shell() {
  const { state, locked, unlock, update } = useAoun();
  const [stack, setStack] = useState<Route[]>(['home']);
  const [sosOpen, setSosOpen] = useState(false);
  const [pin, setPin] = useState('');
  const toast = useToast();
  const route = stack[stack.length - 1];
  useReminders();

  const go = useCallback((r: Route) => {
    setStack((prev) => {
      const isTab = TABS.some((t) => t.route === r);
      return isTab ? [r] : [...prev.filter((x, i) => i === 0 || x !== r), r];
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const navValue = useMemo(() => ({ route, go, back, canBack: stack.length > 1 }), [route, go, back, stack.length]);

  useEffect(() => {
    document.title = route === 'home' ? 'عَوْن | AOUN' : `عَوْن · ${TABS.find((t) => t.route === route)?.label ?? ''}`;
  }, [route]);

  if (!state.profile) {
    return <Onboarding />;
  }

  if (locked) {
    return (
      <div className="gate">
        <div className="card stack" style={{ width: '100%', maxWidth: 340, textAlign: 'center' }}>
          <img src="/logo.svg" alt="" style={{ width: 62, height: 62, borderRadius: 18, margin: '0 auto' }} />
          <h2>عَوْن مقفل</h2>
          <p className="small">أدخل رمز القفل للمتابعة.</p>
          <input
            type="password" inputMode="numeric" maxLength={4} value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (!unlock(pin)) { toast('رمز غير صحيح.'); setPin(''); }
              }
            }}
            style={{ textAlign: 'center', letterSpacing: 12, fontSize: '1.4rem' }}
            aria-label="رمز القفل"
          />
          <button className="btn" onClick={() => { if (!unlock(pin)) { toast('رمز غير صحيح.'); setPin(''); } }}>فتح</button>
          <p className="tiny">القفل يحمي شاشتك من نظرة عابرة. لا يمكن استرجاع الرمز من داخل التطبيق.</p>
        </div>
      </div>
    );
  }

  return (
    <NavProvider value={navValue}>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <img src="/logo.svg" alt="عَوْن" />
            <div>
              <strong>عَوْن</strong>
              <small>كل يوم خطوة نحو حياة أفضل</small>
            </div>
          </div>
          <div className="spacer" />
          {stack.length > 1 && <button className="icon-btn" onClick={back} aria-label="رجوع">→</button>}
          <button className="icon-btn" onClick={() => update((s) => { s.settings.theme = s.settings.theme === 'dark' ? 'light' : 'dark'; })} aria-label="تبديل الوضع الليلي">
            {state.settings.theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button className="icon-btn" onClick={() => setSosOpen(true)} aria-label="زر النجدة" style={{ background: 'linear-gradient(140deg,#c24136,#8f241c)', color: '#fff', borderColor: 'transparent' }}>🆘</button>
        </header>

        {route === 'home' && <Home openSos={() => setSosOpen(true)} />}
        {route === 'program' && <Program />}
        {route === 'coach' && <Coach openSos={() => setSosOpen(true)} />}
        {route === 'community' && <Community />}
        {route === 'more' && <More />}
        {route === 'counters' && <Counters openSos={() => setSosOpen(true)} />}
        {route === 'assessment' && <AssessmentScreen />}
        {route === 'plan' && <PlanScreen />}
        {route === 'achievements' && <Achievements />}
        {route === 'spiritual' && <Spiritual />}
        {route === 'sport' && <Sport />}
        {route === 'blocking' && <Blocking />}
        {route === 'settings' && <SettingsScreen />}
        {route === 'account' && <AccountScreen />}
        {route === 'privacy' && <PrivacyScreen />}
        {route === 'premium' && <PremiumScreen />}
        {route === 'about' && <AboutScreen />}
        {route === 'journal' && <JournalScreen />}
        {route === 'admin' && <Admin />}

        <button className="sos-fab" onClick={() => setSosOpen(true)} aria-label="زر النجدة">SOS</button>

        <nav className="nav" aria-label="التنقل الرئيسي">
          {TABS.map((t) => (
            <button key={t.route} aria-current={route === t.route} onClick={() => go(t.route)}>
              <span className="nav-ico" aria-hidden>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>

        <SosModal open={sosOpen} onClose={() => setSosOpen(false)} />
      </div>
    </NavProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AounProvider>
        <Shell />
      </AounProvider>
    </ToastProvider>
  );
}
