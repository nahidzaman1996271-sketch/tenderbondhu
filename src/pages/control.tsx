import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BIAS_PAIRS, runBiasPairs, runTestCases, TEST_CASES, type BiasResult, type TestResult } from '../ai/testCases';
import { BUILD_CHECKS, UNFINISHED } from '../data/buildChecks';
import { CLAIMS, shown } from '../data/claims';
import { can, FEATURES, logTests, PERMISSIONS, resetDemo, saveSettings, toggleRule, useStore, type Feature } from '../store';
import { ROLES } from '../types';
import { Block, Page, RuleLinks, Table, Tag, useNotice, useT, when } from '../ui';

export function Admin() {
  const s = useStore(), t = useT();
  const [th, setTh] = useState(String(s.settings.threshold));
  const [features, setFeatures] = useState(s.settings.features);
  const [sure, setSure] = useState(false);
  const [notice, say] = useNotice();
  const isAdmin = can(s.role, 'settings');
  return (
    <Page title="Admin control" intro="Set how careful the AI must be, switch features and rules on or off, and reset the demo. Every change is written to the audit log.">
      {!isAdmin && <p className="rounded bg-warn-tint p-3 text-warn">You are viewing as {s.role}. Only the Admin role can change settings. Switch the role in the header.</p>}
      {notice}
      <div className="grid gap-6 lg:grid-cols-2">
        <Block title="Approval threshold">
          <form className="panel grid gap-3" onSubmit={(e) => { e.preventDefault(); say(th.trim() === '' ? { ok: false, message: 'The threshold must be between 0 and 1.' } : saveSettings(Number(th), features)); }}>
            <label className="grid gap-1 text-sm font-semibold">Approval threshold (0 to 1)<input type="number" min={0} max={1} step={0.01} value={th} onChange={(e) => setTh(e.target.value)} /></label>
            <p className="text-sm text-soft">An answer with lower confidence goes to a person. The default is 0.75.</p>
            <fieldset className="grid gap-2"><legend className="pb-1 text-sm font-semibold">Feature switches</legend>
              {(Object.keys(FEATURES) as Feature[]).map((k) => <label key={k} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={features[k]} onChange={(e) => setFeatures({ ...features, [k]: e.target.checked })} />{FEATURES[k]}</label>)}</fieldset>
            {shown('F8') && <button className="btn btn-main w-fit" disabled={!isAdmin}>{t('Save')}</button>}
          </form>
        </Block>
        <Block title="Pending items and usage">
          <div className="panel grid gap-3">
            <p><strong className="text-3xl">{s.approvals.filter((a) => a.status === 'Pending').length}</strong> items wait for a person. <Link to="/app/approvals">Decide now</Link></p>
            <p><strong className="text-3xl">{s.audit.filter((a) => a.action.startsWith('AI run')).length}</strong> AI runs in the saved log. Cost: none, because the rule engine runs in this browser.</p>
            <h3>Reset demo data</h3><p className="text-sm">This clears saved records, settings, language and the log in this browser.</p>
            {sure ? <div className="flex flex-wrap gap-2"><button className="btn btn-stop" onClick={() => { say(resetDemo()); setSure(false); setTh('0.75'); setFeatures({ extraction: true, drafting: true, analysis: true, readiness: true }); }}>{t('Confirm reset')}</button><button className="btn" onClick={() => setSure(false)}>{t('Keep data')}</button></div>
              : <button className="btn btn-stop w-fit" disabled={!can(s.role, 'reset')} onClick={() => setSure(true)}>{t('Reset demo data')}</button>}
          </div>
        </Block>
      </div>
      <Block title="Rules">
        <p>A rule that is off is skipped in the next analysis.</p>
        <Table label="Rules" min={760} head={['Rule', 'Text', 'Version', 'State', 'Switch']} rows={s.rules.map((r) => [<strong>{r.id} {r.title[s.lang]}</strong>, r.text[s.lang], r.version, <Tag>{r.enabled ? 'On' : 'Off'}</Tag>,
          <button className="btn" disabled={!isAdmin} aria-label={`Turn ${r.id} ${r.enabled ? 'off' : 'on'}`} onClick={() => say(toggleRule(r.id))}>{t(r.enabled ? 'Turn off' : 'Turn on')}</button>])} />
      </Block>
      <Block title="User roles"><Table label="User roles" min={480} head={['Sample user', 'Role', 'Can']} rows={ROLES.map((r) => [`Sample ${r.toLowerCase()}`, t(r), Object.entries(PERMISSIONS).filter(([, x]) => (x as readonly string[]).includes(r)).map(([k]) => k).join(', ')])} /></Block>
    </Page>
  );
}

const TABS = [['activity', 'Activity'], ['runs', 'AI runs'], ['tests', 'AI tests'], ['build', 'Build checks']] as const;

