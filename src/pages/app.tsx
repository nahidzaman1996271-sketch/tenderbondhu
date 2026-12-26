import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { shown } from '../data/claims';
import { money } from '../config/region';
import { OWNERS } from '../data/seed';
import { cutOff, hoursLeft, isEligible, isLate, isUrgent, median, resolveDeadline, securityAmount, tenderReadiness } from '../lib/calc';
import { addTender, analyse, approveChecklist, calculate, can, decide, deleteTender, extract, generateDraft, linkProof, override, requestApproval, updateSection, useStore, type Result } from '../store';
import { STAGES, type AiRun, type Section, type Tender } from '../types';
import { Block, Fields, Page, RuleLinks, Solves, Table, Tag, useNotice, useT, when } from '../ui';

function DeadlineTag({ t: x }: { t: Tender }) {
  if (x.stage === 'Submitted') return null;
  if (!x.deadline) return <Tag>Missing</Tag>;
  const now = new Date();
  if (isLate(x.deadline, now)) return <Tag>Late</Tag>;
  return isUrgent(hoursLeft(x.deadline, now)) ? <Tag>Urgent</Tag> : null;
}

function Picker({ id, onPick, label = 'Record' }: { id: string; onPick: (id: string) => void; label?: string }) {
  const { tenders } = useStore();
  const t = useT();
  return <label className="grid max-w-xl gap-1 text-sm font-semibold">{t(label)}
    <select value={id} onChange={(e) => onPick(e.target.value)}>{tenders.map((x) => <option key={x.id} value={x.id}>{x.id}: {x.title}</option>)}</select>
  </label>;
}
function useRecord(fallback: string) {
  const { tenders } = useStore();
  const [q, setQ] = useSearchParams();
  const id = q.get('id') ?? fallback;
  const rec = tenders.find((x) => x.id === id) ?? tenders[0];
  return [rec, (v: string) => setQ({ id: v })] as const;
}
const Empty = () => <Page title="Tenders and requirements" intro="There are no records left. Reset the demo data on the Admin page, or add a new call on the Tenders page."><Link className="btn w-fit" to="/admin">Open Admin</Link></Page>;

export function Dashboard() {
  const s = useStore(), t = useT();
  const times = s.tenders.filter((x) => x.checklistApprovedAt).map((x) => (new Date(x.checklistApprovedAt!).getTime() - new Date(x.receivedAt).getTime()) / 60000);
  const mid = median(times);
  const open = s.tenders.filter((x) => x.stage !== 'Submitted');
  const next = open.filter((x) => x.deadline && !isLate(x.deadline, new Date())).sort((a, b) => a.deadline!.localeCompare(b.deadline!));
  return (
    <Page title="Bid dashboard" intro={s.lang === 'bn' ? 'একটি কাগজ বা তারিখ বাদ পড়লে পুরো বিড বাতিল হতে পারে। এখানে সব বিডের সময়, ধাপ ও অপেক্ষমাণ সিদ্ধান্ত একসাথে দেখুন।' : 'One missed paper or date can reject a whole bid. See the time, stage and waiting decisions of all bids in one place.'}>
      <section className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-[2fr_1fr_1fr]">
        <div className="bg-white p-5">
          <p className="text-sm text-soft">{t('Time from call to approved checklist')}</p>
          <p className="text-4xl font-bold text-brand">{mid === null ? '-' : Math.round(mid)} {t('minutes')}</p>
          <p className="text-sm"><Tag>Sample data</Tag> {s.lang === 'bn' ? `${times.length}টি রেকর্ডের মধ্যক। হাতে পড়লে প্রায় ৬ ঘণ্টা (অনুমান)।` : `Median of ${times.length} records. By hand it takes about 6 hours (assumption).`}</p>
        </div>
        <Link to="/app/tenders" className="bg-white p-5 text-ink no-underline"><span className="text-sm text-soft">{t('Open bids')}</span><br /><strong className="text-3xl">{open.length}</strong></Link>
        <Link to="/app/approvals" className="bg-white p-5 text-ink no-underline"><span className="text-sm text-soft">{t('Waiting for a person')}</span><br /><strong className="text-3xl">{s.approvals.filter((a) => a.status === 'Pending').length}</strong></Link>
      </section>
      <Block title="Next deadlines">
        <Table label="Next deadlines" head={['Record', 'Deadline', 'Internal cut-off', 'Stage']} rows={next.map((x) => [
          <><Link to={`/app/tenders?id=${x.id}`}>{x.id}</Link> {x.title}</>, <>{when(x.deadline, s.lang)} <DeadlineTag t={x} /></>, when(cutOff(x.deadline!).toISOString(), s.lang), <Tag>{x.stage}</Tag>])} />
      </Block>
      <Block title="Last 20 actions">
        {s.audit.length ? <ol className="grid gap-1">{s.audit.slice(0, 20).map((a) => <li key={a.id} className="border-b border-line py-1 text-sm"><span className="text-soft">{when(a.at, s.lang)}</span> {a.action}: {a.target}</li>)}</ol>
          : <p>{t('No actions yet. Open a tender to begin.')}</p>}
      </Block>
    </Page>
  );
}

