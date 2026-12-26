import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import type { AiRun, Approval, AuditEntry, Lang, Requirement, Role, Rule, Section, Tender } from './types';
import { MAX_INPUT, ROLES, TenderSchema } from './types';
import { RULES } from './data/rules';
import { buildSeed, OWNERS, type Records } from './data/seed';
import { extractRequirements, isLate, PAPER_KINDS, tenderReadiness } from './lib/calc';
import { runAgents } from './ai/orchestrator';

export const FEATURES = { extraction: 'Requirement extraction', drafting: 'Draft generation', analysis: 'Message analysis', readiness: 'Readiness score' } as const;
export type Feature = keyof typeof FEATURES;
export interface State extends Records {
  v: 1; lang: Lang; role: Role; rules: Rule[]; runs: AiRun[]; audit: AuditEntry[]; tour: number | null; seq: number;
  settings: { threshold: number; features: Record<Feature, boolean> };
}

/** The single permission table. Every action below goes through guard(). */
export const PERMISSIONS = {
  read: ['Viewer', 'User', 'Approver', 'Admin'],
  create: ['User', 'Approver', 'Admin'],
  analyse: ['User', 'Approver', 'Admin'],
  decide: ['Approver', 'Admin'],
  settings: ['Admin'],
  reset: ['Admin'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;
export const can = (role: Role, p: Permission) => (PERMISSIONS[p] as readonly Role[]).includes(role);

const KEY = 'tenderbondhu.v1';
const fresh = (): State => ({
  v: 1, lang: 'en', role: 'Admin', rules: RULES.map((r) => ({ ...r })), runs: [], audit: [], tour: null, seq: 1,
  settings: { threshold: 0.75, features: { extraction: true, drafting: true, analysis: true, readiness: true } }, ...buildSeed(new Date()),
});

/** Sample dates are offsets from today, so a saved session gets fresh sample dates while a person's changes stay. */
function load(): State {
  const f = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return f;
    const s = JSON.parse(raw) as State;
    if (s.v !== 1 || !Array.isArray(s.tenders) || !Array.isArray(s.audit) || !(ROLES as readonly string[]).includes(s.role)) return f;
    return {
      ...f, ...s, tour: null, evidence: f.evidence, organisations: f.organisations, addenda: f.addenda,
      messages: f.messages.filter((m) => s.tenders.some((t) => t.id === m.tenderId)),
      rules: RULES.map((r) => ({ ...r, enabled: s.rules.find((x) => x.id === r.id)?.enabled ?? true, version: s.rules.find((x) => x.id === r.id)?.version ?? r.version })),
      tenders: s.tenders.map((t) => {
        const n = f.tenders.find((x) => x.id === t.id);
        return n ? { ...t, text: n.text, deadline: n.deadline, receivedAt: n.receivedAt, checklistApprovedAt: n.checklistApprovedAt ?? t.checklistApprovedAt } : t;
      }),
    };
  } catch { return f; } // storage blocked or damaged: start from sample data
}

let state = load();
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* keep working in memory */ }
  listeners.forEach((l) => l());
}
export const getState = () => state;
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, getState);

const entry = (action: string, target: string, before = '', after = ''): AuditEntry =>
  ({ id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString(), actor: `Sample ${state.role.toLowerCase()}`, role: state.role, action, target, before, after });
const log = (...a: Parameters<typeof entry>) => [entry(...a), ...state.audit].slice(0, 500);

export type Result = { ok: true; message: string; id?: string } | { ok: false; message: string; link?: string };
const fail = (message: string, link?: string): Result => ({ ok: false, message, link });
const done = (message: string, id?: string): Result => ({ ok: true, message, id });

/** Shared check used by every action, not only by hidden buttons. */
export function guard(p: Permission, feature?: Feature): string | null {
  if (!can(state.role, p)) return 'Your role does not allow this action.';
  if (feature && !state.settings.features[feature]) return 'An admin has switched this feature off.';
  return null;
}
const nextId = (p: string) => { const id = `${p}-${Date.now().toString(36)}${state.seq}`; state = { ...state, seq: state.seq + 1 }; return id; };
const tender = (id: string) => state.tenders.find((t) => t.id === id);

