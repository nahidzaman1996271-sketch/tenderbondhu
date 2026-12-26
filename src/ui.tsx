import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { bn } from './i18n/bn';
import { useStore, type Result } from './store';
import { REGION } from './config/region';

export function useT() {
  const { lang } = useStore();
  return (s: string) => (lang === 'bn' ? bn[s] ?? s : s);
}
export const when = (iso: string | null, lang: string) =>
  iso ? new Date(iso).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

export function Page({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  const t = useT();
  useEffect(() => { document.title = `${title} | TenderBondhu`; }, [title]);
  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <Link to="/app" className="w-fit py-1 text-sm">{t('Back to app')}</Link>
        <h1>{t(title)}</h1>
        {intro && <p className="text-soft">{intro}</p>}
      </header>
      {children}
    </div>
  );
}
export function Block({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return <section className="grid gap-3 min-w-0"><h2>{t(title)}</h2>{children}</section>;
}
export function Solves({ children }: { children: string }) {
  const t = useT();
  return <p className="border-y border-line py-2 text-sm"><strong>{t('Solves:')}</strong> {t(children)}</p>;
}

const RED = ['Gap', 'Expired', 'Not ready', 'Blocked', 'Not eligible', 'Urgent', 'Late', 'Rejected', 'Fail', 'No match'];
const GREEN = ['Met', 'Valid', 'Approved', 'Ready', 'On track', 'Submitted', 'Working', 'Pass', 'Eligible', 'Match', 'Passed', 'On'];
const AMBER = ['Pending', 'Unassigned', 'Needs a person', 'In review', 'Missing', 'Unknown', 'Not built', 'Sent to a person', 'Lowered confidence'];
export function Tag({ children }: { children: string }) {
  const t = useT();
  const c = RED.includes(children) ? 'bg-alert-tint text-alert' : GREEN.includes(children) ? 'bg-tint text-brand-dark' : AMBER.includes(children) ? 'bg-warn-tint text-warn' : 'bg-paper text-ink border border-line';
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${c}`}>{t(children)}</span>;
}

/** Tables scroll inside their own box, so a page never scrolls sideways. */
export function Table({ head, rows, label, min = 600 }: { head: string[]; rows: ReactNode[][]; label: string; min?: number }) {
  const t = useT();
  return (
    <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label={label}>
      <table style={{ minWidth: min }}>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{t(h)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
export function Fields({ items }: { items: [string, ReactNode][] }) {
  const t = useT();
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(([k, v]) => <div key={k} className="border-l-2 border-line pl-3"><dt className="text-sm text-soft">{t(k)}</dt><dd className="font-semibold">{v ?? <Tag>Missing</Tag>}</dd></div>)}
    </dl>
  );
}

export function useNotice() {
  const t = useT();
  const [r, setR] = useState<Result | null>(null);
  const node = (
    <div role="status" aria-live="polite">
      {r && <p className={`rounded-md px-3 py-2 font-semibold ${r.ok ? 'bg-tint text-brand-dark' : 'bg-alert-tint text-alert'}`}>
        {t(r.message)} {!r.ok && r.link && <Link to={r.link}>Open the first record</Link>}
      </p>}
    </div>
  );
  return [node, (x: Result) => { setR(x); return x; }] as const;
}

export function RuleLinks({ ids }: { ids: string[] }) {
  const { rules, lang } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const r = rules.find((x) => x.id === open);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {ids.length === 0 && '-'}
      {ids.map((id) => <button key={id} type="button" aria-expanded={open === id} aria-label={`Rule ${id}`} className="min-h-9 rounded border border-brand px-2 font-semibold text-brand hover:bg-tint cursor-pointer" onClick={() => setOpen(open === id ? null : id)}>{id}</button>)}
      {r && <span className="mt-1 block w-full rounded border border-line bg-paper p-3 text-sm font-normal">
        <strong>{r.id}: {r.title[lang]}</strong><br />{r.text[lang]}<br /><span className="text-soft">Formula: {r.formula}. Version {r.version}. Source: {r.source}.</span>
      </span>}
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useT();
  const [msg, setMsg] = useState(label);
  return <button type="button" className="btn w-fit" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setMsg('Copied'); } catch { setMsg('Copy blocked: select the text'); }
  }}>{t(msg)}</button>;
}

export function Slides({ slides, label }: { slides: { title: string; body: ReactNode }[]; label: string }) {
  const t = useT();
  const [i, setI] = useState(0);
  const go = (d: number) => setI((x) => Math.min(slides.length - 1, Math.max(0, x + d)));
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });
  return (
    <section aria-label={label} className="grid gap-3 min-w-0">
      <div className="grid min-h-[24rem] content-start gap-4 rounded-lg border-t-8 border-brand bg-white p-5 shadow-sm md:p-10" aria-live="polite">
        <p className="text-sm text-soft">{i + 1} / {slides.length}</p>
        <h2 className="text-2xl md:text-3xl">{slides[i].title}</h2>
        <div className="grid min-w-0 gap-3 md:text-lg">{slides[i].body}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={() => go(-1)} disabled={i === 0}>{t('Previous slide')}</button>
        <button type="button" className="btn btn-main" onClick={() => go(1)} disabled={i === slides.length - 1}>{t('Next slide')}</button>
        <span className="text-sm text-soft">The left and right arrow keys also work.</span>
      </div>
    </section>
  );
}
export const List = ({ items }: { items: ReactNode[] }) => <ul className="prose-list">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
export const REGION_NOTE = `${REGION.country}, ${REGION.currency}`;

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
