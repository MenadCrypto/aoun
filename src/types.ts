/* أنواع البيانات المشتركة في تطبيق عَوْن */

export type DomainId = 'smoking' | 'drugs' | 'meds' | 'alcohol' | 'porn' | 'compulsive' | 'digital';

export interface Domain {
  id: DomainId;
  name: string;
  icon: string;
  desc: string;
  tone: string;
  medicalRisk: 'high' | 'medium' | 'low';
}

export interface TrackDef {
  id: string;
  domain: DomainId;
  name: string;
  unit: string;
  moneyPerUnit: number;
  unitsPerDay: number;
}

export type Relapse = {
  id: string;
  at: string;
  cause: string;
  trigger: string;
  feeling: number;
  note?: string;
  returnedAt?: string;
};

export interface TrackProgress {
  id: string;
  startedAt: string;
  bestDays: number;
  totalCleanDays: number;
  relapses: Relapse[];
  moneyPerDayOverride?: number;
  unitsPerDayOverride?: number;
  goalNote?: string;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  relation: string;
  kind: 'trusted' | 'clinician';
  notify: boolean;
}

export interface Profile {
  name: string;
  alias: boolean;
  createdAt: string;
  programStart: string;
  country: string;
  emergencyNumber: string;
  medicalAck: boolean;
  consent: boolean;
  ageGroup: 'under18' | '18-29' | '30-44' | '45-59' | '60plus';
  fitness: 'low' | 'medium' | 'high';
  contact: string; // للاستخدام المحلي فقط: بريد أو هاتف اختياري
}

export interface Assessment {
  date: string;
  mood: number; // 1..5
  craving: number; // 0..10
  stress: number; // 0..10
  sleep: number; // 1..5
  activity: number; // 0..5
  adherence: number; // 0..5
  triggers: string[];
  note?: string;
  hour: number;
}

export interface ProgramRecord {
  date: string;
  trackIds: string[];
}

export interface SpiritualState {
  adhkar: Record<string, string[]>; // مفتاح اليوم -> معرفات الأذكار المنجزة
  quranPages: number;
  quranLog: { date: string; pages: number }[];
  istighfar: number;
  dailyChallengeDone: Record<string, string>;
}

export interface SportLog {
  id: string;
  date: string;
  name: string;
  minutes: number;
  kind: 'walk' | 'run' | 'strength' | 'stretch' | 'breath' | 'other';
}

export interface SportState {
  logs: SportLog[];
  water: Record<string, number>; // أكواب
  sleep: Record<string, number>; // ساعات
  weight: { date: string; kg: number }[];
  steps: Record<string, number>;
  programId: 'beginner7' | 'build30' | 'fitness60' | 'habit90' | null;
  programStart: string | null;
}

export interface PlanState {
  triggers: { id: string; label: string; plan: string }[];
  riskyPeople: string[];
  riskyPlaces: string[];
  alternatives: string[];
  warningSigns: string[];
  returnPlan: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
  emergency?: boolean;
}

export interface SosSession {
  id: string;
  at: string;
  craving: number;
  used: string[];
  endedAt?: string;
  relief?: number;
}

export interface CommunityState {
  alias: string;
  group: string;
  hearts: string[];
  blocked: string[];
  drafts: { id: string; group: string; kind: 'support' | 'story' | 'encourage'; body: string; alias: string; createdAt: string; hearts: number }[];
}

export interface BlockRule {
  id: string;
  pattern: string;
  label: string;
  enabled: boolean;
  category: 'adult' | 'custom' | 'trigger';
}

export interface BlockState {
  rules: BlockRule[];
  nightMode: boolean;
  focusWindows: { start: string; end: string; enabled: boolean }[];
  attempts: { at: string; pattern: string; blocked: boolean }[];
  strictness: 'soft' | 'strict';
}

export interface Settings {
  theme: 'light' | 'dark';
  dialect: 'fusha' | 'maghrebi';
  pin: string | null;
  reminders: {
    tasks: boolean;
    adhkar: boolean;
    sport: boolean;
    sleep: boolean;
    encouragement: boolean;
    danger: boolean;
    taskTime: string;
    sportTime: string;
    sleepTime: string;
    dangerTimes: string;
  };
  notificationsAsked: boolean;
  premiumPreview: boolean;
}

export interface AppState {
  version: number;
  profile: Profile | null;
  tracks: TrackProgress[];
  program: { start: string; records: Record<string, ProgramRecord> };
  assessments: Assessment[];
  achievements: Record<string, string>;
  points: number;
  challengesDone: Record<string, string[]>;
  spiritual: SpiritualState;
  sport: SportState;
  plan: PlanState;
  community: CommunityState;
  blocking: BlockState;
  ai: { messages: ChatMessage[] };
  sos: SosSession[];
  settings: Settings;
  contacts: Contact[];
  journal: { id: string; at: string; text: string; kind: 'note' | 'victory' | 'slip'; }[];
}

export interface AounApi {
  state: AppState;
  update: (fn: (s: AppState) => void) => void;
  reset: () => void;
  replace: (s: AppState) => void;
  session: { alias: string; username: string } | null;
  setSession: (s: { alias: string; username: string } | null) => void;
  sync: (mode: 'push' | 'pull') => Promise<string>;
  locked: boolean;
  unlock: (pin: string) => boolean;
  lock: () => void;
}
