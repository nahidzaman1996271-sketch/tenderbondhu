/** Real results copied from the terminal of the build run. "Not run yet" is shown until a check has really run. */
export const BUILD_CHECKS: { check: string; result: 'Pass' | 'Fail' | 'Not run yet'; detail: string }[] = [
  { check: 'Type check and production build', result: 'Not run yet', detail: 'npm run build' },
  { check: 'Automated tests', result: 'Not run yet', detail: 'npm test' },
  { check: 'Browser check on the public link', result: 'Not run yet', detail: 'node scripts/check.mjs with the public address' },
];
export const UNFINISHED: string[] = [];
