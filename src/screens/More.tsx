import { useRef, useState } from 'react';
import { DOMAINS, TRACKS, levelOf } from '../content';
import { pinHash, useAoun } from '../store';
import type { Contact } from '../types';
import { Btn, Card, Field, Modal, Section, Toggle, arabicDate, useNav, useToast } from '../ui';

const MENU = [
  { route: 'counters' as const, icon: '⏱️', name: 'عدادات التعافي', desc: 'كل مجال على حدة' },
  { route: 'assessment' as const, icon: '📊', name: 'التقييم والتقارير', desc: 'حالتك اليومية والتقرير الأسبوعي' },
  { route: 'plan' as const, icon: '🧭', name: 'خطة منع الانتكاس', desc: 'محفزاتك وخطة العودة' },
  { route: 'spiritual' as const, icon: '🕌', name: 'القسم الروحي', desc: 'أذكار، قرآن، دروس وأمل' },
  { route: 'sport' as const, icon: '🏃', name: 'الرياضة واللياقة', desc: 'برامج وتمارين ومتابعة' },
  { route: 'blocking' as const, icon: '🛡️', name: 'الحماية الرقمية', desc: 'حجب المواقع وأوقات التركيز' },
  { route: 'community' as const, icon: '🤝', name: 'المجتمع', desc: 'دعم باسم مستعار' },
  { route: 'achievements' as const, icon: '🏅', name: 'الإنجازات', desc: 'شارات ونقاط وتقرير شهري' },
  { route: 'journal' as const, icon: '📓', name: 'دفتر اليوميات', desc: 'ملاحظات وانتصارات صغيرة' },
  { route: 'premium' as const, icon: '✨', name: 'عَوْن بلس', desc: 'ما هو مجاني وما هو قادم' },
  { route: 'privacy' as const, icon: '🔒', name: 'الخصوصية والسلامة', desc: 'سياسة البيانات والتنبيهات الطبية' },
  { route: 'account' as const, icon: '☁️', name: 'الحساب والمزامنة', desc: 'نسخة احتياطية اختيارية' },
  { route: 'admin' as const, icon: '🧑‍💼', name: 'لوحة الإدارة', desc: 'لفريق عَوْن فقط' },
  { route: 'about' as const, icon: 'ℹ️', name: 'عن عَوْن', desc: 'الرؤية والإصدار' },
];

export function More() {
  const { state } = useAoun();
  const nav = useNav();
  const lvl = levelOf(state.points);
  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>المزيد</h1>
      <Card className="hero">
        <div className="row between">
          <div>
            <small className="muted">{state.profile?.alias ? 'اسم مستعار' : 'الحساب'}</small>
            <h2 style={{ fontSize: '1.2rem' }}>{state.profile?.name ?? 'رفيقي'}</h2>
            <p className="small">{lvl.name} · {state.points} نقطة · {state.tracks.length} عدّاد</p>
          </div>
          <button className="icon-btn" onClick={() => nav.go('settings')} aria-label="الإعدادات">⚙️</button>
        </div>
      </Card>
      <div className="list">
        {MENU.map((m) => (
          <button key={m.route} className="item" style={{ textAlign: 'start', padding: 13 }} onClick={() => nav.go(m.route)}>
            <span style={{ fontSize: '1.25rem' }}>{m.icon}</span>
            <span className="grow"><b>{m.name}</b><small>{m.desc}</small></span>
            <span className="muted">‹</span>
          </button>
        ))}
      </div>
      <p className="tiny muted center">عَوْن – كل يوم خطوة نحو حياة أفضل · الإصدار 1.0.0</p>
    </div>
  );
}

