import { Link } from 'react-router-dom';
import { cost, COST, margin, POSTS, PRICE, PROMISE, revenue, usdM, YEARS } from '../data/business';
import { BUILD_CHECKS } from '../data/buildChecks';
import { CLAIMS } from '../data/claims';
import { Block, CopyButton, List, Page, Slides, Table, Tag } from '../ui';

const n = (x: number) => x.toLocaleString('en-US');

export function Presentation() {
  const working = CLAIMS.filter((c) => c.status === 'Working').length;
  return (
    <Page title="Product presentation" intro="Ten short slides about the problem, the product and its limits. Use the buttons or the arrow keys.">
      <Slides label="Presentation slides" slides={[
        { title: 'One missing paper can reject a whole bid', body: <><p>A tender call can be 60 pages of mixed Bangla and English. The conditions hide inside long sentences.</p><p>We assume that reading one call takes about 6 hours, and that about 1 bid in 5 has a missing paper.</p></> },
        { title: 'Who we help', body: <List items={['Bid managers and owners of small IT, supply and engineering firms', 'Proposal officers of NGOs', 'Teams of 1 to 3 people in Dhaka and Chattogram who handle several bids at once']} /> },
        { title: 'How the work runs today and tomorrow', body: <List items={['Today: Word, Excel and WhatsApp. A requirement has no link to its proof, owner or deadline.', 'With TenderBondhu: add the call, check the list, decide go or no-go, write, check readiness, approve.', 'The person still submits on the official portal.']} /> },
        { title: 'The solution: four connected screens', body: <List items={['Requirement list with source sentences', 'Draft in five sections with owners and evidence IDs', 'Messy messages turned into fields and a reason', 'Readiness score with its full calculation']} /> },
        { title: 'Demo in five steps', body: <List items={[<>Open <Link to="/app/tenders?id=TND-001">TND-001</Link> and extract 8 requirements</>, <>Generate its <Link to="/app/drafts?id=TND-001">draft</Link></>, <><Link to="/app/analyse?sample=MSG-2">Analyse sample 2</Link></>, <>Calculate <Link to="/app/readiness?id=TND-002">readiness for TND-002</Link></>, <>Approve an item, then open the <Link to="/audit">audit log</Link></>]} /> },
        { title: 'AI design: three small agents', body: <><p>Intake finds fields. Decision applies at most 3 matching rules. Reviewer checks the answer and can only lower confidence or call a person.</p><p>The engine is rule based and runs in the browser. A hosted language model is planned behind the same interface.</p></> },
        { title: 'Safety: a person decides', body: <List items={['Never submits a bid or contacts a buyer', 'Never invents experience, prices or certificates', 'Urgent, unclear or incomplete cases go to a person', 'Every action is logged with role, time and values']} /> },
        { title: 'Test results', body: <><p>{working} of {CLAIMS.length} feature claims are marked Working.</p><List items={BUILD_CHECKS.map((b) => <>{b.check}: <Tag>{b.result}</Tag> {b.detail}</>)} /><p>Run the 12 AI cases yourself at <Link to="/audit?tab=tests">AI tests</Link>.</p></> },
        { title: 'Business', body: <><p>Small firms and NGOs pay a yearly plan. Large bidders pay a licence, and each processed call has a small fee. The planned launch price is BDT 3,500 a month for a small firm.</p><p>Projection: {usdM(revenue(YEARS[0]).total)} in year 1 and {usdM(revenue(YEARS[4]).total)} in year 5. See the <Link to="/pitchdeck">assumptions</Link>.</p></> },
        { title: 'Next steps', body: <List items={['Interview 20 bid teams and test with real calls that they may share', 'Ask procurement professionals and counsel to review rules R1 to R10', 'Add PDF reading, sign-in and server-side roles', 'Measure the real time from call to approved checklist']} /> },
      ]} />
    </Page>
  );
}

const Projection = () => <p><Tag>Projection</Tag> <span className="text-sm">No customer, partner, revenue or pilot exists yet.</span></p>;
const Money = () => <Table label="Revenue projection" min={760} head={['Year', 'Small plans', 'Organisations', 'Uses', 'Total']} rows={YEARS.map((y) => {
  const r = revenue(y);
  return [y.year, `${n(y.small)} x $${PRICE.small} = ${usdM(r.small)}`, `${n(y.org)} x $${n(PRICE.org)} = ${usdM(r.org)}`, `${n(y.use)} x $${PRICE.use.toFixed(2)} = ${usdM(r.use)}`, <strong>{usdM(r.total)}</strong>];
})} />;