export function Audit() {
  const s = useStore(), t = useT();
  const [q, setQ] = useSearchParams();
  const tab = q.get('tab') ?? 'activity';
  const [find, setFind] = useState('');
  const [tests, setTests] = useState<TestResult[] | null>(null);
  const [bias, setBias] = useState<BiasResult[] | null>(null);
  const rows = s.audit.filter((a) => JSON.stringify(a).toLowerCase().includes(find.trim().toLowerCase()));
  const passed = tests?.filter((x) => x.pass).length ?? 0;
  const run = () => { const r = runTestCases(), b = runBiasPairs(); setTests(r); setBias(b); logTests(`${r.filter((x) => x.pass).length} of ${r.length} passed; ${b.filter((x) => x.match).length} of ${b.length} pairs match`); };
  return (
    <Page title="Audit and quality" intro="Every create, edit, AI run, approval, setting change and reset is listed here with its actor, role, time and values. The newest 500 entries stay in this browser.">
      <div role="tablist" aria-label="Audit views" className="flex flex-wrap gap-2">
        {TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`btn ${tab === k ? 'btn-main' : ''}`} onClick={() => setQ({ tab: k })}>{t(n)}</button>)}
      </div>
      {tab === 'activity' && <Block title="Activity">
        <label className="grid max-w-md gap-1 text-sm font-semibold">Search the log<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>
        {rows.length ? <Table label="Activity log" min={860} head={['Time', 'Actor', 'Role', 'Action', 'Target', 'Before', 'After']} rows={rows.map((a) => [when(a.at, s.lang), a.actor, t(a.role), a.action, a.target, a.before || '-', a.after || '-'])} />
          : <p>{s.audit.length ? 'No entry matches this search.' : 'The log is empty because nothing has been done in this browser yet. Approve an item or run an analysis, then come back.'}</p>}
      </Block>}
      {tab === 'runs' && <Block title="AI runs">
        {s.runs.length ? <Table label="AI runs" min={1000} head={['Time', 'Agents', 'Input summary', 'Rule', 'Output', 'Confidence', 'Validation', 'Human decision']} rows={s.runs.map((r) => [when(r.at, s.lang), `Intake, Decision, Reviewer (${r.review.verdict})`, r.inputSummary, <RuleLinks ids={r.decision.output.ruleIds} />, r.decision.output.result, `${r.decision.output.confidence} (threshold ${r.threshold})`, <Tag>{r.validation}</Tag>, r.human])} />
          : <p>No message has been analysed in this browser yet. <Link to="/app/analyse">Analyse a message</Link> to see its full record here.</p>}
      </Block>}
      {tab === 'tests' && <Block title="AI tests">
        <p>{TEST_CASES.length} fixed cases: 6 normal, 4 edge, 1 with no matching rule and 1 with hidden instructions. {BIAS_PAIRS.length} paired cases differ only in language or district. Results are calculated when you click.</p>
        {shown('F7') ? <button className="btn btn-main w-fit" onClick={run}>{t('Run tests')}</button> : <p>The AI quality check is not built in this version.</p>}
        {tests && <><p className="text-xl font-bold" role="status">Total: {passed} of {tests.length} passed</p>
          <Table label="AI test results" min={900} head={['Case', 'Group', 'Input', 'Expected', 'Actual', 'Result']} rows={tests.map((x) => [x.id, x.group, x.text, x.expected, x.actual, <Tag>{x.pass ? 'Pass' : 'Fail'}</Tag>])} /></>}
        {bias && <><h3>Bias check: {bias.filter((x) => x.match).length} of {bias.length} pairs match</h3>
          <Table label="Bias check" min={900} head={['Pair', 'Differs in', 'Text A', 'Text B', 'Answer A', 'Answer B', 'Result']} rows={bias.map((x) => [x.id, x.differs, x.a, x.b, x.actualA, x.actualB, <Tag>{x.match ? 'Match' : 'No match'}</Tag>])} /></>}
      </Block>}
      {tab === 'build' && <Block title="Build checks">
        <p>These results are copied from the commands that built this version. They are not calculated in your browser.</p>
        <Table label="Build checks" min={520} head={['Check', 'Result', 'Detail']} rows={BUILD_CHECKS.map((b) => [b.check, <Tag>{b.result}</Tag>, b.detail])} />
        <h3>Unfinished items</h3>
        {UNFINISHED.length + CLAIMS.filter((c) => c.status !== 'Working').length ? <ul className="prose-list">{UNFINISHED.map((u) => <li key={u}>{u}</li>)}{CLAIMS.filter((c) => c.status !== 'Working').map((c) => <li key={c.id}>{c.id} {c.title}: Not built</li>)}</ul> : <p>All eight feature claims are marked Working. Planned items are listed at <Link to="/architecture">Architecture</Link> and <Link to="/security">Security</Link>.</p>}
      </Block>}
    </Page>
  );
}