export function SettingsScreen() {
  const { state, update, reset, lock, setSession } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [pin, setPin] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [contactEdit, setContactEdit] = useState<Contact | null>(null);
  const [name, setName] = useState(state.profile?.name ?? '');
  const [emg, setEmg] = useState(state.profile?.emergencyNumber ?? '');

  const requestNotifications = async () => {
    if (!('Notification' in window)) return toast('جهازك لا يدعم إشعارات المتصفح.');
    const res = await Notification.requestPermission();
    update((s) => { s.settings.notificationsAsked = true; });
    if (res === 'granted') {
      toast('تم تفعيل الإشعارات. ستصلك تذكيرات أثناء فتح التطبيق أو تثبيته.');
      new Notification('عَوْن', { body: 'الإشعارات تعمل. سنرسل تذكيرات لطيفة، دون كشف نوع إدمانك.', icon: '/logo.svg' });
    } else {
      toast('لم يُمنح إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.');
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `aoun-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast('تم تنزيل نسخة احتياطية من بياناتك.');
  };

  const importData = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      update((s) => { Object.assign(s, data); });
      toast('تم استيراد النسخة الاحتياطية.');
      setImportOpen(false);
    } catch {
      toast('ملف غير صالح.');
    }
  };

  const saveProfile = () => {
    update((s) => {
      if (!s.profile) return;
      s.profile.name = name.trim() || s.profile.name;
      s.profile.emergencyNumber = emg.trim();
    });
    toast('حُفظت البيانات.');
  };

  return (
    <div className="page stack">
      <div className="row between">
        <h1 style={{ fontSize: '1.4rem' }}>الإعدادات</h1>
        <button className="btn ghost small" onClick={() => nav.go('more')}>رجوع</button>
      </div>

      <Card className="stack">
        <h3>المظهر واللغة</h3>
        <div className="row between">
          <span className="small">الوضع الليلي</span>
          <Toggle on={state.settings.theme === 'dark'} onChange={(v) => update((s) => { s.settings.theme = v ? 'dark' : 'light'; })} label="الوضع الليلي" />
        </div>
        <Field label="لهجة المساعد">
          <select value={state.settings.dialect} onChange={(e) => update((s) => { s.settings.dialect = e.target.value as 'fusha' | 'maghrebi'; })}>
            <option value="fusha">العربية الفصحى</option>
            <option value="maghrebi">الدارجة المغاربية / الجزائرية</option>
          </select>
        </Field>
        <p className="tiny muted">الواجهة عربية بالكامل من اليمين إلى اليسار. دعم الفرنسية والإنجليزية مخطّط للإصدار القادم.</p>
      </Card>

      <Card className="stack">
        <h3>الملف الشخصي</h3>
        <Field label="الاسم أو الكنية"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></Field>
        <Field label="رقم الطوارئ المحلي" hint="تحقق من الرقم الرسمي في بلدك قبل استخدامه."><input value={emg} onChange={(e) => setEmg(e.target.value)} inputMode="tel" /></Field>
        <Btn variant="secondary" onClick={saveProfile}>حفظ</Btn>
        <p className="tiny muted">تاريخ الانضمام: {state.profile ? arabicDate(state.profile.createdAt) : '—'} · الحالة: {state.profile?.medicalAck ? 'تم إقرار التنبيه الطبي' : 'لا يوجد إقرار طبي'}</p>
      </Card>

      <Section title="جهات الاتصال الموثوقة">
        <Card className="stack">
          {state.contacts.length === 0 && <p className="small muted">لا توجد جهات اتصال. زر النجدة يحتاج شخصاً واحداً على الأقل.</p>}
          {state.contacts.map((c) => (
            <div key={c.id} className="item">
              <span className="grow"><b className="small">{c.name}</b><small>{c.phone} · {c.kind === 'clinician' ? 'مختص' : 'شخص موثوق'} {c.relation ? `· ${c.relation}` : ''}</small></span>
              <button className="btn ghost small" onClick={() => setContactEdit(c)}>تعديل</button>
              <button className="btn ghost small" style={{ color: 'var(--danger)' }} onClick={() => update((s) => { s.contacts = s.contacts.filter((x) => x.id !== c.id); })}>حذف</button>
            </div>
          ))}
          <Btn variant="secondary" onClick={() => setContactEdit({ id: crypto.randomUUID(), name: '', phone: '', relation: '', kind: 'trusted', notify: true })}>+ إضافة</Btn>
        </Card>
      </Section>

      <Section title="مجالات التعافي">
        <Card className="stack">
          {state.tracks.map((t) => {
            const def = TRACKS.find((x) => x.id === t.id);
            return (
              <div key={t.id} className="item">
                <span className="grow"><b className="small">{def?.name}</b><small>{DOMAINS.find((d) => d.id === def?.domain)?.name} · بدأ {arabicDate(t.startedAt)}</small></span>
                <button className="btn ghost small" onClick={() => nav.go('counters')}>إدارة</button>
              </div>
            );
          })}
          <Btn variant="secondary" onClick={() => nav.go('counters')}>إضافة عدّاد</Btn>
        </Card>
      </Section>

      <Card className="stack">
        <h3>التنبيهات</h3>
        <p className="tiny muted">رسائلنا عامة ولا تكشف نوع إدمانك على شاشة القفل. لا نستخدم تخويفاً أو إحراجاً.</p>
        {([
          ['tasks', 'تذكير المهمة اليومية'], ['adhkar', 'تذكير الأذكار'], ['sport', 'تذكير التمرين'], ['sleep', 'تذكير النوم'],
          ['encouragement', 'رسائل تشجيعية'], ['danger', 'تذكير في أوقات الخطر'],
        ] as const).map(([k, label]) => (
          <div key={k} className="row between">
            <span className="small">{label}</span>
            <Toggle on={state.settings.reminders[k]} onChange={(v) => update((s) => { s.settings.reminders[k] = v; })} label={label} />
          </div>
        ))}
        <div className="grid-2">
          <Field label="وقت المهام"><input type="time" value={state.settings.reminders.taskTime} onChange={(e) => update((s) => { s.settings.reminders.taskTime = e.target.value; })} /></Field>
          <Field label="وقت التمرين"><input type="time" value={state.settings.reminders.sportTime} onChange={(e) => update((s) => { s.settings.reminders.sportTime = e.target.value; })} /></Field>
          <Field label="وقت النوم"><input type="time" value={state.settings.reminders.sleepTime} onChange={(e) => update((s) => { s.settings.reminders.sleepTime = e.target.value; })} /></Field>
          <Field label="وقت الخطر"><input type="time" value={state.settings.reminders.dangerTimes} onChange={(e) => update((s) => { s.settings.reminders.dangerTimes = e.target.value; })} /></Field>
        </div>
        <Btn variant="secondary" onClick={requestNotifications}>{state.settings.notificationsAsked ? 'إعادة طلب إذن الإشعارات' : 'تفعيل الإشعارات'}</Btn>
        <p className="tiny muted">
          تصل التذكيرات الآن أثناء فتح التطبيق أو عند تثبيته على الشاشة الرئيسية. الإشعارات في الخلفية بشكل كامل تحتاج تطبيق جوال أصلي.
        </p>
      </Card>

      <Card className="stack">
        <h3>قفل التطبيق</h3>
        {state.settings.pin ? (
          <>
            <p className="small">قفل رمز مفعّل. يحمي شاشتك من نظرة عابرة، وليس تشفيراً للبيانات.</p>
            <div className="row">
              <Btn variant="secondary" onClick={() => { lock(); toast('قُفل التطبيق.'); }}>قفل الآن</Btn>
              <Btn variant="secondary" onClick={() => { update((s) => { s.settings.pin = null; }); toast('أُزيل رمز القفل.'); }}>إزالة الرمز</Btn>
            </div>
          </>
        ) : (
          <>
            <Field label="رمز مكوّن من 4 أرقام" hint="احفظه؛ لا يمكن استرجاع البيانات بدونه من داخل التطبيق."><input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" type="password" maxLength={4} /></Field>
            <Btn variant="secondary" disabled={pin.length !== 4} onClick={() => { update((s) => { s.settings.pin = pinHash(pin); }); setPin(''); toast('فُعّل قفل التطبيق.'); }}>تفعيل القفل</Btn>
          </>
        )}
      </Card>

      <Card className="stack">
        <h3>النسخ الاحتياطي والبيانات</h3>
        <div className="row">
          <Btn variant="secondary" className="small" onClick={exportData}>تصدير نسخة</Btn>
          <Btn variant="secondary" className="small" onClick={() => setImportOpen(true)}>استيراد نسخة</Btn>
        </div>
        <Btn variant="secondary" onClick={() => nav.go('account')}>المزامنة بين الأجهزة</Btn>
        <Btn variant="danger" onClick={() => {
          if (confirm('حذف كل بياناتك من هذا الجهاز؟ لا يمكن التراجع بدون نسخة احتياطية.')) {
            reset();
            setSession(null);
            toast('حُذفت البيانات من هذا الجهاز.');
          }
        }}>حذف بيانات هذا الجهاز</Btn>
        <p className="tiny muted">حذف بيانات الجهاز لا يحذف حسابك السحابي. لحذف الحساب نهائياً استخدم صفحة الحساب.</p>
      </Card>

      <Card className="stack">
        <h3>السلامة</h3>
        <div className="danger-note">
          عَوْن لا يقدّم تشخيصاً ولا وصفات دوائية، ولا ينصح بالإيقاف المفاجئ للكحول أو المهدئات أو الأفيونيات. اطلب تقييماً طبياً قبل التوقف عند احتمال اعتماد جسدي.
        </div>
        <Btn variant="secondary" onClick={() => nav.go('privacy')}>سياسة الخصوصية والسلامة</Btn>
      </Card>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="استيراد نسخة احتياطية">
        <p className="small">اختر ملف نسخة عَوْن (JSON). سيستبدل بياناتك الحالية على هذا الجهاز.</p>
        <input ref={fileRef} type="file" accept="application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importData(f); }} />
        <Btn variant="secondary" onClick={() => setImportOpen(false)}>إلغاء</Btn>
      </Modal>

      <Modal open={Boolean(contactEdit)} onClose={() => setContactEdit(null)} title="جهة اتصال">
        {contactEdit && (
          <>
            <Field label="الاسم"><input value={contactEdit.name} onChange={(e) => setContactEdit({ ...contactEdit, name: e.target.value })} /></Field>
            <Field label="الهاتف"><input value={contactEdit.phone} onChange={(e) => setContactEdit({ ...contactEdit, phone: e.target.value })} inputMode="tel" /></Field>
            <Field label="الصفة"><input value={contactEdit.relation} onChange={(e) => setContactEdit({ ...contactEdit, relation: e.target.value })} placeholder="أخ، صديق، طبيب" /></Field>
            <Field label="النوع">
              <select value={contactEdit.kind} onChange={(e) => setContactEdit({ ...contactEdit, kind: e.target.value as Contact['kind'] })}>
                <option value="trusted">شخص موثوق</option>
                <option value="clinician">مختص / معالج</option>
              </select>
            </Field>
            <Btn onClick={() => {
              if (!contactEdit.name.trim() || !contactEdit.phone.trim()) return toast('أدخل الاسم والهاتف.');
              update((s) => {
                const i = s.contacts.findIndex((c) => c.id === contactEdit.id);
                if (i >= 0) s.contacts[i] = contactEdit;
                else s.contacts.push(contactEdit);
              });
              setContactEdit(null);
              toast('حُفظت جهة الاتصال.');
            }}>حفظ</Btn>
          </>
        )}
      </Modal>
    </div>
  );
}

export function AccountScreen() {
  const { session, setSession, sync, state } = useAoun();
  const toast = useToast();
  const nav = useNav();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async () => {
    if (username.trim().length < 3 || password.length < 8) return toast('اسم المستخدم 3 أحرف على الأقل وكلمة المرور 8 على الأقل.');
    if (mode === 'register' && !consent) return toast('وافق على سياسة الخصوصية أولاً.');
    setBusy(true);
    try {
      const r = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, consent, alias: state.community.alias }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'خطأ');
      localStorage.setItem('aoun.token', data.token);
      setSession({ alias: data.alias, username });
      toast(mode === 'register' ? 'أُنشئ الحساب. يمكنك الآن المزامنة.' : 'تم تسجيل الدخول.');
      setPassword('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر إكمال الطلب.');
    } finally {
      setBusy(false);
    }
  };

  const doSync = async (m: 'push' | 'pull') => {
    setBusy(true);
    try { setMsg(await sync(m)); } catch (e) { setMsg(e instanceof Error ? e.message : 'فشلت المزامنة.'); } finally { setBusy(false); }
  };

  const deleteAccount = async () => {
    if (!confirm('حذف الحساب السحابي وكل نسخة بيانات عليه نهائياً؟')) return;
    try {
      const r = await fetch('/api/account', { method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('aoun.token')}` } });
      if (!r.ok) throw new Error('fail');
      setSession(null);
      toast('حُذف الحساب السحابي. بيانات جهازك لم تُمس.');
    } catch {
      toast('تعذّر حذف الحساب. حاول لاحقاً.');
    }
  };

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>الحساب والمزامنة</h1>
      <Card className="stack">
        <p className="small">
          عَوْن يعمل كاملاً دون حساب. الحساب اختياري، ويفيد في نقل بياناتك بين الأجهزة وحفظ نسخة مشفّرة.
          لا نطلب بريدك أو رقم هاتفك.
        </p>
        {session ? (
          <>
            <div className="item"><span className="grow"><b className="small">{session.alias}</b><small>@{session.username}</small></span><span className="chip on">متصل</span></div>
            <Btn onClick={() => doSync('push')} disabled={busy}>رفع نسخة آمنة إلى الخادم</Btn>
            <Btn variant="secondary" onClick={() => doSync('pull')} disabled={busy}>استرجاع نسخة من الخادم</Btn>
            {msg && <p className="small green">{msg}</p>}
            <hr className="sep" />
            <Btn variant="secondary" onClick={() => { void fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('aoun.token')}` } }); setSession(null); toast('تم تسجيل الخروج.'); }}>تسجيل الخروج</Btn>
            <Btn variant="danger" onClick={deleteAccount}>حذف الحساب السحابي</Btn>
          </>
        ) : (
          <>
            <div className="tabs">
              <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>دخول</button>
              <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>إنشاء حساب</button>
            </div>
            <Field label="اسم المستخدم" hint="حروف إنجليزية وأرقام. لا يظهر للآخرين."><input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} autoComplete="username" /></Field>
            <Field label="كلمة المرور" hint="8 أحرف على الأقل."><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>
            {mode === 'register' && (
              <label className="row small" style={{ alignItems: 'flex-start' }}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: 20, height: 20, marginTop: 3 }} />
                أوافق على سياسة الخصوصية وفهمت أن البيانات المشفّرة تُخزَّن على الخادم عند المزامنة.
              </label>
            )}
            <Btn onClick={submit} disabled={busy}>{busy ? 'جارٍ…' : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}</Btn>
            <p className="tiny muted">كلمة المرور تُخزَّن بصيغة scrypt مع ملح. لا نستطيع استرجاعها إن نسيتها.</p>
          </>
        )}
      </Card>
      <Card className="stack">
        <h3>ما يُزامَن؟</h3>
        <p className="small">عداداتك، برنامجك، تقييماتك، خطتك، ملاحظاتك وإعداداتك. المحادثات مع رفيق عَوْن تبقى على جهازك ولا تُزامَن.</p>
        <Btn variant="secondary" onClick={() => nav.go('privacy')}>تفاصيل الخصوصية</Btn>
      </Card>
    </div>
  );
}

export function PrivacyScreen() {
  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>الخصوصية والسلامة</h1>
      <Card className="stack">
        <h3>مبدأنا</h3>
        <p className="small">بياناتك ملكك. التطبيق يعمل محلياً أولاً، والمزامنة اختيارية وتحت موافقتك الصريحة. لا نبيع بياناتك ولا نشارك نوع إدمانك مع أي طرف.</p>
      </Card>
      <Card className="stack">
        <h3>ما نجمعه</h3>
        <ul className="small muted">
          <li>ما تكتبه: الاسم أو الكنية، مجالات التعافي، التقييمات، الملاحظات، الخطة، الأذكار، النشاط.</li>
          <li>عند المزامنة: اسم مستخدم وكلمة مرور مشفّرة (scrypt) ونسخة مشفّرة من حالتك (AES-256-GCM عند ضبط مفتاح الخادم).</li>
          <li>لا نستخدم أدوات تتبع إعلاني ولا نبيع بيانات.</li>
        </ul>
      </Card>
      <Card className="stack">
        <h3>حقوقك</h3>
        <ul className="small muted">
          <li>تصدير كل بياناتك من الإعدادات في ملف JSON.</li>
          <li>حذف بيانات الجهاز، أو حذف الحساب السحابي نهائياً.</li>
          <li>استخدام التطبيق دون حساب أو بريد إلكتروني.</li>
          <li>اسم مستعار في المجتمع، وإخفاء أي اسم تريد.</li>
        </ul>
      </Card>
      <Card className="stack">
        <h3>السلامة الطبية</h3>
        <div className="danger-note">
          لا يقدّم عَوْن تشخيصاً أو وصفات دوائية. لا يوصي بإيقاف الكحول أو المهدئات أو المسكنات الأفيونية فجأة. أدوات التهدئة لا تعالج أعراض الانسحاب الخطيرة.
        </div>
        <b className="small">علامات تحتاج طوارئ فوراً</b>
        <ul className="small muted">
          <li>تشنجات أو رجفة شديدة أو هلوسة.</li>
          <li>ألم في الصدر أو ضيق نفس شديد.</li>
          <li>فقدان الوعي أو تشوش شديد.</li>
          <li>أفكار إيذاء النفس أو الانتحار.</li>
        </ul>
        <p className="small">في هذه الحالات اتصل بخدمات الطوارئ المحلية أو اذهب إلى أقرب مركز صحي. تحقق من رقم الطوارئ في بلدك واحفظه في الإعدادات.</p>
      </Card>
      <Card className="stack">
        <h3>حدود أداة الحجب</h3>
        <p className="small">الحجب داخل هذا التطبيق سلوكي وليس اعتراضاً لحركة الشبكة. الحجب على مستوى الهاتف يحتاج أذونات نظام وأدوات مثل VpnService على Android أو Screen Time على iOS. نوضح لكل أداة ما تفعله فعلاً.</p>
      </Card>
      <Card className="stack">
        <h3>الاشتراك</h3>
        <p className="small">أدوات السلامة الأساسية مجانية دائماً: زر النجدة، عدّاد التعافي، برنامج 90 يوماً، القسم الروحي، الحماية، والتقييم. لا نضع زر الطوارئ أو المعلومات الصحية خلف الدفع.</p>
      </Card>
    </div>
  );
}

export function PremiumScreen() {
  const { state, update } = useAoun();
  const toast = useToast();
  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>عَوْن بلس</h1>
      <Card className="hero">
        <h2 style={{ fontSize: '1.2rem' }}>مجاني في الأساسيات، دائماً</h2>
        <p className="small">التعافي الأساسي، النجدة، السلامة، والبرنامج الكامل مجانية. بلس ميزة اختيارية لم تُطلق بعد.</p>
      </Card>
      <Card className="stack">
        <h3>ما هو مجاني دائماً</h3>
        <ul className="small muted">
          <li>زر النجدة وأدوات التهدئة.</li>
          <li>عدادات التعافي وبرنامج 90 يوماً.</li>
          <li>القسم الروحي والتقييم اليومي.</li>
          <li>أدوات الحماية ورفيق عَوْن الأساسي.</li>
          <li>المجتمع والخطة الوقائية.</li>
        </ul>
      </Card>
      <Card className="stack">
        <h3>ما سيضمه بلس عند توفره</h3>
        <ul className="small muted">
          <li>مدرب ذكاء اصطناعي متقدم بمحادثة صوتية.</li>
          <li>برامج تدريب إضافية ومكتبة محتوى موسعة.</li>
          <li>تحليلات متقدمة وتخصيص أعمق.</li>
          <li>جلسات مع مختصين عند توفر الفريق.</li>
        </ul>
        <p className="small">لا يوجد دفع حقيقي في هذا الإصدار، ولا نطلب أي بيانات بنكية. زر «إشعار» يحفظ اهتمامك على جهازك فقط.</p>
        <Btn variant="secondary" onClick={() => { update((s) => { s.settings.premiumPreview = !s.settings.premiumPreview; }); toast('حُفظ اهتمامك على جهازك. سنعلمك عند الإطلاق.'); }}>
          {state.settings.premiumPreview ? '✓ حفظنا اهتمامك' : 'أخبرني عند الإطلاق'}
        </Btn>
        <Btn variant="secondary" onClick={() => window.print()}>طباعة تفاصيل الخطة</Btn>
      </Card>
    </div>
  );
}

export function AboutScreen() {
  return (
    <div className="page stack">
      <Card className="hero center">
        <img src="/logo.svg" alt="شعار عون" style={{ width: 76, height: 76, borderRadius: 22 }} />
        <h1 style={{ marginTop: 10, fontSize: '1.5rem' }}>عَوْن | AOUN</h1>
        <p className="small">كل يوم خطوة نحو حياة أفضل</p>
      </Card>
      <Card className="stack">
        <h3>الرؤية</h3>
        <p className="small">
          عَوْن ليس عدّاداً لأيام الامتناع فقط. هو رفيق يومي يساعد الإنسان على فهم محفزاته، واستعادة صحته ونومه ولياقته،
          وبناء انضباطه، وتقوية جانبه الروحي اختيارياً، والاقتراب من حياة يختارها بنفسه.
        </p>
      </Card>
      <Card className="stack">
        <h3>كيف يعمل التطبيق</h3>
        <ul className="small muted">
          <li>تعمل الوظائف الأساسية دون إنترنت؛ تُحفظ البيانات على جهازك.</li>
          <li>الحساب والمزامنة اختياريان، والبيانات تُشفّر على الخادم.</li>
          <li>مفاتيح نموذج الذكاء الاصطناعي تبقى على الخادم فقط.</li>
          <li>رفيق عَوْن يعمل بمحرك عربي محلي عند غياب الاتصال أو مفتاح النموذج.</li>
        </ul>
      </Card>
      <Card className="stack">
        <h3>مصادر المحتوى الديني</h3>
        <p className="small">الآيات من المصحف الشريف، والأحاديث من الصحيحين والسنن المذكورة مع أرقامها. لا ننسب للنبي ﷺ ما لم يثبت، والمحتوى اختياري، ويحترم اختلاف المذاهب.</p>
        <p className="tiny muted">إن وجدت خطأً في مصدر، صحّحه من فضلك عبر فريق التطبيق. نراجع المحتوى قبل كل إصدار.</p>
      </Card>
      <Card className="stack">
        <h3>الإصدار</h3>
        <p className="small">1.0.0 · واجهة عربية RTL · وضع ليلي · يعمل كتطبيق ويب مثبّت على Android وiOS.</p>
        <p className="tiny muted">
          نسخة الويب الحالية تشترك في نفس قاعدة البيانات والـ API مع تطبيق الجوال. لتطبيق المتاجر يلزم بناء غلاف Expo/React Native
          حول نفس الواجهة والـ API. لم تُختبر هذه النسخة على جهاز Android أو iOS فعلي في هذه الجلسة.
        </p>
      </Card>
    </div>
  );
}

export function JournalScreen() {
  const { state, update } = useAoun();
  const toast = useToast();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'note' | 'victory' | 'slip'>('note');

  return (
    <div className="page stack">
      <h1 style={{ fontSize: '1.4rem' }}>دفتر اليوميات</h1>
      <Card className="stack">
        <div className="row between">
          <b className="small">ملاحظة جديدة</b>
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} style={{ width: 140 }} aria-label="نوع الملاحظة">
            <option value="note">ملاحظة</option>
            <option value="victory">انتصار صغير</option>
            <option value="slip">لحظة صعبة</option>
          </select>
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="ماذا حدث؟ ماذا شعرت؟ ماذا ستفعل لاحقاً؟" />
        <Btn onClick={() => {
          if (text.trim().length < 2) return toast('اكتب شيئاً أولاً.');
          update((s) => { s.journal.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), text: text.trim(), kind }); s.points += 3; });
          setText('');
          toast('حُفظت الملاحظة.');
        }}>حفظ</Btn>
      </Card>
      {state.journal.length === 0 ? (
        <Card className="center"><p className="small muted">لا ملاحظات بعد. الكتابة تساعدك على رؤية الأنماط قبل أن تتكرر.</p></Card>
      ) : (
        <div className="list">
          {state.journal.map((j) => (
            <Card key={j.id} className="stack">
              <div className="row between">
                <b className="small">{j.kind === 'victory' ? '🏅 انتصار' : j.kind === 'slip' ? '🌧️ لحظة صعبة' : '📝 ملاحظة'}</b>
                <small className="muted tiny">{new Date(j.at).toLocaleString('ar')}</small>
              </div>
              <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{j.text}</p>
              <button className="btn ghost small" style={{ alignSelf: 'flex-start', color: 'var(--danger)' }} onClick={() => update((s) => { s.journal = s.journal.filter((x) => x.id !== j.id); })}>حذف</button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export { MENU };