/* ---------- preferences ---------- */
export const setLang = (lang: Lang) => set({ lang });
export const setRole = (role: Role) => { const before = state.role; if (before !== role) set({ role, audit: log('Switch role', 'session', before, role) }); };
export const setTour = (tour: number | null) => set({ tour });
export function enterAs(role: 'User' | 'Admin') { setRole(role); set({ tour: role === 'User' ? 0 : null }); }

/* ---------- tenders ---------- */
const contextFor = (t: Tender | null) => ({
  rules: state.rules, now: new Date(), threshold: state.settings.threshold, tender: t,
  org: state.organisations.find((o) => o.id === t?.orgId) ?? null, evidence: state.evidence, addenda: state.addenda,
});

export const NewTenderSchema = TenderSchema.pick({ refNo: true, title: true, buyer: true, type: true, orgId: true, text: true });
export function addTender(input: z.infer<typeof NewTenderSchema>): Result {
  const no = guard('create'); if (no) return fail(no);
  const p = NewTenderSchema.safeParse(input);
  if (!p.success) return fail(`Check ${p.error.issues[0].path.join('.')}: ${p.error.issues[0].message}`);
  const dup = state.tenders.find((t) => t.refNo.toLowerCase() === p.data.refNo.toLowerCase());
  if (dup) return fail(`This reference number already exists as ${dup.id}.`, `/app/tenders?id=${dup.id}`);
  // Only the first 2,000 characters are read for the header fields.
  const i = runAgents(p.data.text, null, contextFor(null)).intake;
  const t: Tender = { ...p.data, id: nextId('TND'), value: i?.value ?? null, ceiling: i?.ceiling ?? null, securityPercent: i?.securityPercent ?? null, minYears: i?.minYears ?? null, minTurnover: i?.minTurnover ?? null, receivedAt: new Date().toISOString(), deadline: i?.deadline ?? null, stage: 'New', checklistApprovedAt: null };
  set({ tenders: [t, ...state.tenders], audit: log('Create tender', t.id, '', t.refNo) });
  return done('Tender added.', t.id);
}
/** Removes the record and every copy of its raw text. */
export function deleteTender(id: string): Result {
  const no = guard('settings'); if (no) return fail(no);
  const keep = <T extends { tenderId: string | null }>(xs: T[]) => xs.filter((x) => x.tenderId !== id);
  set({
    tenders: state.tenders.filter((t) => t.id !== id), requirements: keep(state.requirements), sections: keep(state.sections), messages: keep(state.messages), approvals: keep(state.approvals),
    runs: state.runs.map((r) => (r.recordId === id ? { ...r, inputSummary: '(deleted with its record)' } : r)), audit: log('Delete tender', id, 'record', 'deleted'),
  });
  return done('Tender deleted.');
}
export function extract(id: string): Result {
  const no = guard('analyse', 'extraction'); if (no) return fail(no);
  const t = tender(id); if (!t) return fail('Record not found.');
  const old = state.requirements.filter((r) => r.tenderId === id);
  const org = state.organisations.find((o) => o.id === t.orgId);
  const rows = extractRequirements(t, org, state.evidence, new Date()).map((r) => {
    const prev = old.find((o) => o.sentence === r.sentence);
    return prev && prev.kind === 'other' ? { ...r, status: prev.status, evidenceId: prev.evidenceId } : r; // keep a person's checks
  });
  set({ requirements: [...state.requirements.filter((r) => r.tenderId !== id), ...rows], audit: log('AI run: extract requirements', id, `${old.length} rows`, `${rows.length} rows, rule R1`) });
  return rows.length ? done(`${rows.length} requirements found.`) : fail('No requirement sentence was found. A person must read the call.');
}
export function linkProof(reqId: string, evidenceId: string): Result {
  const no = guard('create'); if (no) return fail(no);
  const r = state.requirements.find((x) => x.id === reqId); if (!r) return fail('Record not found.');
  const patch: Partial<Requirement> = evidenceId ? { evidenceId, status: 'Met' } : { evidenceId: null, status: 'Gap' };
  set({ requirements: state.requirements.map((x) => (x.id === reqId ? { ...x, ...patch } : x)), audit: log('Edit proof', reqId, r.evidenceId ?? 'none', evidenceId || 'none') });
  return done('Proof updated.');
}
export function approveChecklist(id: string): Result {
  const no = guard('decide'); if (no) return fail(no);
  if (!state.requirements.some((r) => r.tenderId === id)) return fail('Extract the requirements first.');
  set({ tenders: state.tenders.map((t) => (t.id === id ? { ...t, checklistApprovedAt: new Date().toISOString() } : t)), audit: log('Approve checklist', id, 'open', 'approved') });
  return done('Checklist approved.');
}

