import { describe, expect, it } from 'vitest';
import { runAgents } from '../src/ai/orchestrator';
import { type Context, ruleEngine } from '../src/ai/agents';
import { runBiasPairs, runTestCases } from '../src/ai/testCases';
import { RULES } from '../src/data/rules';
import { buildSeed, MAIN_TABLES } from '../src/data/seed';
import { margin, revenue, YEARS } from '../src/data/business';
import { cutOff, extractRequirements, grantProblems, HOUR, isEligible, isLate, isUrgent, paperStatus, readiness, requirementType, resolveDeadline, securityAmount } from '../src/lib/calc';
import * as T from '../src/types';
import * as store from '../src/store';

const now = new Date();
const seed = buildSeed(now);
const ctx = (id: string | null, extra: Partial<Context> = {}): Context => {
  const tender = seed.tenders.find((t) => t.id === id) ?? null;
  return { rules: RULES, now, threshold: 0.75, tender, org: seed.organisations.find((o) => o.id === tender?.orgId) ?? null, evidence: seed.evidence, addenda: seed.addenda, ...extra };
};
const later = (h: number) => new Date(now.getTime() + h * HOUR).toISOString();
const SAMPLE2 = 'Deadline ar 3 din baki, value 50 lakh, 2% security lagbe, kintu trade licence er meyad sesh';

describe('rules R1 to R10', () => {
  it('R1 separates mandatory and optional', () => {
    expect(requirementType('ভ্যাট সনদ দিতে হবে।')).toBe('Mandatory');
    expect(requirementType('CV lagbe')).toBe('Mandatory');
    expect(requirementType('It should work offline.')).toBe('Optional');
    expect(requirementType('The office opens in May.')).toBeNull();
  });
  it('R2 cut-off is 48 hours earlier and 72 hours is urgent', () => {
    expect(new Date(later(72)).getTime() - cutOff(later(72)).getTime()).toBe(48 * HOUR);
    expect([isUrgent(72), isUrgent(73)]).toEqual([true, false]);
  });
  it('R3 blocks a late bid', () => {
    expect([isLate(later(-1), now), isLate(later(1), now)]).toEqual([true, false]);
    expect(store.requestApproval('submitted', 'TND-007')).toMatchObject({ ok: false, message: expect.stringContaining('R3') });
  });
  it('R4 needs both years and turnover', () => {
    expect([isEligible(5, 10, 5, 10), isEligible(4, 10, 5, 10), isEligible(5, 9, 5, 10)]).toEqual([true, false, false]);
  });
  it('R5 checks the date of the deadline', () => {
    expect([paperStatus(later(10), later(9), now), paperStatus(later(10), later(11), now)]).toEqual(['Valid', 'Expired']);
  });
  it('R6 example', () => expect(securityAmount(5_000_000, 2)).toBe(100_000));
  it('R7 example and the gap rule', () => {
    expect(readiness(8, 10, 3, 5, 4, 5)).toMatchObject({ a: 40, b: 18, c: 16, score: 74, gaps: 2, ready: false });
    expect(readiness(9, 10, 5, 5, 5, 5)).toMatchObject({ score: 95, ready: false });
    expect(readiness(10, 10, 5, 5, 5, 5).ready).toBe(true);
  });
  it('R8 ceiling and overhead', () => expect(grantProblems(11, 10, 12)).toEqual({ overCeiling: true, overOverhead: true }));
  it('R9 draft never invents proof', () => {
    store.generateDraft('TND-001');
    const s = store.getState().sections.filter((x) => x.tenderId === 'TND-001');
    expect(s).toHaveLength(5);
    expect(s.some((x) => x.text.includes('[Information needed]'))).toBe(true);
    s.forEach((x) => x.evidenceIds.forEach((e) => expect(x.text).toContain(e)));
  });
  it('R10 newest addendum wins, otherwise the earliest date', () => {
    expect(resolveDeadline([later(5)], seed.addenda).deadline).toBe(seed.addenda[1].newValue);
    expect(resolveDeadline([later(9), later(5)], [])).toEqual({ deadline: later(5), conflict: true, addendumUsed: false });
  });
});