function AddCall({ say }: { say: (r: Result) => Result }) {
  const t = useT(), s = useStore();
  const [, setQ] = useSearchParams();
  const empty = { refNo: '', title: '', buyer: '', type: 'tender' as Tender['type'], orgId: 'ORG-1', text: '' };
  const [f, setF] = useState(empty);
  const field = (k: 'refNo' | 'title' | 'buyer', label: string) => <label className="grid gap-1 text-sm font-semibold">{t(label)}<input value={f[k]} maxLength={160} required onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <details className="panel">
      <summary className="min-h-8 font-semibold text-brand">{t('Add a call')}</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const r = say(addTender(f)); if (r.ok) { setF(empty); setQ({ id: r.id! }); } }}>
        {field('refNo', 'Reference')}{field('title', 'Title')}{field('buyer', 'Buyer')}
        <label className="grid gap-1 text-sm font-semibold">{t('Type')}<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Tender['type'] })}><option value="tender">Tender</option><option value="RFP">RFP</option><option value="grant">Grant call</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Bidding organisation<select value={f.orgId} onChange={(e) => setF({ ...f, orgId: e.target.value })}>{s.organisations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">Load a .txt file (PDF and scan reading is Planned)<input type="file" accept=".txt,text/plain" onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          if (!/\.txt$/i.test(file.name) || file.size > 600_000) { say({ ok: false, message: 'Choose a .txt file under 600 KB.' }); return; }
          const text = await file.text(); setF((x) => ({ ...x, text: text.slice(0, 150000) }));
        }} /></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">{t('Call text')}<textarea rows={6} maxLength={150000} required value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></label>
        <button className="btn btn-main w-fit">{t('Add call')}</button>
      </form>
    </details>
  );
}