/* ---------- approvals ---------- */
const TITLES: Record<Approval['kind'], (id: string) => Approval['title']> = {
  analysis: (id) => ({ en: `Check the AI answer for ${id}`, bn: `${id} এর এআই উত্তর যাচাই করুন` }),
  gonogo: (id) => ({ en: `Go or no-go for ${id}`, bn: `${id} এ অংশ নেব কি না` }),
  final: (id) => ({ en: `Approve the final draft of ${id}`, bn: `${id} এর চূড়ান্ত খসড়া অনুমোদন` }),
  submitted: (id) => ({ en: `Record ${id} as Submitted`, bn: `${id} জমা হয়েছে বলে লিখুন` }),
};
export function requestApproval(kind: 'gonogo' | 'final' | 'submitted', id: string): Result {
  const no = guard('create'); if (no) return fail(no);
  const t = tender(id); if (!t) return fail('Record not found.');
  if (state.approvals.some((a) => a.kind === kind && a.tenderId === id && a.status === 'Pending')) return fail('This request is already waiting for a person.');
  const score = tenderReadiness(t, state.requirements, state.sections, state.evidence, new Date());
  if (kind === 'submitted' && isLate(t.deadline, new Date())) return fail('The deadline has passed. Submission is blocked (R3).');
  if (kind === 'final' && !score.ready) return fail('Not ready: the score must be 85 or more with no mandatory gap (R7).');
  if (kind === 'submitted' && t.stage !== 'Ready') return fail('Only a bid at stage Ready can be recorded as Submitted.');
  const a: Approval = { id: nextId('APR'), kind, tenderId: id, runId: null, title: TITLES[kind](id), status: 'Pending', createdAt: new Date().toISOString(), note: '',
    reason: { en: 'A person must make this decision.', bn: 'এই সিদ্ধান্ত একজন মানুষকে নিতে হবে।' } };
  set({ approvals: [a, ...state.approvals], audit: log('Request approval', a.id, '', a.title.en) });
  return done('Sent for approval.');
}
export function decide(id: string, status: 'Approved' | 'Rejected', note: string): Result {
  const no = guard('decide'); if (no) return fail(no);
  const a = state.approvals.find((x) => x.id === id); if (!a || a.status !== 'Pending') return fail('This item is already decided.');
  if (status === 'Rejected' && note.trim().length < 3) return fail('Write a reason before you reject or override.');
  const t = a.tenderId ? tender(a.tenderId) : undefined;
  let stage = t?.stage;
  if (t && status === 'Approved') {
    if (a.kind === 'submitted' && isLate(t.deadline, new Date())) return fail('The deadline has passed. Submission is blocked (R3).');
    if (a.kind === 'final' && !tenderReadiness(t, state.requirements, state.sections, state.evidence, new Date()).ready) return fail('Not ready: the score must be 85 or more with no mandatory gap (R7).');
    stage = { analysis: t.stage, gonogo: 'Drafting' as const, final: 'Ready' as const, submitted: 'Submitted' as const }[a.kind];
  }
  const clean = note.trim().slice(0, 300);
  set({
    approvals: state.approvals.map((x) => (x.id === id ? { ...x, status, note: clean } : x)),
    tenders: state.tenders.map((x) => (x.id === t?.id && stage ? { ...x, stage } : x)),
    runs: state.runs.map((r) => (r.id === a.runId ? { ...r, human: status + (clean ? `: ${clean}` : '') } : r)),
    audit: log(status === 'Approved' ? 'Approve' : 'Reject', `${a.id} (${a.title.en})`, 'Pending', status + (clean ? `: ${clean}` : '')),
  });
  return done(status);
}

