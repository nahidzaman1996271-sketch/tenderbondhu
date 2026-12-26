import type { Addendum, Approval, Evidence, Message, Organisation, Requirement, Section, Tender } from '../types';
import { extractRequirements, HOUR } from '../lib/calc';

export interface Records {
  tenders: Tender[]; requirements: Requirement[]; evidence: Evidence[]; sections: Section[];
  organisations: Organisation[]; addenda: Addendum[]; messages: Message[]; approvals: Approval[];
}
export const OWNERS = ['Rahim (bid officer)', 'Nadia (writer)', 'Tanvir (engineer)'];
const DAY = 24;
const pad = (n: number) => String(n).padStart(2, '0');
export const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * 30 main records: 8 tenders, 3 organisations, 10 evidence, 2 addenda, 4 messages, 3 approvals.
 * Every date is an offset in hours from the current hour, so the demo never goes out of date.
 */
export function buildSeed(nowInput: Date): Records {
  const base = new Date(nowInput); base.setMinutes(0, 0, 0);
  const at = (h: number) => new Date(base.getTime() + h * HOUR).toISOString();
  const mins = (h: number, m: number) => new Date(base.getTime() + h * HOUR + m * 60_000).toISOString();
  const day = (h: number) => stamp(at(h));

  const organisations: Organisation[] = [
    { id: 'ORG-1', name: 'Meghna Supply & Engineering', years: 7, turnover: 9_000_000, phone: '01XXX-000001' },
    { id: 'ORG-2', name: 'Shapla Soft Ltd', years: 6, turnover: 12_000_000, phone: '01XXX-000002' },
    { id: 'ORG-3', name: 'Alor Pothe Foundation (NGO)', years: 4, turnover: 5_000_000, phone: '01XXX-000003' },
  ];
  const ev = (id: string, orgId: string, kind: Evidence['kind'], title: string, validH: number | null, amount: number | null = null): Evidence =>
    ({ id, orgId, kind, title, amount, validUntil: validH === null ? null : at(validH) });
  const evidence: Evidence[] = [
    ev('EV-01', 'ORG-1', 'trade', 'Trade licence, Dhaka South (expired)', -10 * DAY),
    ev('EV-02', 'ORG-1', 'tin', 'TIN certificate', 300 * DAY),
    ev('EV-03', 'ORG-1', 'vat', 'VAT registration certificate', 300 * DAY),
    ev('EV-04', 'ORG-1', 'solvency', 'Bank solvency certificate', 90 * DAY),
    ev('EV-05', 'ORG-1', 'experience', 'Completion certificates, 7 years of supply work', null),
    ev('EV-06', 'ORG-2', 'trade', 'Trade licence, Chattogram', 200 * DAY),
    ev('EV-07', 'ORG-2', 'vat', 'VAT registration certificate', 200 * DAY),
    ev('EV-08', 'ORG-2', 'tin', 'TIN certificate', 200 * DAY),
    ev('EV-09', 'ORG-3', 'tin', 'TIN certificate', 200 * DAY),
    ev('EV-10', 'ORG-3', 'experience', 'Project completion report, 4 years of health work', null),
  ];

  const t = (x: Partial<Tender> & Pick<Tender, 'id' | 'refNo' | 'title' | 'buyer' | 'type' | 'orgId' | 'text' | 'receivedAt' | 'deadline' | 'stage'>): Tender =>
    ({ value: null, ceiling: null, securityPercent: null, minYears: null, minTurnover: null, checklistApprovedAt: null, ...x });

  const text1 = [
    'Purbachal Demo Municipality invites proposals for a digital records system.',
    `Submission deadline is ${day(12 * DAY)}. Estimated value is BDT 8,000,000.`,
    'The bidder must submit a valid trade licence.',
    'A VAT registration certificate is required with the proposal.',
    'The firm must have at least 5 years of experience in software services.',
    'Average yearly turnover must be at least BDT 10,000,000.',
    'দরপত্রের সাথে ২% দরপত্র জামানত দিতে হবে।',
    'Project team er CV lagbe.',
    'The system should support both Bangla and English.',
    'An on-site training plan is preferred.',
    'Questions go to the help desk at 01XXX-000010.',
  ].join('\n');

  const tenders: Tender[] = [
    t({ id: 'TND-001', refNo: 'PDM/IT/RFP/014', title: 'Digital records system for municipal offices', buyer: 'Purbachal Demo Municipality', type: 'RFP', orgId: 'ORG-2', text: text1, value: 8_000_000, securityPercent: 2, minYears: 5, minTurnover: 10_000_000, receivedAt: mins(-1, 0), deadline: at(12 * DAY), stage: 'Go/No-go' }),
    t({ id: 'TND-002', refNo: 'KDH/SUP/T/031', title: 'Supply of 40 water pumps', buyer: 'Karnaphuli Demo Health Office', type: 'tender', orgId: 'ORG-1', value: 5_000_000, securityPercent: 2, minYears: 3, minTurnover: 6_000_000, receivedAt: mins(-5 * DAY, 0), deadline: at(72), stage: 'Drafting', checklistApprovedAt: mins(-5 * DAY, 28),
      text: [`দরপত্র জমার শেষ তারিখ ${day(72)}। Tender value is BDT 5,000,000.`, 'Trade licence er valid copy lagbe.', 'A TIN certificate must be attached.', 'ভ্যাট সনদ দিতে হবে।', 'A bank solvency certificate is required.', 'The bidder must have at least 3 years of experience in supply work.', 'Tender security of 2% must be arranged as a bank guarantee.', 'Average yearly turnover must be at least BDT 6,000,000.', 'All pumps shall be delivered within 45 days.', 'A 12-month warranty is required.', 'A signed bid letter must be included.'].join('\n') }),
    t({ id: 'TND-003', refNo: 'DGF/GRANT/2/07', title: 'Community health grant, second call', buyer: 'Demo Global Fund', type: 'grant', orgId: 'ORG-3', receivedAt: mins(-2 * DAY, 0), deadline: null, stage: 'New',
      text: 'The Demo Global Fund invites NGOs to apply for a community health grant.\nThe closing date will be announced later.\nApplicants must show a TIN certificate.\nOverhead shall stay within 10% of direct cost.\nWork in Rangpur or Barishal is preferred.' }),
    t({ id: 'TND-004', refNo: 'NDS/WRK/T/112', title: 'Repair of 6 school buildings', buyer: 'Nabinagar Demo School Board', type: 'tender', orgId: 'ORG-1', value: 7_500_000, securityPercent: 3, minYears: 5, receivedAt: mins(-3 * DAY, 0), deadline: at(9 * DAY), stage: 'Go/No-go', checklistApprovedAt: mins(-3 * DAY, 34),
      text: `Tender value is BDT 7,500,000.\nSubmission deadline is ${day(9 * DAY)}.\nPage 14: submission deadline is ${day(14 * DAY)}.\nThe bidder must have at least 5 years of experience.\n৩% দরপত্র জামানত দিতে হবে।\nA site visit report should be attached.` }),
    t({ id: 'TND-005', refNo: 'PDM/IT/RFP/014', title: 'Digital records system (forwarded copy)', buyer: 'Purbachal Demo Municipality', type: 'RFP', orgId: 'ORG-2', text: text1, value: 8_000_000, securityPercent: 2, minYears: 5, minTurnover: 10_000_000, receivedAt: mins(-1, 5), deadline: at(12 * DAY), stage: 'New' }),
    t({ id: 'TND-006', refNo: 'SDC/IT/T/208', title: 'Network equipment for 12 clinics', buyer: 'Surma Demo Clinics', type: 'tender', orgId: 'ORG-2', value: 3_200_000, securityPercent: 2.5, minYears: 3, receivedAt: mins(-8 * DAY, 0), deadline: at(16 * DAY), stage: 'Review', checklistApprovedAt: mins(-8 * DAY, 26),
      text: `Tender value is BDT 3,200,000.\nSubmission deadline is ${day(6 * DAY)}.\nThe bidder must submit a valid trade licence.\nA VAT certificate shall be attached.\n2.5% tender security must be provided.\nA 3-year support plan is preferred.` }),
    t({ id: 'TND-007', refNo: 'PDP/SUP/T/055', title: 'Office furniture for port staff', buyer: 'Patenga Demo Port Office', type: 'tender', orgId: 'ORG-1', value: 1_800_000, securityPercent: 2, receivedAt: mins(-20 * DAY, 0), deadline: at(-2 * DAY), stage: 'Drafting',
      text: `Tender value is BDT 1,800,000.\nSubmission deadline is ${day(-2 * DAY)}.\nA trade licence must be attached.\nফার্নিচারের নমুনা দিতে হবে।` }),
    t({ id: 'TND-008', refNo: 'JDF/GRANT/1/19', title: 'Girls in science small grant', buyer: 'Jamuna Demo Foundation', type: 'grant', orgId: 'ORG-3', ceiling: 2_000_000, receivedAt: mins(-30 * DAY, 0), deadline: at(-6 * DAY), stage: 'Submitted', checklistApprovedAt: mins(-30 * DAY, 32),
      text: `Grant ceiling is BDT 2,000,000.\nSubmission deadline is ${day(-6 * DAY)}.\nThe NGO must have at least 3 years of experience.\nOverhead shall not exceed 10% of direct cost.` }),
  ];

  const addenda: Addendum[] = [
    { id: 'ADD-1', tenderId: 'TND-006', date: at(-4 * DAY), field: 'deadline', newValue: at(11 * DAY) },
    { id: 'ADD-2', tenderId: 'TND-006', date: at(-1 * DAY), field: 'deadline', newValue: at(16 * DAY) },
  ];
  const messages: Message[] = [
    { id: 'MSG-1', tenderId: 'TND-001', language: 'English', text: 'Deadline is in 12 days, value is BDT 8,000,000 and 2% security is arranged at BDT 160,000. Trade licence is valid.' },
    { id: 'MSG-2', tenderId: 'TND-002', language: 'Banglish', text: 'Deadline ar 3 din baki, value 50 lakh, 2% security lagbe, kintu trade licence er meyad sesh' },
    { id: 'MSG-3', tenderId: 'TND-004', language: 'Bangla', text: 'সময়সীমা ৯ দিন বাকি, অন্য পাতায় সময়সীমা ১৪ দিন বাকি। মূল্য ৭৫ লাখ, ৩% জামানত দিতে হবে।' },
    { id: 'MSG-4', tenderId: 'TND-003', language: 'English', text: 'Grant request is BDT 2,500,000 and overhead is 14%. The closing date is not written anywhere.' },
  ];
  const approvals: Approval[] = [
    { id: 'APR-1', kind: 'analysis', tenderId: 'TND-002', runId: null, status: 'Pending', createdAt: at(-2), note: '', title: { en: 'TND-002 is urgent', bn: 'TND-002 জরুরি' }, reason: { en: '72 hours or less left (R2). Confirm that the team should continue.', bn: '৭২ ঘণ্টা বা কম বাকি (R2)। দল কাজ চালাবে কি না নিশ্চিত করুন।' } },
    { id: 'APR-2', kind: 'analysis', tenderId: 'TND-004', runId: null, status: 'Pending', createdAt: at(-20), note: '', title: { en: 'TND-004 has two deadlines', bn: 'TND-004 এ দুটি সময়সীমা' }, reason: { en: 'No dated addendum, so the earlier deadline is used (R10). Confirm with the buyer.', bn: 'তারিখযুক্ত সংশোধনী নেই, তাই আগের সময়সীমা ধরা হয়েছে (R10)। ক্রেতার কাছে নিশ্চিত করুন।' } },
    { id: 'APR-3', kind: 'gonogo', tenderId: 'TND-001', runId: null, status: 'Pending', createdAt: at(-26), note: '', title: { en: 'Go or no-go for TND-001', bn: 'TND-001 এ অংশ নেব কি না' }, reason: { en: 'The firm meets the minimum years and turnover (R4). A manager decides.', bn: 'প্রতিষ্ঠান ন্যূনতম বছর ও টার্নওভার পূরণ করে (R4)। ব্যবস্থাপক সিদ্ধান্ত নেবেন।' } },
  ];

  // Child rows of TND-002 are built from its own text, then a person's checks are applied to the last three.
  const t2 = tenders[1];
  const requirements = extractRequirements(t2, organisations[0], evidence, nowInput).map((q) =>
    q.kind === 'other' ? { ...q, status: 'Met' as const, evidenceId: 'EV-05' } : q);
  const q = (...n: number[]) => n.map((i) => `TND-002-Q${i}`);
  const sec = (i: number, heading: string, text: string, owner: string | null, status: Section['status'], requirementIds: string[], evidenceIds: string[], declineReason?: string): Section =>
    ({ id: `TND-002-S${i}`, tenderId: 'TND-002', heading, text, owner, status, requirementIds, evidenceIds, ...(declineReason ? { declineReason } : {}) });
  const sections: Section[] = [
    sec(1, 'Cover letter', 'Meghna Supply & Engineering offers to supply 40 water pumps. A signed bid letter is included (EV-05).', OWNERS[0], 'Approved', q(10), ['EV-05']),
    sec(2, 'Company profile and experience', 'The firm has 7 years of supply work (EV-05) and average yearly turnover of BDT 9,000,000 (ORG-1).', OWNERS[1], 'Approved', q(5, 7), ['EV-05', 'ORG-1']),
    sec(3, 'Technical approach', 'Pumps are delivered within 45 days with a 12-month warranty, as in past supply work (EV-05).', OWNERS[2], 'Approved', q(8, 9), ['EV-05']),
    sec(4, 'Compliance documents', 'TIN (EV-02), VAT (EV-03) and bank solvency (EV-04) are attached. Trade licence: [Information needed]', OWNERS[0], 'In review', q(1, 2, 3, 4), ['EV-02', 'EV-03', 'EV-04']),
    sec(5, 'Price and tender security', 'Tender security of BDT 100,000: [Information needed]', null, 'Unassigned', q(6), [], 'I am on leave until after the cut-off'),
  ];
  return { tenders, requirements, evidence, sections, organisations, addenda, messages, approvals };
}

export const MAIN_TABLES = ['tenders', 'organisations', 'evidence', 'addenda', 'messages', 'approvals'] as const;
