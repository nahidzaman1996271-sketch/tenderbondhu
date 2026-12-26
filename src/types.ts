import { z } from 'zod';

export const STAGES = ['New', 'Go/No-go', 'Drafting', 'Review', 'Ready', 'Submitted'] as const;
export const ROLES = ['Viewer', 'User', 'Approver', 'Admin'] as const;
export const KINDS = ['trade', 'tin', 'vat', 'solvency', 'experience', 'turnover', 'security', 'other'] as const;

const iso = z.string().datetime();

export const TenderSchema = z.object({
  id: z.string(),
  refNo: z.string().trim().min(3).max(60),
  title: z.string().trim().min(3).max(160),
  buyer: z.string().trim().min(2).max(120),
  type: z.enum(['RFP', 'tender', 'grant']),
  orgId: z.string(),
  text: z.string().trim().min(20).max(150000),
  value: z.number().positive().nullable(),
  ceiling: z.number().positive().nullable(),
  securityPercent: z.number().min(0).max(100).nullable(),
  minYears: z.number().min(0).nullable(),
  minTurnover: z.number().min(0).nullable(),
  receivedAt: iso,
  deadline: iso.nullable(),
  stage: z.enum(STAGES),
  checklistApprovedAt: iso.nullable(),
});
export const RequirementSchema = z.object({
  id: z.string(), tenderId: z.string(), sentence: z.string(),
  type: z.enum(['Mandatory', 'Optional']), kind: z.enum(KINDS),
  status: z.enum(['Met', 'Gap', 'Expired']), evidenceId: z.string().nullable(), ruleId: z.string(),
});
export const EvidenceSchema = z.object({
  id: z.string(), orgId: z.string(), kind: z.enum(KINDS), title: z.string(),
  amount: z.number().nullable(), validUntil: iso.nullable(),
});
export const SectionSchema = z.object({
  id: z.string(), tenderId: z.string(), heading: z.string(), text: z.string().max(5000),
  owner: z.string().nullable(), status: z.enum(['Draft', 'In review', 'Approved', 'Unassigned']),
  requirementIds: z.array(z.string()), evidenceIds: z.array(z.string()), declineReason: z.string().optional(),
});
export const OrganisationSchema = z.object({ id: z.string(), name: z.string(), years: z.number(), turnover: z.number(), phone: z.string() });
export const AddendumSchema = z.object({ id: z.string(), tenderId: z.string(), date: iso, field: z.string(), newValue: z.string() });
export const MessageSchema = z.object({ id: z.string(), tenderId: z.string(), text: z.string(), language: z.enum(['English', 'Bangla', 'Banglish']) });

export const MAX_INPUT = 2000;
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** The only shape an AI answer may have before it is shown. */
export const OutputSchema = z.object({
  result: z.string().min(1).max(300),
  confidence: z.number().min(0).max(1),
  ruleIds: z.array(z.string().regex(/^R\d+$/)),
  reason: z.string().min(1).refine((s) => words(s) <= 30, 'max 30 words'),
  missing: z.array(z.string()),
  needsHuman: z.boolean(),
}).strict();

export const IntakeSchema = z.object({
  recordId: z.string().nullable(),
  language: z.enum(['English', 'Bangla', 'Banglish']),
  deadline: iso.nullable(),
  hoursLeft: z.number().nullable(),
  conflict: z.boolean(),
  addendumUsed: z.boolean(),
  value: z.number().nullable(),
  securityPercent: z.number().nullable(),
  securityOffered: z.number().nullable(),
  years: z.number().nullable(), minYears: z.number().nullable(),
  turnover: z.number().nullable(), minTurnover: z.number().nullable(),
  request: z.number().nullable(), ceiling: z.number().nullable(), overhead: z.number().nullable(), overheadLimit: z.number(),
  readiness: z.array(z.number()).length(6).nullable(),
  papers: z.record(z.enum(['Valid', 'Expired', 'Unknown'])),
  mandatory: z.number(), optional: z.number(),
  unproven: z.boolean(),
  injection: z.boolean(),
  topics: z.array(z.string()),
  missing: z.array(z.string()),
});

export type Tender = z.infer<typeof TenderSchema>;
export type Requirement = z.infer<typeof RequirementSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type Organisation = z.infer<typeof OrganisationSchema>;
export type Addendum = z.infer<typeof AddendumSchema>;
export type Message = z.infer<typeof MessageSchema>;
export type AiOutput = z.infer<typeof OutputSchema>;
export type IntakeResult = z.infer<typeof IntakeSchema>;
export type Kind = (typeof KINDS)[number];
export type Stage = (typeof STAGES)[number];
export type Role = (typeof ROLES)[number];
export type Lang = 'en' | 'bn';
export type Two = { en: string; bn: string };

export interface Rule {
  id: string; title: Two; text: Two; formula: string; category: string; keywords: string[];
  version: string; enabled: boolean; source: string;
}
export interface DecisionResult { output: AiOutput; bn: { result: string; reason: string }; status: 'Not ready' | 'On track' | 'Blocked' | 'Not eligible' | 'Needs a person' }
export interface Review { verdict: 'Passed' | 'Lowered confidence' | 'Sent to a person'; notes: string[] }
export interface AiRun {
  id: string; at: string; recordId: string | null; inputSummary: string; engine: 'Rule engine';
  intake: IntakeResult | null; decision: DecisionResult; review: Review; validation: 'Passed' | 'Failed';
  matched: { id: string; score: number }[]; threshold: number; attempts: number; human: string;
}
export interface Approval {
  id: string; kind: 'analysis' | 'gonogo' | 'final' | 'submitted'; tenderId: string | null; runId: string | null;
  title: Two; reason: Two; status: 'Pending' | 'Approved' | 'Rejected'; createdAt: string; note: string;
}
export interface AuditEntry { id: string; at: string; actor: string; role: Role; action: string; target: string; before: string; after: string }
