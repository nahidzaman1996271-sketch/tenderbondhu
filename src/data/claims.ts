export type ClaimStatus = 'Working' | 'Not built';
export interface Claim { id: string; title: string; where: string; link: string; action: string; expect: string; status: ClaimStatus }

/** Single source of truth. A status changes to Working only after its test passes. */
export const CLAIMS: Claim[] = [
  { id: 'F1', title: 'Requirement extraction', where: '/app/tenders', link: '/app/tenders?id=TND-001', status: 'Not built',
    action: 'Open TND-001, click Extract requirements', expect: 'A compliance matrix of 8 requirements, each with its source sentence, Mandatory or Optional, proof status and rule ID R1' },
  { id: 'F2', title: 'Proposal draft and teamwork', where: '/app/drafts', link: '/app/drafts?id=TND-001', status: 'Not built',
    action: 'Open TND-001, click Generate draft', expect: '5 sections, each with an owner, status, linked requirement and evidence IDs, and "[Information needed]" where proof is missing' },
  { id: 'F3', title: 'Messy message to structured result', where: '/app/analyse', link: '/app/analyse', status: 'Not built',
    action: 'Choose sample 2, click Analyse', expect: 'Deadline, value, security and paper status as fields, "Not ready", confidence, rule IDs R2, R5, R6 and the reason' },
  { id: 'F4', title: 'Readiness score and tracker', where: '/app/readiness', link: '/app/readiness?id=TND-002', status: 'Not built',
    action: 'Open TND-002, click Calculate', expect: '74%, "Not ready", the 40 + 18 + 16 breakdown, 2 mandatory gaps, the internal cut-off time and stage Drafting' },
  { id: 'F5', title: 'Human approval', where: '/app/approvals', link: '/app/approvals', status: 'Not built',
    action: 'Open the first pending item, click Approve', expect: 'Its status changes to Approved and a new entry appears at /audit' },
  { id: 'F6', title: 'Bangla and English', where: '/app', link: '/app', status: 'Not built',
    action: 'Click the language switch', expect: 'Menus, buttons, statuses and reasons change language' },
  { id: 'F7', title: 'AI quality check', where: '/audit, tab "AI tests"', link: '/audit?tab=tests', status: 'Not built',
    action: 'Click Run tests', expect: '12 cases with expected result, actual result, pass or fail, and a total' },
  { id: 'F8', title: 'Admin control', where: '/admin', link: '/admin', status: 'Not built',
    action: 'Change the approval threshold, click Save', expect: 'A "Saved" message, the new value used on the next analysis, and a new entry at /audit' },
];

export const shown = (id: string) =>
  import.meta.env.MODE === 'test' || CLAIMS.find((c) => c.id === id)?.status === 'Working';
