import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AGENTS } from '../ai/agents';
import { PROMISE } from '../data/business';
import { CLAIMS } from '../data/claims';
import { MAIN_TABLES } from '../data/seed';
import { can, enterAs, PERMISSIONS, resetDemo, useStore, type Permission } from '../store';
import { ROLES } from '../types';
import { Block, download, List, Page, Table, Tag, useNotice, useT } from '../ui';

function useEnter() {
  const go = useNavigate();
  return { user: () => { enterAs('User'); go('/app/tenders?id=TND-002'); }, admin: () => { enterAs('Admin'); go('/admin'); } };
}

export function Landing() {
  const enter = useEnter(), t = useT(), { lang } = useStore();
  return (
    <div className="grid gap-12 pt-2">
      <section className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="grid gap-5">
          <h1 className="!text-4xl md:!text-5xl">{lang === 'bn' ? 'একটি কাগজের জন্য আর বিড হারাবেন না' : 'Never lose a bid to one missing paper'}</h1>
          <p className="text-lg">{PROMISE.en}</p>
          <p className="text-lg" lang="bn">{PROMISE.bn}</p>
          <div className="flex flex-wrap gap-3"><button className="btn btn-main" onClick={enter.user}>{t('Try as user')}</button><button className="btn" onClick={enter.admin}>{t('Try as admin')}</button></div>
          <p className="text-sm text-soft">Free demo with synthetic data. No login. 30 minutes is our target, not a measured customer result. <Link to="/app">{t('Back to app')}</Link></p>
        </div>
        <figure className="panel grid gap-3 !p-5">
          <figcaption className="text-sm text-soft">What goes in: a message to the bid team</figcaption>
          <blockquote className="border-l-4 border-warn pl-3 text-lg">Deadline ar 3 din baki, value 50 lakh, 2% security lagbe, kintu trade licence er meyad sesh</blockquote>
          <p className="text-sm text-soft">What comes out, with the rule behind each line</p>
          <ul className="grid divide-y divide-line">
            {[['72 hours left', 'Urgent', 'R2'], ['Trade licence', 'Expired', 'R5'], ['Security needed: BDT 100,000', 'Gap', 'R6']].map(([a, b, c]) => <li key={c} className="flex flex-wrap items-center gap-2 py-2"><span className="mr-auto">{a}</span><Tag>{b}</Tag><strong>{c}</strong></li>)}
          </ul>
          <p className="font-bold text-alert">Not ready. A person must decide.</p>
        </figure>
      </section>
      <Block title="Made for small bid teams">
        <p>One to three people often handle several bids beside other work. They read long calls by hand and track proof in Word, Excel and WhatsApp. We assume a 60-page call takes about 6 hours, and about 1 bid in 5 has a missing paper.</p>
        <ol className="grid gap-4 md:grid-cols-4">
          {[['Add the call', 'Paste the text or load a .txt file, in Bangla, English or Banglish.'], ['Check the list', 'Each requirement appears with its source sentence and proof status.'], ['Write together', 'Five draft sections, each with an owner and evidence IDs.'], ['Approve', 'A person checks the score and makes each important decision.']].map(([a, b], i) => <li key={a} className="border-t-4 border-brand pt-3"><h3>{i + 1}. {a}</h3><p>{b}</p></li>)}
        </ol>
      </Block>
      <Block title="What it will never do">
        <List items={['Submit a bid or contact a buyer by itself.', 'Invent experience, prices or certificates. Missing proof is written as [Information needed].', 'Call a bid Ready while a mandatory requirement has a gap.']} />
        <p>Read the <Link to="/features">numbered feature claims</Link>, the <Link to="/security">security controls</Link> or the <Link to="/pitchdeck">launch kit</Link>.</p>
      </Block>
    </div>
  );
}

export function FeaturesPage() {
  return (
    <Page title="Feature claims" intro="Eight claims you can check yourself. Open the screen, do the action and compare the result. A claim is marked Working only after its automated test passed.">
      <ol className="grid gap-4">{CLAIMS.map((c) => <li key={c.id} className="panel grid gap-2">
        <div className="flex flex-wrap items-center gap-3"><h2>{c.id}. {c.title}</h2><Tag>{c.status}</Tag></div>
        <p><strong>Where:</strong> <Link to={c.link}>{c.where}</Link></p><p><strong>Do:</strong> {c.action}</p><p><strong>See:</strong> {c.expect}</p></li>)}</ol>
    </Page>
  );
}

