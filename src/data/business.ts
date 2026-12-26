/** Projection only. Totals and margin are always calculated from these counts and prices. */
export const PRICE = { small: 900, org: 24000, use: 1.4 };
export const COST = { small: 180, org: 6000, use: 0.42 };
export const YEARS = [
  { year: 1, small: 200, org: 2, use: 50_000 },
  { year: 2, small: 2_000, org: 40, use: 600_000 },
  { year: 3, small: 9_000, org: 250, use: 4_000_000 },
  { year: 4, small: 22_000, org: 750, use: 10_000_000 },
  { year: 5, small: 40_000, org: 1_500, use: 20_000_000 },
];
type Y = (typeof YEARS)[number];
const times = (y: Y, p: typeof PRICE) => ({ small: y.small * p.small, org: y.org * p.org, use: y.use * p.use });
export const revenue = (y: Y) => { const r = times(y, PRICE); return { ...r, total: r.small + r.org + r.use }; };
export const cost = (y: Y) => { const r = times(y, COST); return { ...r, total: r.small + r.org + r.use }; };
export const margin = (y: Y) => 1 - cost(y).total / revenue(y).total;
export const usdM = (n: number) => `US$${(n / 1e6).toFixed(n < 1e6 ? 3 : 2)}M`;

export const PROMISE = {
  en: 'Small firms and NGOs turn a long tender or grant call into a checked requirement list, a first draft and a readiness score in 30 minutes.',
  bn: 'ছোট প্রতিষ্ঠান ও এনজিও ৩০ মিনিটে টেন্ডারের শর্ত, খসড়া প্রস্তাব ও প্রস্তুতির স্কোর পায়।',
};
export const POSTS = {
  facebook: 'একটা কাগজ বাদ পড়লেই পুরো টেন্ডার বাতিল। তাই আমরা বানাচ্ছি TenderBondhu। ছোট প্রতিষ্ঠান ও এনজিও ৩০ মিনিটে টেন্ডারের শর্ত, খসড়া প্রস্তাব ও প্রস্তুতির স্কোর পায় (এটি আমাদের লক্ষ্য)। বাংলা, ইংরেজি বা বাংলিশ, যেভাবেই লেখা হোক। লগইন ছাড়াই নমুনা তথ্য দিয়ে ডেমো দেখুন, আর বলুন আপনার দলে কোন কাজে সবচেয়ে বেশি সময় যায়?',
  linkedin: 'One missed paper can reject a whole bid. Small teams in Dhaka and Chattogram often read long calls by hand, then track proof in Word, Excel and WhatsApp.\n\nTenderBondhu lists each requirement with its source sentence, starts a draft that never invents facts, and shows a readiness score with the rule behind it. A person approves every important step.\n\nOur target is 30 minutes from call to approved checklist. The public demo uses synthetic data and needs no login. If you manage bids, tell us which step costs you the most time.',
};
