/** Country settings. A new country changes this file, a language file and the rule records. */
export const REGION = {
  country: 'Bangladesh', currency: 'BDT', numberLocale: 'en-US', languages: ['en', 'bn'] as const,
  dataRegion: "The user's country or the nearest lawful region", retentionMonths: 24,
};
export const money = (n: number | null | undefined) => (n === null || n === undefined ? null : `${REGION.currency} ${n.toLocaleString(REGION.numberLocale)}`);