export function DemoUser() {
  const enter = useEnter(), t = useT();
  return (
    <Page title="Try as a sample user" intro="You enter as a bid officer at an invented firm. A 5-step tour opens a sample tender, analyses a team message, explains the reason and rule, and shows where a person decides. You can skip the tour at any step.">
      <button className="btn btn-main w-fit" onClick={enter.user}>{t('Try as user')}</button>
      <Block title="What this role can do"><List items={['Read every record, rule and log.', 'Add a call, extract requirements, create a draft and analyse messages.', 'Send work for approval. Only an Approver or Admin can decide.']} /></Block>
    </Page>
  );
}
export function DemoAdmin() {
  const enter = useEnter(), t = useT();
  return (
    <Page title="Try as a sample admin" intro="You enter with full rights and land on the Admin page. See the pending items, decide one, change the approval threshold, then find both actions in the audit log.">
      <button className="btn btn-main w-fit" onClick={enter.admin}>{t('Try as admin')}</button>
      <Block title="What this role can do"><List items={['Everything a user and an approver can do.', 'Change the approval threshold and switch features or rules on and off.', 'Delete a record with its raw text, and reset the demo data.']} /></Block>
    </Page>
  );
}

function Flow({ steps }: { steps: [string, string][] }) {
  return <ol className="grid gap-2 md:grid-flow-col md:auto-cols-fr">{steps.map(([a, b], i) => <li key={a} className="border-l-4 border-brand bg-white p-3 md:border-l-0 md:border-t-4"><strong>{i + 1}. {a}</strong><p className="text-sm">{b}</p></li>)}</ol>;
}

