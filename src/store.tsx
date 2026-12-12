import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AppState, AounApi, TrackProgress } from './types';
import { ACHIEVEMENTS, todayKey, trackById } from './content';

const KEY = 'aoun.state.v1';
const TOKEN_KEY = 'aoun.token';

export const initialState = (): AppState => ({
  version: 1,
  profile: null,
  tracks: [],
  program: { start: new Date().toISOString(), records: {} },
  assessments: [],
  achievements: {},
  points: 0,
  challengesDone: {},
  spiritual: { adhkar: {}, quranPages: 0, quranLog: [], istighfar: 0, dailyChallengeDone: {} },
  sport: { logs: [], water: {}, sleep: {}, weight: [], steps: {}, programId: null, programStart: null },
  plan: { triggers: [], riskyPeople: [], riskyPlaces: [], alternatives: [], warningSigns: [], returnPlan: '' },
  community: { alias: 'رفيق مجهول', group: 'general', hearts: [], blocked: [], drafts: [] },
  blocking: {
    rules: [
      { id: 'p1', pattern: 'pornhub.com', label: 'مواقع إباحية', enabled: true, category: 'adult' },
      { id: 'p2', pattern: 'xvideos.com', label: 'مواقع إباحية', enabled: true, category: 'adult' },
      { id: 'p3', pattern: 'xnxx.com', label: 'مواقع إباحية', enabled: true, category: 'adult' },
    ],
    nightMode: false,
    focusWindows: [{ start: '21:00', end: '06:00', enabled: false }],
    attempts: [],
    strictness: 'strict',
  },
  ai: { messages: [] },
  sos: [],
  settings: {
    theme: 'light',
    dialect: 'fusha',
    pin: null,
    reminders: {
      tasks: true, adhkar: true, sport: true, sleep: true, encouragement: true, danger: false,
      taskTime: '08:00', sportTime: '18:00', sleepTime: '23:00', dangerTimes: '21:00',
    },
    notificationsAsked: false,
    premiumPreview: false,
  },
  contacts: [],
  journal: [],
});

function migrate(raw: unknown): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<AppState>;
  return {
    ...base,
    ...s,
    program: { ...base.program, ...(s.program ?? {}) },
    spiritual: { ...base.spiritual, ...(s.spiritual ?? {}) },
    sport: { ...base.sport, ...(s.sport ?? {}) },
    plan: { ...base.plan, ...(s.plan ?? {}) },
    community: { ...base.community, ...(s.community ?? {}) },
    blocking: { ...base.blocking, ...(s.blocking ?? {}) },
    settings: {
      ...base.settings,
      ...(s.settings ?? {}),
      reminders: { ...base.settings.reminders, ...(s.settings?.reminders ?? {}) },
    },
    ai: { messages: s.ai?.messages ?? [] },
    sos: s.sos ?? [],
    tracks: s.tracks ?? [],
    contacts: s.contacts ?? [],
    journal: s.journal ?? [],
    achievements: s.achievements ?? {},
    assessments: s.assessments ?? [],
    challengesDone: s.challengesDone ?? {},
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    return migrate(JSON.parse(raw));
  } catch {
    return initialState();
  }
}

export function saveState(s: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* مساحة ممتلئة: نحتفظ بالحالة في الذاكرة */
  }
}

/* ---------- أدوات الحساب ---------- */
export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function streak(track: TrackProgress, now = new Date()) {
  const start = new Date(track.startedAt).getTime();
  const diff = now.getTime() - start;
  return Math.max(0, Math.floor(diff / 86400000));
}
export function streakParts(track: TrackProgress, now = new Date()) {
  const start = new Date(track.startedAt).getTime();
  const diff = Math.max(0, now.getTime() - start);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { days, hours, minutes, seconds };
}
export function moneySaved(track: TrackProgress) {
  const t = trackById(track.id);
  const perDay = track.moneyPerDayOverride ?? t.moneyPerUnit * t.unitsPerDay;
  return Math.round(streak(track) * perDay);
}
export function unitsAvoided(track: TrackProgress) {
  const t = trackById(track.id);
  return Math.round(streak(track) * (track.unitsPerDayOverride ?? t.unitsPerDay));
}
export const longestStreak = (track: TrackProgress) => Math.max(track.bestDays, streak(track));