export function PitchDeck() {
  const y5 = YEARS[4], c = cost(y5);
  return (
    <Page title="Pitch deck and launch kit" intro="How TenderBondhu could earn, grow and launch. Every figure is a projection built from the counts, prices and assumptions shown beside it.">
      <Slides label="Pitch slides" slides={[
        { title: 'TenderBondhu', body: <><p>{PROMISE.en}</p><p lang="bn">{PROMISE.bn}</p></> },
        { title: 'Who pays', body: <><Projection /><List items={['Small firms and NGOs: a yearly plan, launched in Bangladesh at BDT 3,500 a month', 'Large bidders, consultancies and donor programmes: a yearly licence', 'All customers: a usage fee for each call processed']} /></> },
        { title: 'Price and cost to serve', body: <><Projection /><Table label="Price and cost" min={420} head={['Item', 'Average price', 'Cost to serve']} rows={[['Small plan, a year', `US$${PRICE.small}`, `US$${COST.small}`], ['Organisation, a year', `US$${n(PRICE.org)}`, `US$${n(COST.org)}`], ['One use', `US$${PRICE.use.toFixed(2)}`, `US$${COST.use.toFixed(2)}`]]} /><p className="text-base">Assumption: these are blended averages over all countries. Bangladesh launch prices are lower and shown in BDT.</p></> },
        { title: 'Five-year revenue', body: <><Projection /><Money /><p className="text-base">Assumptions: growth in new countries from year 4, stable prices and no currency change.</p></> },
        { title: 'Year 5 margin', body: <><Projection /><p>Cost to serve: {usdM(c.small)} + {usdM(c.org)} + {usdM(c.use)} = {usdM(c.total)}.</p><p>Gross margin: <strong>{(margin(y5) * 100).toFixed(1)}%</strong> of {usdM(revenue(y5).total)}.</p><p className="text-base">Assumption: cost covers hosting, support and AI use. It leaves out sales, product and office costs.</p></> },
        { title: 'Local: year 1', body: <><Projection /><List items={['Dhaka, first 50 users', 'Bangla first, and light enough for weak connections', 'Prices in BDT, with bKash and Nagad payments (planned)', 'Hands-on onboarding for each team']} /></> },
        { title: 'National: years 2 to 3', body: <><Projection /><List items={['All eight divisions, with support in Bangla and English', 'Hosting in the country or the nearest lawful region', 'Public Procurement Rules 2025, to be confirmed by counsel', 'Partner type: an SME support foundation or business chamber. No partnership is claimed.']} /></> },
        { title: 'Global: years 4 to 5', body: <><Projection /><Table label="Global plan" min={860} head={['Country', 'Language and currency', 'Law, to be confirmed by counsel', 'Data region', 'Infrastructure change']} rows={[
          ['India', 'Hindi and Bengali, INR', 'Digital Personal Data Protection Act 2023', 'Mumbai', 'A separate Mumbai hosting region'], ['Indonesia', 'Indonesian, IDR', 'Personal Data Protection Law 2022', 'Jakarta', 'A Jakarta region with file storage near users'], ['Kenya', 'Swahili and English, KES', 'Data Protection Act 2019', 'Kenya or a lawful nearby region', 'Offline-first sync for weak connections']]} /><p className="text-base">Language, currency, rules and data region are settings, so a new country needs configuration instead of a rebuild.</p></> },
        { title: 'Risks and responses', body: <Table label="Risks" min={480} head={['Risk', 'Response']} rows={[['Low trust in AI', 'Reasons, rule IDs and human approval'], ['Slow adoption', 'Bangla first and hands-on onboarding'], ['Wrong or outdated rules', 'A named rule owner and a review every 3 months']]} /> },
      ]} />
      <h2 className="border-t border-line pt-6 !text-2xl" id="launch">Launch kit</h2>
      <Block title="Message"><p className="font-semibold">{PROMISE.en}</p><p className="font-semibold" lang="bn">{PROMISE.bn}</p></Block>
      <div className="grid gap-6 md:grid-cols-2">
        <Block title="Facebook post in Bangla"><p lang="bn" className="panel whitespace-pre-wrap">{POSTS.facebook}</p><CopyButton label="Copy Facebook post" text={POSTS.facebook} /></Block>
        <Block title="LinkedIn post in English"><p className="panel whitespace-pre-wrap">{POSTS.linkedin}</p><CopyButton label="Copy LinkedIn post" text={POSTS.linkedin} /></Block>
      </div>
      <Block title="Launch plan">
        <Table label="Launch plan" min={860} head={['Channel', 'Audience', 'Weekly action', 'Cost assumption', 'Number to watch']} rows={[
          ['LinkedIn', 'Owners of IT and engineering firms', '2 posts and 10 personal messages', 'BDT 2,000', 'Demo visits'], ['Facebook groups', 'Tender and small business groups', '3 useful posts and answers to questions', 'BDT 3,000', 'Questions received'], ['WhatsApp groups', 'Bid teams', '1 short demo clip and 5 calls', 'BDT 1,000', 'Teams that try a call'], ['Community: BASIS members', 'Software firms', '1 small online session', 'BDT 4,000', 'Sign-up requests'], ['National partner type', 'SME support foundation or business chamber', '1 meeting request', 'BDT 2,000', 'Meetings held']]} />
        <p>Authority to follow: Bangladesh Public Procurement Authority (BPPA), its e-GP portal, and the Public Procurement Rules 2025 (to be confirmed by counsel). No partnership is claimed.</p>
      </Block>
      <Block title="First 100 customers: a plan, not a result">
        <Table label="First 100 customers" min={480} head={['Weeks', 'Action', 'Target']} rows={[['1 to 2', 'Interview 20 users and onboard the first teams', '5 customers'], ['3 to 6', 'Reach software firms through the community above', '25 customers'], ['7 to 12', 'Referrals and a free first month', '100 customers']]} />
      </Block>
    </Page>
  );
}