export function DataPage() {
  const s = useStore(), t = useT();
  const [notice, say] = useNotice();
  const tables: [string, string, string, unknown[]][] = [
    ['tenders', 'id, refNo, title, buyer, type, orgId, text, value, ceiling, securityPercent, minYears, minTurnover, receivedAt, deadline, stage, checklistApprovedAt', 'belongs to one organisation', s.tenders],
    ['organisations', 'id, name, years, turnover, phone', 'has many evidence records', s.organisations],
    ['evidence', 'id, orgId, kind, title, amount, validUntil', 'belongs to one organisation', s.evidence],
    ['addenda', 'id, tenderId, date, field, newValue', 'belongs to one tender', s.addenda],
    ['messages', 'id, tenderId, text, language', 'belongs to one tender', s.messages],
    ['approvals', 'id, kind, tenderId, runId, title, reason, status, createdAt, note', 'belongs to a tender or AI run', s.approvals],
    ['requirements', 'id, tenderId, sentence, type, kind, status, evidenceId, ruleId', 'links a tender to evidence', s.requirements],
    ['sections', 'id, tenderId, heading, text, owner, status, requirementIds, evidenceIds', 'links a tender to requirements and evidence', s.sections],
    ['rules', 'id, title, text, formula, category, keywords, version, enabled, source', 'cited by AI runs', s.rules],
    ['ai_runs', 'id, at, recordId, inputSummary, intake, decision, review, validation, human', 'made from one input', s.runs],
    ['audit_logs', 'id, at, actor, role, action, target, before, after', 'one row for each action', s.audit],
    ['settings', 'threshold, features', 'one record', [s.settings]],
  ];
  const cell = (v: unknown) => {
    let x = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t]/.test(x)) x = `'${x}`; // stops a spreadsheet from running a cell as a formula
    return `"${x.replace(/"/g, '""')}"`;
  };
  const exportCsv = (name: string, rows: unknown[]) => {
    if (!rows.length) { say({ ok: false, message: `${name} has no rows to export.` }); return; }
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r as object)))];
    download(`tenderbondhu-${name}.csv`, [keys.join(','), ...rows.map((r) => keys.map((k) => cell((r as Record<string, unknown>)[k])).join(','))].join('\r\n'));
    say({ ok: true, message: `${name} exported.` });
  };
  const count = MAIN_TABLES.reduce((n, k) => n + s[k].length, 0);
  return (
    <Page title="Data and privacy" intro="All data here is synthetic and was created for this demo. Names are invented and phone numbers are clearly fake. Nothing you type leaves this browser.">
      {notice}
      <Block title="Table dictionary">
        <p>The demo starts with 30 records across six main tables: tenders, organisations, evidence, addenda, messages and approvals. This browser now holds {count}. Requirement and section rows for TND-002 are built from those records.</p>
        <Table label="Table dictionary" min={900} head={['Table', 'Fields', 'Relationship', 'Rows', 'Source', 'Export']} rows={tables.map(([n, f, rel, rows]) => [<strong>{n}</strong>, f, rel, rows.length, 'Synthetic, created for this demo', <button className="btn" aria-label={`Export ${n} as CSV`} onClick={() => exportCsv(n, rows)}>CSV</button>])} />
      </Block>
      <Block title="Relationship diagram">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Relationship diagram"><svg viewBox="0 0 760 250" className="min-w-[640px] rounded border border-line bg-white" role="img" aria-label="Organisations own evidence and tenders. Tenders have requirements, sections, messages, addenda and approvals. Requirements link to evidence.">
          {[[150, 50, 250, 50], [390, 50, 490, 50], [320, 72, 320, 178], [390, 65, 490, 125], [390, 72, 490, 190], [80, 72, 80, 178], [150, 200, 250, 200]].map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke="#4a5b56" strokeWidth="1.5" />)}
          {[['organisations', 10, 28], ['tenders', 250, 28], ['messages, addenda', 490, 28], ['approvals, ai_runs', 490, 105], ['sections', 490, 178], ['evidence', 10, 178], ['requirements', 250, 178]].map(([n, x, y]) => <g key={n as string}><rect x={x as number} y={y as number} width="150" height="44" rx="5" fill="#e1efe9" stroke="#0f5c4d" /><text x={(x as number) + 75} y={(y as number) + 27} textAnchor="middle" fontSize="14" fill="#14231f">{n}</text></g>)}
        </svg></div>
      </Block>
      <Block title="From input to decision"><Flow steps={[['Text', 'A call or message is typed, pasted or loaded.'], ['Fields', 'Agent A finds dates, money and papers.'], ['Rules', 'Up to 3 enabled rules are chosen.'], ['Decision', 'Agent B calculates and cites its rules.'], ['Person', 'A person approves, rejects or overrides.'], ['Log', 'The run and the decision are stored.']]} /></Block>
      <Block title="Consent, storage and deletion">
        <List items={['Consent: enter only text that you have the right to use. Do not enter real personal data in this demo.', 'Location: demo data stays in this browser. Production data stays in the user\'s country or the nearest lawful region.', 'Retention: demo data stays until you reset it. The production default is 24 months, then deletion (assumption).', 'Deletion: deleting a tender on its page removes its raw text, messages, requirements and draft.', 'Blocked storage: the app keeps working, but changes are lost when the page closes.']} />
        <button className="btn btn-stop w-fit" disabled={!can(s.role, 'reset')} onClick={() => say(resetDemo())}>{t('Reset demo data')}</button>
      </Block>
    </Page>
  );
}

export function SecurityPage() {
  const names: Record<Permission, string> = { read: 'Read records and logs', create: 'Create and edit', analyse: 'Run the AI', decide: 'Approve, reject, override', settings: 'Change settings, delete records', reset: 'Reset demo data' };
  return (
    <Page title="Security and roles" intro="This demo uses sample roles in the browser, so a skilled visitor could change them. A production version must enforce the same table on a server.">
      <Block title="Permission table">
        <p>One shared function checks this table before every action, not only when a button is hidden. A visitor starts as Admin so that every claim can be tried at once.</p>
        <Table label="Permission table" min={560} head={['Action', ...ROLES]} rows={(Object.keys(PERMISSIONS) as Permission[]).map((p) => [names[p], ...ROLES.map((r) => (can(r, p) ? 'Yes' : 'No'))])} />
      </Block>
      <div className="grid gap-6 md:grid-cols-2">
        <Block title="Controls that exist now"><List items={['Zod checks every form, and every AI answer before it is shown.', 'Length limits: 2,000 characters for a message and 150,000 for a call.', 'React escapes all output. The app never inserts raw HTML.', 'No secrets, keys, accounts or server exist in this version.', 'Response headers: X-Content-Type-Options, Referrer-Policy and Permissions-Policy.', 'CSV export blocks spreadsheet formulas.']} /></Block>
        <Block title="Planned for production"><List items={['Sign-in with two-step verification, and roles enforced on a server.', 'Encryption at rest, with separate storage for each organisation.', 'A write-once audit log kept outside the app.', 'Rate limits, a content security policy and monitoring alerts.', 'Daily backups with a tested restore.', 'An independent security review before the first real customer.']} /></Block>
      </div>
      <Block title="Main threats and responses"><Table label="Threats" min={620} head={['Threat', 'Response']} rows={[
        ['Instructions hidden inside a call or message', 'Text is handled as data. The reviewer lowers confidence and sends the case to a person.'],
        ['A wrong answer is trusted', 'Reason, rule ID and confidence are shown. A person decides high-impact steps.'],
        ['A person acts beyond their role', 'The shared permission check blocks the action in the demo. A server check is planned.'],
        ['Script injection through pasted text', 'Output is escaped and raw HTML is never used.'],
        ['Data left on a shared computer', 'Reset clears the browser storage. Sign-out and expiry are planned.'],
        ['An outdated legal rule', 'Each rule has a version and source. A review every 3 months is planned.']]} /></Block>
    </Page>
  );
}

