import type { AiRun, DecisionResult, IntakeResult, Review } from '../types';
import { MAX_INPUT } from '../types';
import { type AiEngine, type Context, retrieve, reviewerAgent, ruleEngine } from './agents';

const FALLBACK: DecisionResult = {
  status: 'Needs a person',
  output: { result: 'Needs a person', confidence: 0, ruleIds: [], reason: 'The answer failed its checks. Read the source record.', missing: [], needsHuman: true },
  bn: { result: 'একজন মানুষ দরকার', reason: 'উত্তরটি যাচাইয়ে টেকেনি। মূল রেকর্ড দেখুন।' },
};

/** Calls Intake, Decision and Reviewer once each, in that order, with one retry and no loops between agents. */
export function runAgents(rawText: string, recordId: string | null, ctx: Context, engine: AiEngine = ruleEngine): Omit<AiRun, 'id'> {
  const text = rawText.slice(0, MAX_INPUT);
  let intake: IntakeResult | null = null;
  let review: Review = { verdict: 'Sent to a person', notes: ['The engine stopped with an error.'] };
  let matched: AiRun['matched'] = [];
  const common = { at: ctx.now.toISOString(), recordId, inputSummary: text.replace(/\s+/g, ' ').slice(0, 80), engine: engine.label, threshold: ctx.threshold, human: 'Not needed' };

  for (let attempts = 1; attempts <= 2; attempts++) {
    try {
      intake = engine.intake(text, recordId, ctx);
      const top = retrieve(text, intake.topics, ctx.rules);
      matched = top.map((x) => ({ id: x.rule.id, score: x.score }));
      const decision = engine.decide(intake, top.map((x) => x.rule), ctx);
      const checked = reviewerAgent(decision, intake, ctx.rules, ctx.threshold);
      review = checked.review;
      if (checked.valid) {
        return { ...common, intake, matched, review, attempts, validation: 'Passed', decision: { ...decision, output: checked.output }, human: checked.output.needsHuman ? 'Pending' : 'Not needed' };
      }
    } catch (e) {
      review = { verdict: 'Sent to a person', notes: [e instanceof Error ? e.message.slice(0, 120) : 'Unknown error'] };
    }
  }
  return { ...common, intake, matched, review, attempts: 2, validation: 'Failed', decision: FALLBACK, human: 'Pending' };
}