describe('exceptions E1 to E5', () => {
  it('E1 names a missing field', () => {
    const o = runAgents('Overhead is 14%.', 'TND-003', ctx('TND-003')).decision.output;
    expect(o.missing).toEqual(['deadline', 'ceiling']);
    expect(o.needsHuman).toBe(true);
  });
  it('E2 two deadlines use the earlier one and ask a person', () => {
    const r = runAgents(seed.messages[2].text, 'TND-004', ctx('TND-004'));
    expect(r.intake).toMatchObject({ conflict: true, hoursLeft: 216 });
    expect(r.decision.output).toMatchObject({ needsHuman: true, ruleIds: expect.arrayContaining(['R10']) });
  });
  it('E3 the same call is not added twice', () => {
    const r = store.addTender({ refNo: 'pdm/it/rfp/014', title: 'Copy', buyer: 'Demo', type: 'RFP', orgId: 'ORG-2', text: 'A long enough text for a call.' });
    expect(r).toMatchObject({ ok: false, link: '/app/tenders?id=TND-001' });
  });
  it('E4 an urgent answer makes an approval item', () => {
    const n = store.getState().approvals.length;
    store.analyse(SAMPLE2, 'TND-002');
    expect(store.getState().approvals).toHaveLength(n + 1);
  });
  it('E5 a declined section needs a reason and becomes unassigned', () => {
    expect(store.updateSection('TND-002-S4', { status: 'Unassigned', declineReason: '' }, 'x').ok).toBe(false);
    store.updateSection('TND-002-S4', { status: 'Unassigned', declineReason: 'No time' }, 'x');
    expect(store.getState().sections.find((s) => s.id === 'TND-002-S4')).toMatchObject({ owner: null, status: 'Unassigned', declineReason: 'No time' });
  });
});

describe('agents and validation', () => {
  it('matches the example answer exactly', () => {
    expect(runAgents(SAMPLE2, 'TND-002', ctx('TND-002')).decision.output).toEqual({
      result: 'Not ready: renew trade licence, arrange BDT 100,000 security', confidence: 0.86, ruleIds: ['R2', 'R5', 'R6'],
      reason: '72 hours left is urgent. Trade licence has expired. Security is 2% of BDT 5,000,000.', missing: [], needsHuman: true });
  });
  it('a broken engine gives a safe answer after one retry', () => {
    let calls = 0;
    const bad = { ...ruleEngine, decide: (...a: Parameters<typeof ruleEngine.decide>) => { calls++; const d = ruleEngine.decide(...a); return { ...d, output: { ...d.output, confidence: 7 } }; } };
    const r = runAgents(SAMPLE2, 'TND-002', ctx('TND-002'), bad);
    expect(calls).toBe(2);
    expect(r).toMatchObject({ validation: 'Failed', decision: { output: { result: 'Needs a person', needsHuman: true } } });
  });
  it('refuses a rule that is switched off and a reason over 30 words', () => {
    const rules = RULES.map((r) => ({ ...r, enabled: r.id !== 'R5' }));
    expect(runAgents(SAMPLE2, 'TND-002', ctx('TND-002', { rules })).decision.output.ruleIds).not.toContain('R5');
    expect(T.OutputSchema.safeParse({ result: 'x', confidence: 1, ruleIds: [], reason: 'a '.repeat(31), missing: [], needsHuman: false }).success).toBe(false);
  });
  it('all 12 cases and 4 bias pairs give the expected result', () => {
    expect(runTestCases().filter((x) => !x.pass)).toEqual([]);
    expect(runTestCases()).toHaveLength(12);
    expect(runBiasPairs().filter((x) => !x.match)).toEqual([]);
  });
});

describe('data, roles and business', () => {
  it('has 30 valid main records and 8 requirements for TND-001', () => {
    expect(MAIN_TABLES.reduce((n, k) => n + seed[k].length, 0)).toBe(30);
    seed.tenders.forEach((t) => T.TenderSchema.parse(t));
    seed.requirements.forEach((t) => T.RequirementSchema.parse(t));
    seed.evidence.forEach((t) => T.EvidenceSchema.parse(t));
    seed.sections.forEach((t) => T.SectionSchema.parse(t));
    seed.organisations.forEach((t) => T.OrganisationSchema.parse(t));
    seed.addenda.forEach((t) => T.AddendumSchema.parse(t));
    seed.messages.forEach((t) => T.MessageSchema.parse(t));
    expect(extractRequirements(seed.tenders[0], seed.organisations[1], seed.evidence, now)).toHaveLength(8);
  });
  it('roles are enforced inside the action', () => {
    store.setRole('User');
    expect(store.decide('APR-1', 'Approved', '').ok).toBe(false);
    expect(store.saveSettings(0.5, store.getState().settings.features).ok).toBe(false);
    store.setRole('Viewer');
    expect(store.analyse(SAMPLE2, 'TND-002').ok).toBe(false);
  });
  it('a full bid can reach Submitted only through people', () => {
    expect(store.requestApproval('final', 'TND-002').ok).toBe(false);
    expect(store.requestApproval('submitted', 'TND-002').ok).toBe(false);
  });
  it('deleting a tender removes its raw text', () => {
    store.analyse(SAMPLE2, 'TND-002');
    store.deleteTender('TND-002');
    expect(JSON.stringify(store.getState())).not.toContain('Deadline ar 3 din');
  });
  it('year 5 is US$100M with a 75.4% margin', () => {
    expect(YEARS.map((y) => Math.round(revenue(y).total))).toEqual([298_000, 3_600_000, 19_700_000, 51_800_000, 100_000_000]);
    expect((margin(YEARS[4]) * 100).toFixed(1)).toBe('75.4');
  });
});
