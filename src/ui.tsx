import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/* ---------- التنقل ---------- */
export type Route =
  | 'home' | 'program' | 'coach' | 'community' | 'more'
  | 'counters' | 'spiritual' | 'sport' | 'blocking' | 'plan' | 'assessment'
  | 'achievements' | 'settings' | 'account' | 'privacy' | 'premium' | 'admin' | 'about' | 'journal';

type NavCtx = { route: Route; go: (r: Route) => void; back: () => void; canBack: boolean };
const NavContext = createContext<NavCtx>({ route: 'home', go: () => {}, back: () => {}, canBack: false });
export const NavProvider = NavContext.Provider;
export const useNav = () => useContext(NavContext);

/* ---------- التنبيه ---------- */
const ToastContext = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(''), 2800);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {msg ? <div className="toast" role="status">{msg}</div> : null}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

/* ---------- مكوّنات ---------- */
export function Card({ children, className = '', style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return <div className={`card ${className}`} style={style}>{children}</div>;
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="section-title">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Btn({
  children, onClick, variant, disabled, className = '', type = 'button', ariaLabel, style,
}: {
  children: React.ReactNode; onClick?: () => void; variant?: 'secondary' | 'gold' | 'danger' | 'ghost'; disabled?: boolean;
  className?: string; type?: 'button' | 'submit'; ariaLabel?: string; style?: React.CSSProperties;
}) {
  return (
    <button type={type} aria-label={ariaLabel} className={`btn ${variant ?? ''} ${className}`} onClick={onClick} disabled={disabled} style={style}>
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Modal({ open, onClose, title, children, actions }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; actions?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="إغلاق">✕</button>
        </div>
        {children}
        {actions ? <div style={{ marginTop: 14 }}>{actions}</div> : null}
      </div>
    </div>
  );
}

export function Ring({ value, size = 96, stroke = 9, label, sub }: { value: number; size?: number; stroke?: number; label?: string; sub?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, value));
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#goldgrad)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
        <defs>
          <linearGradient id="goldgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2e7d5b" />
            <stop offset="1" stopColor="#c9a227" />
          </linearGradient>
        </defs>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: size > 80 ? '1.35rem' : '1rem' }}>{label ?? Math.round(value * 100) + '%'}</div>
          {sub ? <div className="tiny muted">{sub}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function Bars({ data, labels, height = 110, suffix = '' }: { data: number[]; labels: string[]; height?: number; suffix?: string }) {
  const max = Math.max(1, ...data);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height, paddingTop: 8 }} dir="ltr">
        {data.map((v, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }} title={`${labels[i]}: ${v}${suffix}`}>
            <div style={{ fontSize: '0.6rem', color: 'var(--muted)' }}>{v || ''}</div>
            <div style={{
              width: '100%', borderRadius: 7,
              height: `${Math.max(3, (v / max) * (height - 28))}px`,
              background: v ? 'linear-gradient(180deg, var(--green-2), color-mix(in srgb, var(--green-2) 45%, var(--gold)))' : 'var(--line)',
              transition: 'height 0.4s ease',
            }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }} dir="ltr">
        {labels.map((l, i) => (
          <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '0.62rem', color: 'var(--muted)' }}>{l}</div>
        ))}
      </div>
    </div>
  );
}

export function Line({ points, height = 120, labels }: { points: number[]; height?: number; labels?: string[] }) {
  if (points.length < 2) {
    return <div className="muted small center" style={{ padding: 20 }}>تحتاج إلى تقييمين على الأقل لعرض المنحنى.</div>;
  }
  const w = 320, h = height, pad = 10;
  const max = Math.max(...points, 10), min = Math.min(...points, 0);
  const span = max - min || 1;
  const coords = points.map((p, i) => {
    const x = pad + (i * (w - pad * 2)) / (points.length - 1);
    const y = h - pad - ((p - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });
  const d = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${d} L${coords[coords.length - 1][0]},${h - pad} L${coords[0][0]},${h - pad} Z`;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label="رسم بياني للتقدم" style={{ transform: 'scaleX(-1)' }}>
        <path d={area} fill="color-mix(in srgb, var(--green-2) 14%, transparent)" />
        <path d={d} fill="none" stroke="var(--green-2)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="var(--gold)" />)}
      </svg>
      {labels ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color: 'var(--muted)' }}>
          <span>{labels[labels.length - 1]}</span>
          <span>{labels[0]}</span>
        </div>
      ) : null}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label}
      onClick={() => onChange(!on)}
      style={{
        width: 50, height: 30, borderRadius: 999, border: '1px solid var(--line)', padding: 3,
        background: on ? 'var(--green-2)' : 'var(--line)', display: 'flex', justifyContent: on ? 'flex-start' : 'flex-end', flex: 'none',
      }}
    >
      <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', display: 'block', transition: 'all .2s' }} />
    </button>
  );
}

export function Empty({ icon = '🌿', title, text, action }: { icon?: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="card center" style={{ padding: 26 }}>
      <div style={{ fontSize: '2rem' }}>{icon}</div>
      <h3 style={{ margin: '8px 0 4px' }}>{title}</h3>
      <p className="muted small">{text}</p>
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function arabicDate(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export function arabicTime(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  try {
    return new Intl.DateTimeFormat('ar', { hour: '2-digit', minute: '2-digit' }).format(d);
  } catch {
    return d.toLocaleTimeString();
  }
}

export function localDateTimeInput(d = new Date()) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function useLocal(key: string, initial: string) {
  const [v, setV] = useState(() => localStorage.getItem(key) ?? initial);
  const set = useCallback((x: string) => { setV(x); localStorage.setItem(key, x); }, [key]);
  return useMemo(() => [v, set] as const, [v, set]);
}