export function Tenders() {
  const s = useStore(), t = useT();
  const [rec, pick] = useRecord('TND-001');
  const [notice, say] = useNotice();
  const [sure, setSure] = useState('');
  if (!rec) return <Empty />;
  const reqs = s.requirements.filter((r) => r.tenderId === rec.id);
  const org = s.organisations.find((o) => o.id === rec.orgId);
  const first = [...s.tenders].filter((x) => x.refNo === rec.refNo).sort((a, b) => a.id.localeCompare(b.id))[0];
  const addenda = s.addenda.filter((a) => a.tenderId === rec.id);
  const dates = [...rec.text.matchAll(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/g)].map((m) => new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).toISOString());
  const conflict = resolveDeadline(dates, addenda).conflict;
  const missing = [!rec.deadline && 'deadline', rec.type === 'grant' ? !rec.ceiling && 'ceiling' : !rec.value && 'value'].filter(Boolean) as string[];
  const eligible = !!org && isEligible(org.years, org.turnover, rec.minYears, rec.minTurnover);
  const evidence = s.evidence.filter((e) => e.orgId === rec.orgId);
  return (
    <Page title="Tenders and requirements">
      <Solves>requirements hidden in long mixed-language calls are found in seconds, each with its source sentence.</Solves>
      <Picker id={rec.id} onPick={pick} />
      {notice}
      <section className="panel grid gap-4">
        <h2>{rec.id}: {rec.title}</h2>
        {first.id !== rec.id && <p className="rounded bg-warn-tint p-2 text-warn">Same reference number as <Link to={`/app/tenders?id=${first.id}`}>{first.id}</Link>. This call was added twice.</p>}
        {conflict && <p className="rounded bg-warn-tint p-2 text-warn">The text gives two deadlines and there is no dated addendum. The earlier one is used and a person must confirm it (R10).</p>}
        {addenda.length > 0 && <p className="rounded bg-tint p-2">{addenda.length} addenda on file. The newest one sets the deadline (R10).</p>}
        {missing.length > 0 && <p className="rounded bg-warn-tint p-2 text-warn">{t('Missing')}: {missing.join(', ')}. The app does not guess it.</p>}
        <Fields items={[
          ['Reference', rec.refNo], ['Buyer', rec.buyer], ['Deadline', rec.deadline && <>{when(rec.deadline, s.lang)} <DeadlineTag t={rec} /></>],
          rec.type === 'grant' ? ['Ceiling', money(rec.ceiling)] : ['Value', money(rec.value)],
          ...(rec.type === 'grant' ? [] : [['Tender security', rec.value && rec.securityPercent ? `${money(securityAmount(rec.value, rec.securityPercent))} (${rec.securityPercent}%)` : null] as [string, ReactNode]]),
          ['Stage', <Tag>{rec.stage}</Tag>], ['Eligibility', <><Tag>{eligible ? 'Eligible' : 'Not eligible'}</Tag> <RuleLinks ids={['R4']} /></>]]} />
        <details><summary className="font-semibold text-brand">{t('Call text')}</summary><p className="mt-2 max-w-none whitespace-pre-wrap rounded bg-paper p-3">{rec.text}</p></details>
        <div className="flex flex-wrap gap-2">
          {shown('F1') && <button className="btn btn-main" onClick={() => say(extract(rec.id))}>{t('Extract requirements')}</button>}
          {shown('F1') && reqs.length > 0 && <button className="btn" disabled={!can(s.role, 'decide')} onClick={() => say(approveChecklist(rec.id))}>{t('Approve checklist')}</button>}
          {shown('F5') && ['New', 'Go/No-go'].includes(rec.stage) && <button className="btn" onClick={() => say(requestApproval('gonogo', rec.id))}>{t('Ask for go or no-go')}</button>}
          {can(s.role, 'settings') && (sure === rec.id
            ? <button className="btn btn-stop" onClick={() => { say(deleteTender(rec.id)); pick(s.tenders.find((x) => x.id !== rec.id)?.id ?? ''); }}>{t('Confirm: delete record and text')}</button>
            : <button className="btn btn-stop" onClick={() => setSure(rec.id)}>{t('Delete tender')}</button>)}
        </div>
      </section>
      <Block title="Compliance matrix">
        {reqs.length ? <><p>{reqs.length} requirements. <Tag>Rule engine</Tag> <Tag>AI suggestion</Tag></p>
          <Table label="Compliance matrix" min={820} head={['Source sentence', 'Type', 'Proof status', 'Proof', 'Rule']} rows={reqs.map((r) => [r.sentence, <Tag>{r.type}</Tag>, <Tag>{r.status}</Tag>,
            <select aria-label={`Proof for ${r.id}`} value={r.evidenceId ?? ''} disabled={r.kind !== 'other' || !can(s.role, 'create')} onChange={(e) => say(linkProof(r.id, e.target.value))}>
              <option value="">No proof linked</option>{r.evidenceId === org?.id && <option value={org?.id}>{org?.id}: organisation record</option>}{evidence.map((e) => <option key={e.id} value={e.id}>{e.id}: {e.title}</option>)}
            </select>, <RuleLinks ids={[r.ruleId]} />])} /></>
          : <p>No requirements yet for this record. {shown('F1') ? 'Click Extract requirements to read the call text.' : 'Extraction is not built in this version.'}</p>}
      </Block>
      {shown('F1') && <AddCall say={say} />}
    </Page>
  );
}