export function Architecture() {
  return (
    <Page title="Architecture and agents" intro="TenderBondhu is a static web app. The interface, rules, agents and sample data load once and run in the browser. There is no server, database or language model in this version.">
      <Block title="System diagram"><Flow steps={[['Vercel', 'Serves static files with security headers.'], ['React app', 'Pages, roles and both languages.'], ['Store', 'One permission check, then validation and the audit log.'], ['Orchestrator', 'Runs three agents once each, in order.'], ['Browser storage', 'Keeps records, settings and up to 500 log entries.']]} /></Block>
      <Block title="Agents, tools and limits">
        <Table label="Agents" min={820} head={['Agent', 'Instruction', 'Tools', 'Limits', 'Output']} rows={AGENTS.map((a) => [<strong>{a.name}</strong>, a.instruction, a.tools, a.limits, a.output])} />
        <p>Shared limits: one retry, 2,000 input characters and no loops between agents. If the checks fail twice, the source record is shown with "Needs a person" and an approval item is created.</p>
      </Block>
      <Block title="Main data flow"><Flow steps={[['Input', 'Text plus a record ID.'], ['Agent A', 'Fields and missing items.'], ['Retrieval', 'Rules scored by category and keywords; the top 3 pass.'], ['Agent B', 'Rules and arithmetic only.'], ['Agent C', 'Schema, rule and safety checks.'], ['Result', 'Shown, logged and sent to a person if needed.']]} /></Block>
      <Block title="Where simple rules are enough">
        <p>Dates, money, scores and requirement types use plain rules (R1 to R10). The text intake uses word patterns. Every answer is labelled "Rule engine". It is not a language model and it can miss wording that its patterns do not cover.</p>
        <p><Tag>Planned</Tag> A hosted language model could replace the engine by implementing the <code>AiEngine</code> interface (<code>intake</code> and <code>decide</code>). It would run behind a server that holds the key. The same schema, reviewer, approvals and tests would still apply.</p>
      </Block>
      <Block title="Assumptions"><List items={[
        'Reading one 60-page call by hand takes about 6 hours, and about 1 bid in 5 has a missing paper.',
        'The target of 30 minutes is measured from receivedAt to checklistApprovedAt. The dashboard shows the median of the sample records.',
        'The papers in the readiness score are trade licence, TIN, VAT, bank solvency and experience certificates.',
        'A date without a time means 17:00 local time.',
        'A tender needs a deadline and a value. A grant call needs a deadline and a ceiling.',
        'Overhead is limited to 10% of direct cost unless the call states another limit.',
        'Confidence is a fixed formula: it starts at 0.95 and drops for Banglish text, urgency, missing fields and conflicts. It is not a measured probability.',
        'Requirements that no paper can prove, such as delivery time, stay a gap until a person links proof.',
        'The 30 sample records are counted across six main tables. Requirement and section rows are derived from them.',
        'Production data is kept for 24 months. Legal clauses must be confirmed by counsel.']} /></Block>
      <Block title="Scaling plan"><List items={['Step 1 (planned): a server with sign-in, server-side roles and a database for each region.', 'Step 2 (planned): a queue that reads PDF and scanned calls outside the browser.', 'Step 3 (planned): a hosted language model behind AiEngine, tested on the same fixed cases before release.', 'Step 4 (planned): country packs. Each has a language file, currency, rule set and data region.']} /></Block>
      <Block title="Known limits"><p>The data is synthetic and the rule set is small. This is a rule engine rather than a language model, storage is browser only, and field professionals have not reviewed it yet.</p></Block>
    </Page>
  );
}