/* ---------- AI analysis ---------- */
export function analyse(text: string, recordId: string | null): Result & { run?: AiRun } {
  const no = guard('analyse', 'analysis'); if (no) return fail(no);
  const p = z.string().trim().min(3, 'Write or choose a message first.').max(MAX_INPUT, 'Use at most 2,000 characters.').safeParse(text);
  if (!p.success) return fail(p.error.issues[0].message);
  const run: AiRun = { id: nextId('RUN'), ...runAgents(p.data, recordId, contextFor(recordId ? tender(recordId) ?? null : null)) };
  const o = run.decision.output;
  const label = recordId ?? 'a message';
  const approvals = o.needsHuman ? [{ id: nextId('APR'), kind: 'analysis' as const, tenderId: recordId, runId: run.id, title: TITLES.analysis(label), reason: { en: `${o.result}. ${o.reason}`, bn: `${run.decision.bn.result}। ${run.decision.bn.reason}` }, status: 'Pending' as const, createdAt: run.at, note: '' }, ...state.approvals] : state.approvals;
  set({ runs: [run, ...state.runs].slice(0, 100), approvals, audit: log('AI run: analyse message', label, run.id, `${o.result} (${o.confidence}, threshold ${run.threshold})`) });
  return { ...done('Analysed.'), run };
}
export function override(runId: string, reason: string): Result {
  const no = guard('decide'); if (no) return fail(no);
  if (reason.trim().length < 3) return fail('Write a reason before you reject or override.');
  const clean = reason.trim().slice(0, 300);
  set({ runs: state.runs.map((r) => (r.id === runId ? { ...r, human: `Overridden: ${clean}` } : r)), approvals: state.approvals.map((a) => (a.runId === runId && a.status === 'Pending' ? { ...a, status: 'Rejected' as const, note: clean } : a)), audit: log('Override AI answer', runId, 'AI suggestion', clean) });
  return done('Override saved.');
}