function SectionCard({ x, say }: { x: Section; say: (r: Result) => Result }) {
  const t = useT(), s = useStore();
  const [text, setText] = useState(x.text);
  const [why, setWhy] = useState('');
  return (
    <article className="panel grid gap-3" data-testid="section">
      <div className="flex flex-wrap items-center gap-2"><h3>{x.heading}</h3><Tag>{x.status}</Tag></div>
      {x.declineReason && <p className="rounded bg-warn-tint p-2 text-warn">Declined: {x.declineReason}. Choose a new owner.</p>}
      <p className="text-sm">{t('Requirements')}: {x.requirementIds.join(', ') || 'none in this call'}<br />{t('Evidence')}: {x.evidenceIds.join(', ') || '[Information needed]'}</p>
      <label className="grid gap-1 text-sm font-semibold">Text of {x.heading}<textarea rows={6} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label className="grid max-w-xs gap-1 text-sm font-semibold">{t('Owner')}<select value={x.owner ?? ''} onChange={(e) => say(updateSection(x.id, { owner: e.target.value }, 'Assign section'))}>{!x.owner && <option value="">{t('Unassigned')}</option>}{OWNERS.map((o) => <option key={o}>{o}</option>)}</select></label>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={text === x.text} onClick={() => say(updateSection(x.id, { text }, 'Edit section'))}>{t('Save text')}</button>
        {x.status === 'Draft' && <button className="btn" onClick={() => say(updateSection(x.id, { status: 'In review' }, 'Send section to review'))}>{t('Send to review')}</button>}
        {x.status === 'In review' && <button className="btn btn-main" disabled={!can(s.role, 'decide')} onClick={() => say(updateSection(x.id, { status: 'Approved' }, 'Approve section'))}>{t('Approve')}</button>}
      </div>
      {x.owner && x.status !== 'Approved' && <div className="flex flex-wrap items-end gap-2"><label className="grid gap-1 text-sm">Reason for declining<input value={why} maxLength={200} onChange={(e) => setWhy(e.target.value)} /></label>
        <button className="btn btn-stop" onClick={() => { if (say(updateSection(x.id, { status: 'Unassigned', declineReason: why }, 'Decline section')).ok) setWhy(''); }}>{t('Decline')}</button></div>}
    </article>
  );
}

export function Drafts() {
  const s = useStore(), t = useT();
  const [rec, pick] = useRecord('TND-001');
  const [notice, say] = useNotice();
  const [gen, setGen] = useState(0);
  const [sure, setSure] = useState(false);
  if (!rec) return <Empty />;
  const secs = s.sections.filter((x) => x.tenderId === rec.id);
  const make = () => { if (secs.length && !sure) { setSure(true); return; } setSure(false); say(generateDraft(rec.id)); setGen((g) => g + 1); };
  return (
    <Page title="Proposal drafts" intro={s.lang === 'bn' ? 'প্রতিটি তথ্যের সাথে প্রমাণের আইডি থাকে। প্রমাণ না থাকলে [Information needed] লেখা হয়, কিছু বানানো হয় না।' : 'Each fact carries the ID of its evidence record. Where proof is missing the draft says [Information needed]; nothing is invented (R9).'}>
      <Solves>every section has an owner and links to its requirement and proof, which Word and WhatsApp cannot do.</Solves>
      <Picker id={rec.id} onPick={(v) => { setSure(false); pick(v); }} />
      {notice}
      <div className="flex flex-wrap gap-2">
        {shown('F2') && <button className="btn btn-main" onClick={make}>{t(sure ? 'Confirm: replace the current draft' : 'Generate draft')}</button>}
        {shown('F2') && shown('F5') && secs.length > 0 && <button className="btn" onClick={() => say(requestApproval('final', rec.id))}>{t('Ask for final approval')}</button>}
      </div>
      {secs.length ? <><p>{secs.length} sections. <Tag>Rule engine</Tag> <Tag>AI suggestion</Tag></p><div className="grid gap-4 xl:grid-cols-2">{secs.map((x) => <SectionCard key={`${x.id}-${gen}`} x={x} say={say} />)}</div></>
        : <p>No draft yet for {rec.id}. {shown('F2') ? 'Click Generate draft to create 5 sections from the call and the evidence records.' : 'Draft generation is not built in this version.'}</p>}
    </Page>
  );
}