const Steps = ({ items, lang }: { items: ReactNode[]; lang?: string }) => <ol lang={lang} className="grid list-decimal gap-2 pl-6">{items.map((x, i) => <li key={i}>{x}</li>)}</ol>;
export function Docs() {
  return (
    <Page title="User guide and FAQ" intro="A short guide for bid officers, writers, approvers and admins, in English and Bangla. Each step matches a button in the app.">
      <div className="grid gap-8 md:grid-cols-2">
        <Block title="User guide in English"><Steps items={[<>Open <Link to="/app/tenders">Tenders</Link> and choose a record, or add a call by pasting its text.</>, 'Click Extract requirements. Check each source sentence and its proof status.', <>Open <Link to="/app/drafts">Drafts</Link> and click Generate draft. Replace every [Information needed] with a proven fact.</>, <>Open <Link to="/app/analyse">Analyse</Link> for a team message. Read the reason and click a rule ID.</>, <>Open <Link to="/app/readiness">Readiness</Link> and click Calculate. Close every mandatory gap.</>, 'Submit the bid yourself on the official portal, then ask to record it as Submitted.']} /></Block>
        <Block title="বাংলা নির্দেশিকা"><Steps lang="bn" items={['দরপত্র পাতা খুলে একটি রেকর্ড বাছুন, অথবা লেখা পেস্ট করে নতুন আহ্বান যোগ করুন।', '"শর্ত বের করুন" চাপুন। প্রতিটি উৎস বাক্য ও প্রমাণের অবস্থা দেখুন।', 'খসড়া পাতায় "খসড়া তৈরি করুন" চাপুন। যেখানে [Information needed] আছে, সেখানে প্রমাণসহ তথ্য দিন।', 'বিশ্লেষণ পাতায় দলের বার্তা দিন। কারণ পড়ুন ও নিয়মের আইডি চাপুন।', 'প্রস্তুতি পাতায় "হিসাব করুন" চাপুন। সব আবশ্যক ঘাটতি পূরণ করুন।', 'সরকারি পোর্টালে নিজে বিড জমা দিন, তারপর জমার রেকর্ডের জন্য অনুমোদন চান।']} /></Block>
      </div>
      <Block title="Admin guide"><Steps items={[<>Open <Link to="/admin">Admin</Link>, change the approval threshold and click Save. The next analysis uses the new value.</>, 'Turn a rule off to skip it. Turn it on again when the rule owner has checked it.', <>Open <Link to="/audit">Audit</Link> to see who did what. Run the AI tests after each rule change. The tests use the standard rules.</>, 'Use Reset demo data to return to the sample records.']} /></Block>
      <Block title="Words used"><Table label="Words used" min={560} head={['Term', 'বাংলা', 'Meaning']} rows={[
        ['RFP', 'প্রস্তাবের আহ্বান', 'Request for proposal'], ['Tender', 'দরপত্র', 'A priced offer'], ['Grant call', 'অনুদানের আহ্বান', 'An invitation to apply for funds'], ['Mandatory requirement', 'আবশ্যক শর্ত', 'Must be met or the bid can be rejected'], ['Tender security', 'দরপত্র জামানত', 'A money guarantee given with the bid'], ['Addendum', 'সংশোধনী', 'An official change to the call'], ['Eligibility', 'যোগ্যতা', 'The minimum a bidder must have'], ['Compliance matrix', 'শর্ত-প্রমাণ তালিকা', 'Each requirement with its proof']]} /></Block>
      <Block title="Questions">
        {[['Does the app submit my bid?', 'No. You submit on the official portal. The app only records that a person approved the record.'], ['Is this a language model?', 'No. It is a rule engine that runs in your browser. The same text and rules give the same answer.'], ['Can I load a PDF?', 'Not yet. Paste the text or load a .txt file. PDF and scan reading is planned.'], ['Does it work without internet?', 'A page that is already open keeps working on saved data and shows an Offline label. A new visit needs a connection.'], ['Is my text sent anywhere?', 'No. It stays in this browser. Please do not enter real personal data.']].map(([q, a]) => <details key={q} className="border-b border-line py-2"><summary className="font-semibold">{q}</summary><p className="pt-2">{a}</p></details>)}
      </Block>
    </Page>
  );
}
