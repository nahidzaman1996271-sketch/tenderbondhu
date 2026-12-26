# TenderBondhu

Small firms and NGOs turn a long tender or grant call into a checked requirement list, a first draft and a readiness score in 30 minutes (target).

ছোট প্রতিষ্ঠান ও এনজিও ৩০ মিনিটে টেন্ডারের শর্ত, খসড়া প্রস্তাব ও প্রস্তুতির স্কোর পায়।

Live demo: https://tenderbondhu.vercel.app (no login, synthetic data only)

## Purpose

Bid teams of 1 to 3 people read long Bangla, English and Banglish calls by hand. One missed paper can reject a bid. TenderBondhu links each requirement to its source sentence, proof, owner and rule. A person approves every important step. The app never submits a bid.

## Setup

```
npm install
npm run dev      # local development
npm test         # Vitest and React Testing Library
npm run build    # type check and production build
npm run check -- https://tenderbondhu.vercel.app   # browser check, needs Edge or Chrome
```

There are no environment variables, keys, servers or databases.

The browser check can be split, so its parts can run at the same time: `node scripts/check.mjs <address> pages 1280`, `pages 360`, `claims 1280` and `claims 360`.

## Routes

| Route | Content |
| --- | --- |
| `/` | Landing page and launch message |
| `/app`, `/app/tenders`, `/app/drafts`, `/app/analyse`, `/app/readiness`, `/app/approvals` | The product |
| `/features` | Numbered feature claims with their status |
| `/demo-user`, `/demo-admin` | One-click demo roles |
| `/admin` | Threshold, feature switches, rules, roles, reset |
| `/data`, `/security`, `/architecture`, `/audit`, `/docs` | Data, controls, design, log and tests, guides |
| `/presentation`, `/pitchdeck` | Slides, projections and launch kit |

## Architecture

A static Vite, React and TypeScript app. All state is in the browser.

- `src/ai/orchestrator.ts` calls three agents once each: Intake, Decision and Reviewer.
- `src/ai/agents.ts` holds the agents, the retrieval step and the `AiEngine` interface.
- `src/data/rules.ts` holds rules R1 to R10. `src/lib/calc.ts` holds the arithmetic.
- `src/store.ts` holds every action. Each action passes one shared permission check and writes to the audit log.
- `src/data/claims.ts` is the only source of feature status.

The engine is a deterministic rule engine, not a language model. A hosted model behind `AiEngine` is planned.

## Tests

Vitest covers rules R1 to R10, exceptions E1 to E6, output validation, all route headings and claims F1 to F8. The browser check opens all 18 routes at 1280 px and 360 px as a signed-out visitor and performs F1 to F8. Results are listed in the app at `/audit?tab=build`.

## Known limits

- Synthetic data and a small rule set.
- A rule engine that can miss wording its patterns do not cover.
- Browser-only storage, and roles that a skilled visitor can change. Production needs a server.
- PDF and scan reading is planned.
- Not reviewed by field professionals or counsel yet.