/* ---------- drafts ---------- */
const NEED = '[Information needed]';
export function generateDraft(id: string): Result {
  const no = guard('create', 'drafting'); if (no) return fail(no);
  const t = tender(id); if (!t) return fail('Record not found.');
  const now = new Date();
  const org = state.organisations.find((o) => o.id === t.orgId);
  const saved = state.requirements.filter((r) => r.tenderId === id);
  const reqs = saved.length ? saved : extractRequirements(t, org, state.evidence, now);
  if (!reqs.length) return fail('No requirement sentence was found. A person must read the call.');
  const pick = (f: (r: Requirement) => boolean) => reqs.filter(f);
  const proof = (r: Requirement) => {
    const e = r.status === 'Met' ? state.evidence.find((x) => x.id === r.evidenceId) : undefined;
    if (e) return `${e.title} (${e.id}).`;
    if (r.status === 'Met' && r.evidenceId === org?.id && org) return `Average yearly turnover is BDT ${org.turnover.toLocaleString('en-US')} (${org.id}).`;
    return NEED;
  };
  const body = (intro: string, rs: Requirement[]) => [intro, ...(rs.length ? rs.map((r) => `- Asked: "${r.sentence}" Answer: ${proof(r)}`) : [NEED])].join('\n');
  const papers = pick((r) => PAPER_KINDS.includes(r.kind) && r.kind !== 'experience');
  const profile = pick((r) => ['experience', 'turnover'].includes(r.kind) || /\bCV\b/.test(r.sentence));
  const money = pick((r) => r.kind === 'security');
  const tech = pick((r) => ![...papers, ...profile, ...money].includes(r));
  const parts: [string, string, Requirement[]][] = [
    ['Cover letter', `This is a draft reply from ${org?.name ?? NEED} (${org?.id ?? '-'}) to ${t.buyer} for "${t.title}", reference ${t.refNo}. A person must check it before use.`, reqs.filter((r) => r.type === 'Mandatory').slice(0, 1)],
    ['Company profile and experience', 'Company facts, each with its evidence record:', profile],
    ['Technical approach', 'How the work will meet each technical point:', tech],
    ['Compliance documents', 'Papers attached to this bid:', papers],
    ['Price and tender security', 'Price: [Information needed]. Tender security:', money],
  ];
  const sections: Section[] = parts.map(([heading, intro, rs], i) => ({
    id: `${id}-S${i + 1}`, tenderId: id, heading, text: body(intro, rs).slice(0, 5000), owner: OWNERS[i % OWNERS.length], status: 'Draft',
    requirementIds: rs.map((r) => r.id), evidenceIds: [...new Set(rs.flatMap((r) => (r.status === 'Met' && r.evidenceId ? [r.evidenceId] : [])))],
  }));
  set({ requirements: [...state.requirements.filter((r) => r.tenderId !== id), ...reqs], sections: [...state.sections.filter((s) => s.tenderId !== id), ...sections], audit: log('AI run: generate draft', id, '', '5 sections, rule R9') });
  return done('Draft created: 5 sections.');
}
export function updateSection(id: string, patch: Partial<Pick<Section, 'text' | 'owner' | 'status' | 'declineReason'>>, action: string): Result {
  const no = guard(patch.status === 'Approved' ? 'decide' : 'create'); if (no) return fail(no);
  const s = state.sections.find((x) => x.id === id); if (!s) return fail('Record not found.');
  if (patch.status === 'Unassigned' && (patch.declineReason ?? '').trim().length < 3) return fail('Write a reason for declining.');
  if (patch.status === 'Approved' && s.text.includes(NEED)) return fail('Add the missing information before approval (R9).');
  if (patch.text !== undefined && patch.text.length > 5000) return fail('Use at most 5,000 characters.');
  // Changed text loses its approval, so an approved section is always the text a person read.
  const next: Section = { ...s, ...patch, ...(patch.text !== undefined && patch.text !== s.text ? { status: 'Draft' as const } : {}), ...(patch.status === 'Unassigned' ? { owner: null } : {}), ...(patch.owner && s.status === 'Unassigned' ? { status: 'Draft' as const, declineReason: undefined } : {}) };
  set({ sections: state.sections.map((x) => (x.id === id ? next : x)), audit: log(action, id, `${s.status}, ${s.owner ?? 'unassigned'}`, `${next.status}, ${next.owner ?? 'unassigned'}${next.declineReason ? `: ${next.declineReason}` : ''}`) });
  return done('Saved.');
}
export function calculate(id: string): Result {
  const no = guard('analyse', 'readiness'); if (no) return fail(no);
  const t = tender(id); if (!t) return fail('Record not found.');
  const s = tenderReadiness(t, state.requirements, state.sections, state.evidence, new Date());
  set({ audit: log('Calculate readiness', id, '', `${s.score}%, ${s.gaps} mandatory gaps, rule R7`) });
  return done('Calculated.');
}

/* ---------- admin ---------- */
export function saveSettings(threshold: number, features: Record<Feature, boolean>): Result {
  const no = guard('settings'); if (no) return fail(no);
  const p = z.number().min(0).max(1).safeParse(threshold);
  if (!p.success) return fail('The threshold must be between 0 and 1.');
  const show = (x: State['settings']) => `threshold ${x.threshold}; off: ${Object.entries(x.features).filter(([, v]) => !v).map(([k]) => k).join(', ') || 'none'}`;
  const settings = { threshold: p.data, features };
  set({ settings, audit: log('Change settings', 'settings', show(state.settings), show(settings)) });
  return done('Saved');
}
export function toggleRule(id: string): Result {
  const no = guard('settings'); if (no) return fail(no);
  const r = state.rules.find((x) => x.id === id); if (!r) return fail('Record not found.');
  set({ rules: state.rules.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)), audit: log('Change rule', id, r.enabled ? 'on' : 'off', r.enabled ? 'off' : 'on') });
  return done('Saved');
}
export function logTests(summary: string) { set({ audit: log('Run AI tests', '12 cases', '', summary) }); }
export function resetDemo(force = false): Result {
  const no = force ? null : guard('reset'); if (no) return fail(no);
  const { lang, role } = state;
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  state = { ...fresh(), ...(force ? {} : { role }) };
  set({ audit: force ? [] : log('Reset demo data', 'all records', `language ${lang}`, 'sample data') });
  return done('Demo data was reset.');
}
