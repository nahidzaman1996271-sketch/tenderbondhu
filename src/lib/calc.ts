import type { Addendum, Evidence, Kind, Organisation, Requirement, Section, Tender } from '../types';

export const HOUR = 3600_000;
export const PAPER_KINDS: Kind[] = ['trade', 'tin', 'vat', 'solvency', 'experience'];

/** R1 */
const MANDATORY = /\b(must|shall|required|lagbe)\b|দিতে হবে|লাগবে/i;
const OPTIONAL = /\b(should|may|preferred)\b/; // lower case only, so the month "May" is not a match
export const requirementType = (s: string): 'Mandatory' | 'Optional' | null =>
  MANDATORY.test(s) ? 'Mandatory' : OPTIONAL.test(s) || /\b(Should|Preferred)\b/.test(s) ? 'Optional' : null;

export const splitSentences = (text: string) =>
  text.split(/(?<=[.।?!])(?<!\b(?:Tk|No|Ref|Ltd)\.)\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 3);

export function kindOf(s: string): Kind {
  const x = s.toLowerCase();
  if (/trade licen[cs]e|ট্রেড লাইসেন্স/.test(x)) return 'trade';
  if (/security|জামানত|jamanot/.test(x)) return 'security';
  if (/solvency/.test(x)) return 'solvency';
  if (/\bvat\b|ভ্যাট/.test(x)) return 'vat';
  if (/\btin\b|টিআইএন/.test(x)) return 'tin';
  if (/turnover|টার্নওভার/.test(x)) return 'turnover';
  if (/experience|অভিজ্ঞতা/.test(x)) return 'experience';
  return 'other';
}

/** R2 */
export const cutOff = (deadline: string) => new Date(new Date(deadline).getTime() - 48 * HOUR);
export const hoursLeft = (deadline: string, now: Date) => Math.ceil((new Date(deadline).getTime() - now.getTime()) / HOUR);
export const isUrgent = (h: number) => h > 0 && h <= 72;
/** R3 */
export const isLate = (deadline: string | null, now: Date) => !!deadline && now.getTime() > new Date(deadline).getTime();
/** R4 */
export const isEligible = (years: number, turnover: number, minYears: number | null, minTurnover: number | null) =>
  years >= (minYears ?? 0) && turnover >= (minTurnover ?? 0);
/** R5 */
export const paperStatus = (validUntil: string | null, deadline: string | null, now: Date): 'Valid' | 'Expired' =>
  !validUntil || new Date(validUntil).getTime() >= (deadline ? new Date(deadline) : now).getTime() ? 'Valid' : 'Expired';
/** R6 */
export const securityAmount = (value: number, percent: number) => (value * percent) / 100;
/** R7 */
export function readiness(met: number, total: number, approved: number, sections: number, valid: number, papers: number) {
  const part = (w: number, a: number, b: number) => (b ? (w * a) / b : 0);
  const a = part(50, met, total), b = part(30, approved, sections), c = part(20, valid, papers);
  const score = Math.round(a + b + c);
  const gaps = total - met;
  return { a: Math.round(a), b: Math.round(b), c: Math.round(c), score, gaps, ready: a + b + c >= 85 && gaps === 0 && total > 0 };
}
/** R8 */
export const grantProblems = (request: number | null, ceiling: number | null, overhead: number | null, limit = 10) => ({
  overCeiling: request !== null && ceiling !== null && request > ceiling,
  overOverhead: overhead !== null && overhead > limit,
});
/** R10: newest dated addendum wins; otherwise the earliest deadline, flagged as a conflict. */
export function resolveDeadline(dates: string[], addenda: Pick<Addendum, 'date' | 'field' | 'newValue'>[]) {
  const newest = addenda.filter((a) => a.field === 'deadline').sort((x, y) => y.date.localeCompare(x.date))[0];
  if (newest) return { deadline: newest.newValue as string | null, conflict: false, addendumUsed: true };
  const sorted = [...new Set(dates)].sort();
  return { deadline: sorted[0] ?? null, conflict: sorted.length > 1, addendumUsed: false };
}

export function proofFor(kind: Kind, t: Tender, org: Organisation | undefined, evidence: Evidence[], now: Date): { status: Requirement['status']; evidenceId: string | null } {
  if (kind === 'other') return { status: 'Gap', evidenceId: null };
  if (kind === 'turnover') return org && org.turnover >= (t.minTurnover ?? 0) ? { status: 'Met', evidenceId: org.id } : { status: 'Gap', evidenceId: null };
  const ev = evidence.find((e) => e.orgId === t.orgId && e.kind === kind);
  if (!ev) return { status: 'Gap', evidenceId: null };
  if (kind === 'security') {
    const need = securityAmount(t.value ?? Infinity, t.securityPercent ?? 0);
    return { status: (ev.amount ?? 0) >= need ? 'Met' : 'Gap', evidenceId: ev.id };
  }
  return { status: paperStatus(ev.validUntil, t.deadline, now) === 'Expired' ? 'Expired' : 'Met', evidenceId: ev.id };
}

/** Long calls are read in blocks of at most 2,000 characters, cut at sentence ends. */
export function extractRequirements(t: Tender, org: Organisation | undefined, evidence: Evidence[], now: Date): Requirement[] {
  return splitSentences(t.text).flatMap((s) => {
    const type = requirementType(s);
    return type ? [{ sentence: s.slice(0, 2000), type }] : [];
  }).map((x, i) => {
    const kind = kindOf(x.sentence);
    return { id: `${t.id}-Q${i + 1}`, tenderId: t.id, sentence: x.sentence, type: x.type, kind, ruleId: 'R1', ...proofFor(kind, t, org, evidence, now) };
  });
}

export function tenderReadiness(t: Tender, reqs: Requirement[], sections: Section[], evidence: Evidence[], now: Date) {
  const mand = reqs.filter((r) => r.tenderId === t.id && r.type === 'Mandatory');
  const secs = sections.filter((s) => s.tenderId === t.id);
  const papers = evidence.filter((e) => e.orgId === t.orgId && PAPER_KINDS.includes(e.kind));
  const met = mand.filter((r) => r.status === 'Met').length;
  const approved = secs.filter((s) => s.status === 'Approved').length;
  const valid = papers.filter((p) => paperStatus(p.validUntil, t.deadline, now) === 'Valid').length;
  return { ...readiness(met, mand.length, approved, secs.length, valid, papers.length), met, total: mand.length, approved, sections: secs.length, valid, papers: papers.length, gapList: mand.filter((r) => r.status !== 'Met') };
}

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
