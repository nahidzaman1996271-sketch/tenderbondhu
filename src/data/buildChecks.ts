/** Real results copied from the terminal of the build run on 26 December 2026. */
export const BUILD_CHECKS: { check: string; result: 'Pass' | 'Fail' | 'Not run yet'; detail: string }[] = [
  { check: 'Type check and production build', result: 'Pass', detail: 'npm run build finished without errors.' },
  { check: 'Automated tests', result: 'Pass', detail: '52 of 52 tests passed: rules R1 to R10, exceptions E1 to E6, output validation, 18 route headings and claims F1 to F8.' },
  { check: 'Browser check on the local build, first run', result: 'Fail', detail: '25 of 36 page views and 16 of 16 claim checks. The check began before the local server was ready, so 11 pages refused the connection.' },
  { check: 'Browser check on the local build, second run', result: 'Pass', detail: '36 of 36 page views and 16 of 16 claim checks.' },
  { check: 'Browser check on the public link, signed out', result: 'Pass', detail: '36 of 36 page views (18 routes at 1280 px and 360 px) and 16 of 16 claim checks (F1 to F8 at both widths), run on the version before this results page was updated.' },
];
/** Known gaps in this version. */
export const UNFINISHED: string[] = [
  'Long text on the information pages, the slides and the admin help is in English only. Menus, main buttons, statuses and AI reasons are in both languages.',
  'PDF and scan reading, sign-in, server-side roles and a hosted language model are planned, not built.',
];
