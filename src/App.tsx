import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from './data/routes';
import { shown } from './data/claims';
import { ROLES, type Role } from './types';
import { setLang, setRole, setTour, useStore } from './store';
import { useT } from './ui';
import { Analyse, Approvals, Dashboard, Drafts, ReadinessPage, Tenders } from './pages/app';
import { Admin, Audit } from './pages/control';
import { Architecture, DataPage, DemoAdmin, DemoUser, Docs, FeaturesPage, Landing, SecurityPage } from './pages/site';
import { PitchDeck, Presentation } from './pages/decks';

const TOUR = [
  { to: '/app/tenders?id=TND-002', en: 'Open a sample record. Read the call text and its missing or urgent labels.', bn: 'একটি নমুনা রেকর্ড খুলুন। আহ্বানের লেখা ও জরুরি লেবেল দেখুন।' },
  { to: '/app/analyse?sample=MSG-2', en: 'Sample 2 is chosen. Click Analyse to turn the message into fields.', bn: 'নমুনা ২ বাছাই করা আছে। বার্তা থেকে তথ্য পেতে বিশ্লেষণ চাপুন।' },
  { to: '/app/analyse?sample=MSG-2', en: 'Read the reason, then click a rule ID such as R6 to open the full rule.', bn: 'কারণ পড়ুন, তারপর R6 এর মতো নিয়মের আইডি চেপে পুরো নিয়ম দেখুন।' },
  { to: '/app/approvals', en: 'Urgent answers wait here. A user sends them; an approver decides. Switch the role to Approver to decide one.', bn: 'জরুরি উত্তর এখানে অপেক্ষা করে। ব্যবহারকারী পাঠান, অনুমোদনকারী সিদ্ধান্ত নেন।' },
  { to: '/audit', en: 'See the outcome: every action is listed with its time, role and values.', bn: 'ফলাফল দেখুন: প্রতিটি কাজের সময়, ভূমিকা ও মান এখানে আছে।' },
];

function Tour() {
  const { tour, lang } = useStore();
  const t = useT(), go = useNavigate();
  if (tour === null) return null;
  const step = TOUR[tour];
  const move = (n: number) => { setTour(n); go(TOUR[n].to); };
  return (
    <aside aria-label="Guided tour" className="fixed inset-x-3 bottom-20 z-40 grid gap-2 rounded-lg border-2 border-brand bg-white p-4 shadow-xl sm:left-auto sm:w-96 lg:bottom-6">
      <p className="text-sm text-soft">{tour + 1} / {TOUR.length}</p>
      <p>{step[lang]}</p>
      <div className="flex flex-wrap gap-2">
        {tour > 0 && <button className="btn" onClick={() => move(tour - 1)}>{t('Back')}</button>}
        {tour < TOUR.length - 1 ? <button className="btn btn-main" onClick={() => move(tour + 1)}>{t('Next')}</button> : <button className="btn btn-main" onClick={() => setTour(null)}>{t('Finish')}</button>}
        {tour < TOUR.length - 1 && <button className="btn" onClick={() => setTour(null)}>{t('Skip tour')}</button>}
      </div>
    </aside>
  );
}

function Header() {
  const { lang, role } = useStore();
  const t = useT();
  const [online, setOnline] = useState(typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Link to="/" className="flex min-h-11 items-center gap-2 text-lg font-bold text-ink no-underline">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0f5c4d" /><path d="M9 16l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          TenderBondhu
        </Link>
        <span className="rounded bg-warn-tint px-2 py-0.5 text-sm font-semibold text-warn">{t('Synthetic demo data')}</span>
        {!online && <span role="status" className="rounded bg-alert-tint px-2 py-0.5 text-sm font-semibold text-alert">{t('Offline')}</span>}
        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">{t('Role')}
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="!w-auto">{ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}</select>
          </label>
          {shown('F6') && <button className="btn" onClick={() => setLang(lang === 'en' ? 'bn' : 'en')} aria-label={lang === 'en' ? 'Switch to Bangla' : 'Switch to English'}>{lang === 'en' ? 'বাংলা' : 'English'}</button>}
        </div>
      </div>
      <nav aria-label="All pages" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-1">
        {ROUTES.filter((r) => r.group === 'site' || r.path === '/app').map((r) => (
          <NavLink key={r.path} end to={r.path} className={({ isActive }) => `flex min-h-11 shrink-0 items-center px-2.5 text-sm no-underline ${isActive ? 'border-b-2 border-brand font-bold text-brand' : 'text-ink hover:underline'}`}>{t(r.path === '/app' ? 'App' : r.nav)}</NavLink>
        ))}
      </nav>
    </header>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const t = useT();
  const { lang } = useStore();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const inApp = pathname.startsWith('/app') || pathname === '/admin' || pathname === '/audit';
  const appLinks = ROUTES.filter((r) => r.group === 'app');
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <Header />
      <div className={`mx-auto max-w-7xl px-4 ${inApp ? 'lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-8' : ''}`}>
        {inApp && <nav aria-label="App" className="hidden content-start gap-1 pt-8 lg:grid">
          {appLinks.map((r) => <NavLink key={r.path} end to={r.path} className={({ isActive }) => `flex min-h-11 items-center rounded-md px-3 no-underline ${isActive ? 'bg-brand font-semibold text-white' : 'text-ink hover:bg-tint'}`}>{t(r.nav)}</NavLink>)}
        </nav>}
        <main id="main" className="min-w-0 py-6 pb-28 lg:py-8">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={<Dashboard />} />
            <Route path="/app/tenders" element={<Tenders />} />
            <Route path="/app/drafts" element={<Drafts />} />
            <Route path="/app/analyse" element={<Analyse />} />
            <Route path="/app/readiness" element={<ReadinessPage />} />
            <Route path="/app/approvals" element={<Approvals />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/demo-user" element={<DemoUser />} />
            <Route path="/demo-admin" element={<DemoAdmin />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/data" element={<DataPage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="/architecture" element={<Architecture />} />
            <Route path="/audit" element={<Audit />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/presentation" element={<Presentation />} />
            <Route path="/pitchdeck" element={<PitchDeck />} />
            <Route path="*" element={<div className="grid gap-3"><h1>Page not found</h1><p>This address does not match a page. The link may be old or mistyped.</p><Link className="btn w-fit" to="/app">{t('Back to app')}</Link></div>} />
          </Routes>
        </main>
      </div>
      <nav aria-label="App on phone" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-white lg:hidden">
        {appLinks.map((r) => <NavLink key={r.path} end to={r.path} className={({ isActive }) => `flex min-h-14 items-center justify-center px-0.5 text-center text-[11px] leading-tight no-underline ${isActive ? 'bg-tint font-bold text-brand-dark' : 'text-ink'}`}>{t(r.nav)}</NavLink>)}
      </nav>
      <Tour />
    </>
  );
}