export function evaluateAchievements(s: AppState): { added: string[]; points: number } {
  const add: string[] = [];
  let pts = 0;
  const maxDays = s.tracks.reduce((m, t) => Math.max(m, streak(t)), 0);
  const award = (id: string) => {
    if (s.achievements[id]) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    add.push(id);
    pts += a.point;
  };
  for (const a of ACHIEVEMENTS) {
    if (a.kind === 'days' && a.days && maxDays >= a.days) award(a.id);
  }
  if (s.journal.length >= 5) award('effortLog');
  if (s.plan.triggers.length > 0 && s.plan.returnPlan.trim().length > 5) award('effortPlan');
  if (s.sport.logs.length >= 10) award('effortSport');
  if (s.sos.length >= 1) award('effortSos');
  if (s.assessments.length >= 7) award('effortAssessment');
  return { added: add, points: pts };
}

export function pinHash(pin: string) {
  let h = 5381;
  for (let i = 0; i < pin.length; i++) h = ((h << 5) + h + pin.charCodeAt(i)) | 0;
  return `p${(h >>> 0).toString(36)}`;
}

/* ---------- السياق ---------- */
type Ctx = AounApi & { theme: 'light' | 'dark' };
const AounContext = createContext<Ctx | null>(null);
const TOKEN = () => localStorage.getItem(TOKEN_KEY);

export function AounProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [session, setSessionState] = useState<{ alias: string; username: string } | null>(() => {
    try {
      const raw = localStorage.getItem('aoun.session');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [unlocked, setUnlocked] = useState(() => !loadState().settings.pin);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
  }, [state.settings.theme]);

  // منح الإنجازات تلقائياً
  useEffect(() => {
    const { added } = evaluateAchievements(state);
    if (added.length) {
      setState((prev) => {
        const ach = { ...prev.achievements };
        let pts = prev.points;
        for (const id of added) {
          if (ach[id]) continue;
          ach[id] = new Date().toISOString();
          pts += ACHIEVEMENTS.find((a) => a.id === id)?.point ?? 0;
        }
        return { ...prev, achievements: ach, points: pts };
      });
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => void) => {
    setState((prev) => {
      const next: AppState = structuredClone(prev);
      fn(next);
      return next;
    });
  }, []);

  const setSession = useCallback((s: { alias: string; username: string } | null) => {
    setSessionState(s);
    if (s) localStorage.setItem('aoun.session', JSON.stringify(s));
    else {
      localStorage.removeItem('aoun.session');
      localStorage.removeItem(TOKEN_KEY);
    }
  }, []);

  const sync = useCallback(async (mode: 'push' | 'pull') => {
    const token = TOKEN();
    if (!token) throw new Error('سجّل الدخول أولاً للمزامنة.');
    if (mode === 'push') {
      const r = await fetch('/api/sync', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ state: stateRef.current }),
      });
      if (!r.ok) throw new Error('فشلت المزامنة. حاول مرة أخرى.');
      return 'تم رفع نسخة آمنة إلى الخادم.';
    }
    const r = await fetch('/api/sync', { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error('تعذّر جلب النسخة من الخادم.');
    const data = await r.json();
    if (!data.state) return 'لا توجد نسخة محفوظة على الخادم بعد.';
    setState(migrate(data.state));
    return 'تم استرجاع بياناتك من الخادم.';
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      state,
      update,
      reset: () => {
        localStorage.removeItem(KEY);
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem('aoun.session');
        setState(initialState());
        setSessionState(null);
      },
      replace: (s) => setState(migrate(s)),
      session,
      setSession,
      sync,
      locked: Boolean(state.settings.pin) && !unlocked,
      unlock: (pin) => {
        const ok = pinHash(pin) === state.settings.pin;
        if (ok) setUnlocked(true);
        return ok;
      },
      lock: () => {
        if (state.settings.pin) setUnlocked(false);
      },
      theme: state.settings.theme,
    }),
    [state, update, session, setSession, sync, unlocked],
  );

  return <AounContext.Provider value={value}>{children}</AounContext.Provider>;
}

export function useAoun() {
  const ctx = useContext(AounContext);
  if (!ctx) throw new Error('useAoun outside provider');
  return ctx;
}

export const today = () => todayKey();