function ResultPanel({ run, say }: { run: AiRun; say: (r: Result) => Result }) {
  const s = useStore(), t = useT();
  const live = s.runs.find((r) => r.id === run.id) ?? run;
  const [why, setWhy] = useState('');
  const { decision: d, intake: i } = live;
  const source = s.tenders.find((x) => x.id === live.recordId);
  return (
    <section className="panel grid gap-4 border-l-8 !border-l-brand" aria-label="Result" data-testid="result">
      <div className="flex flex-wrap gap-2"><Tag>AI suggestion</Tag><Tag>Rule engine</Tag><Tag>{d.status}</Tag>{i?.hoursLeft != null && isUrgent(i.hoursLeft) && <Tag>Urgent</Tag>}{d.output.needsHuman && d.status !== 'Needs a person' && <Tag>Needs a person</Tag>}</div>
      <h2>{s.lang === 'bn' ? d.bn.result : d.output.result}</h2>
      <p><strong>{t('Reason')}:</strong> {s.lang === 'bn' ? d.bn.reason : d.output.reason}</p>
      <p><strong>{t('Rules used')}:</strong> <RuleLinks ids={d.output.ruleIds} /></p>
      {i && <Fields items={[
        ['Deadline', i.deadline && `${when(i.deadline, s.lang)} (${i.hoursLeft} h)`],
        i.ceiling !== null && i.value === null ? ['Ceiling', money(i.ceiling)] : ['Value', money(i.value)],
        ['Tender security', i.value !== null && i.securityPercent !== null ? `${money(securityAmount(i.value, i.securityPercent))} (${i.securityPercent}%)` : 'Not in this message'],
        ['Papers', Object.keys(i.papers).length ? <>{Object.entries(i.papers).map(([k, v]) => <span key={k} className="mr-2">{t(k === 'trade' ? 'Trade licence' : k.toUpperCase())}: <Tag>{v}</Tag></span>)}</> : 'Not in this message'],
        ['Confidence', `${d.output.confidence.toFixed(2)} (threshold ${live.threshold})`], ['Missing', d.output.missing.join(', ') || 'none']]} />}
      <p className="text-sm text-soft">Reviewer: {live.review.verdict}. {live.review.notes.join(' ')}</p>
      {live.validation === 'Failed' && source && <p className="whitespace-pre-wrap rounded bg-paper p-3">{source.text}</p>}
      {d.output.needsHuman && live.human === 'Pending' && <p>An approval item was created. <Link to="/app/approvals">Open Approvals</Link></p>}
      {live.human.startsWith('Over') ? <p className="font-semibold">{live.human}</p> : can(s.role, 'decide') && <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">Reason for override<input value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} /></label>
        <button className="btn" onClick={() => say(override(live.id, why))}>{t('Override')}</button></div>}
      <details><summary className="text-sm text-brand">Output as JSON</summary><pre className="mt-2 overflow-x-auto rounded bg-paper p-3 text-xs">{JSON.stringify(d.output, null, 2)}</pre></details>
    </section>
  );
}

export function Analyse() {
  const s = useStore(), t = useT();
  const [q] = useSearchParams();
  const start = s.messages.find((m) => m.id === q.get('sample'));
  const [sample, setSample] = useState(start?.id ?? '');
  const [text, setText] = useState(start?.text ?? '');
  const [rec, setRec] = useState(start?.tenderId ?? '');
  const [run, setRun] = useState<AiRun | null>(null);
  const [notice, say] = useNotice();
  const choose = (id: string) => { const m = s.messages.find((x) => x.id === id); setSample(id); setText(m?.text ?? ''); setRec(m?.tenderId ?? ''); setRun(null); };
  return (
    <Page title="Analyse a message" intro={s.lang === 'bn' ? 'দলের বার্তা লিখুন বা নমুনা বাছুন। লেখাকে শুধু তথ্য হিসেবে ধরা হয়, নির্দেশ হিসেবে নয়।' : 'Paste a team message or choose a sample. The text is treated as data only. Instructions inside it are ignored.'}>
      <Solves>messy Bangla, English and Banglish messages become clear fields, a reason and a rule.</Solves>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">{t('Sample message')}<select value={sample} onChange={(e) => choose(e.target.value)}><option value="">Write my own</option>{s.messages.map((m) => <option key={m.id} value={m.id}>Sample {m.id.slice(4)} ({m.language}, {m.tenderId})</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">{t('Record')}<select value={rec} onChange={(e) => setRec(e.target.value)}><option value="">No record</option>{s.tenders.map((x) => <option key={x.id} value={x.id}>{x.id}: {x.title}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold md:col-span-2">{t('Message text')}<textarea rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /><span className="font-normal text-soft">{text.length} / 2,000</span></label>
      </div>
      {shown('F3') ? <button className="btn btn-main w-fit" onClick={() => { const r = analyse(text, rec || null); if (r.run) { setRun(r.run); say({ ok: true, message: 'Analysed.' }); } else { setRun(null); say(r); } }}>{t('Analyse')}</button> : <p>Message analysis is not built in this version.</p>}
      {notice}
      {run && <ResultPanel key={run.id} run={run} say={say} />}
    </Page>
  );
}

export function ReadinessPage() {
  const s = useStore(), t = useT();
  const [rec, pick] = useRecord('TND-002');
  const [doneFor, setDone] = useState('');
  const [notice, say] = useNotice();
  if (!rec) return <Empty />;
  const r = tenderReadiness(rec, s.requirements, s.sections, s.evidence, new Date());
  const late = isLate(rec.deadline, new Date());
  return (
    <Page title="Readiness and tracker" intro={s.lang === 'bn' ? 'স্কোর একটি সাধারণ সূত্রে হিসাব হয় (R7), এআই দিয়ে নয়। "প্রস্তুত" হতে ৮৫ বা বেশি এবং কোনো আবশ্যক ঘাটতি থাকা চলবে না।' : 'The score is plain arithmetic from rule R7, not an AI guess. Ready needs 85 or more and no mandatory gap.'}>
      <Solves>a missing paper or date is seen before it can reject the whole bid.</Solves>
      <Picker id={rec.id} onPick={pick} />
      <div className="flex flex-wrap gap-2">
        {shown('F4') ? <button className="btn btn-main" onClick={() => { const x = say(calculate(rec.id)); setDone(x.ok ? rec.id : ''); }}>{t('Calculate')}</button> : <p>The readiness score is not built in this version.</p>}
        {shown('F4') && shown('F5') && <button className="btn" onClick={() => say(requestApproval('submitted', rec.id))}>{t('Ask to record as Submitted')}</button>}
      </div>
      {notice}
      {doneFor === rec.id && <section className="panel grid gap-4" data-testid="score">
        <div className="flex flex-wrap items-center gap-4"><strong className="text-5xl text-brand">{r.score}%</strong><Tag>{r.ready && !late ? 'Ready' : 'Not ready'}</Tag>{late && rec.stage !== 'Submitted' && <Tag>Blocked</Tag>}</div>
        <p className="text-lg font-semibold">{r.a} + {r.b} + {r.c}</p>
        <Table label="Score breakdown" min={420} head={['Part', 'Count', 'Points']} rows={[
          ['Mandatory requirements met', `${r.met} / ${r.total}`, `${r.a} / 50`], ['Sections approved', `${r.approved} / ${r.sections}`, `${r.b} / 30`], ['Valid papers', `${r.valid} / ${r.papers}`, `${r.c} / 20`]]} />
        <Fields items={[['Mandatory gaps', String(r.gaps)], ['Internal cut-off', rec.deadline && when(cutOff(rec.deadline).toISOString(), s.lang)], ['Stage', <Tag>{rec.stage}</Tag>], ['Rules used', <RuleLinks ids={['R7', 'R2']} />]]} />
        {r.gapList.length > 0 && <ul className="prose-list">{r.gapList.map((g) => <li key={g.id}>{g.sentence} <Tag>{g.status}</Tag></li>)}</ul>}
        {r.total === 0 && <p>No requirements are extracted yet, so this score is not complete. <Link to={`/app/tenders?id=${rec.id}`}>Extract them first</Link>.</p>}
      </section>}
      <Block title="Tracker">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{STAGES.map((st) => <section key={st} className="border-t-4 border-brand bg-white p-3"><h3>{t(st)}</h3><ul className="grid gap-2 pt-2 text-sm">
          {s.tenders.filter((x) => x.stage === st).map((x) => <li key={x.id}><Link to={`/app/readiness?id=${x.id}`}>{x.id}</Link> {x.title} <DeadlineTag t={x} /></li>)}
          {!s.tenders.some((x) => x.stage === st) && <li className="text-soft">No bid at this stage.</li>}</ul></section>)}</div>
      </Block>
    </Page>
  );
}

export function Approvals() {
  const s = useStore(), t = useT();
  const [open, setOpen] = useState('');
  const [note, setNote] = useState('');
  const [notice, say] = useNotice();
  const items = [...s.approvals].sort((a, b) => Number(b.status === 'Pending') - Number(a.status === 'Pending') || b.createdAt.localeCompare(a.createdAt));
  const act = (id: string, st: 'Approved' | 'Rejected') => { if (say(decide(id, st, note)).ok) setNote(''); };
  return (
    <Page title="Approvals by a person" intro={s.lang === 'bn' ? 'এআই শুধু পরামর্শ দেয়। অংশগ্রহণ, চূড়ান্ত খসড়া ও জমার রেকর্ড একজন মানুষ অনুমোদন করেন।' : 'The AI only suggests. A person approves the go or no-go decision, the final draft and the record of submission. The app never submits a bid or contacts a buyer.'}>
      <Solves>nothing important happens without a named person, a time and a reason.</Solves>
      {notice}
      {!items.length && <p>Nothing is waiting. New items appear when an answer is urgent, unclear or incomplete.</p>}
      <ul className="grid gap-3">{items.map((a) => <li key={a.id} className="panel grid gap-3" data-testid="approval">
        <button className="flex min-h-11 w-full flex-wrap items-center gap-2 text-left cursor-pointer" aria-expanded={open === a.id} onClick={() => { setOpen(open === a.id ? '' : a.id); setNote(''); }}><strong>{a.title[s.lang]}</strong><Tag>{a.status}</Tag><span className="text-sm text-soft">{when(a.createdAt, s.lang)}</span></button>
        {open === a.id && <div className="grid gap-3">
          <p>{a.reason[s.lang]}</p>{a.note && <p>Note: {a.note}</p>}{a.tenderId && <Link className="w-fit" to={`/app/tenders?id=${a.tenderId}`}>Open {a.tenderId}</Link>}
          {a.status === 'Pending' && shown('F5') && <><label className="grid max-w-md gap-1 text-sm">Reason (needed to reject)<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
            <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={!can(s.role, 'decide')} onClick={() => act(a.id, 'Approved')}>{t('Approve')}</button><button className="btn btn-stop" disabled={!can(s.role, 'decide')} onClick={() => act(a.id, 'Rejected')}>{t('Reject')}</button></div>
            {!can(s.role, 'decide') && <p className="text-sm text-soft">Only an Approver or Admin can decide. Switch the role in the header to try it.</p>}</>}
        </div>}
      </li>)}</ul>
    </Page>
  );
}
