import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { ROUTES } from '../src/data/routes';
import { getState } from '../src/store';

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const main = () => screen.getByRole('main');

describe('routes', () => {
  it.each(ROUTES.map((r) => [r.path, r.h1]))('%s shows its heading and real content', (path, h1) => {
    open(path);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(h1);
    expect(main().textContent!.length).toBeGreaterThan(200);
    expect(within(main()).getAllByText('Back to app').length).toBeGreaterThan(0);
  });
});

describe('feature claims', () => {
  it('F1 extracts 8 requirements', async () => {
    open('/app/tenders?id=TND-001');
    await click('Extract requirements');
    const table = screen.getByRole('region', { name: 'Compliance matrix' });
    expect(within(table).getAllByRole('row')).toHaveLength(9);
    expect(within(table).getAllByRole('button', { name: 'Rule R1' })).toHaveLength(8);
    expect(within(table).getAllByText('Mandatory')).toHaveLength(6);
    expect(within(table).getAllByText('Optional')).toHaveLength(2);
    expect(table.textContent).toContain('Project team er CV lagbe.');
  });
  it('F2 creates 5 sections', async () => {
    open('/app/drafts?id=TND-001');
    await click('Generate draft');
    const cards = screen.getAllByTestId('section');
    expect(cards).toHaveLength(5);
    cards.forEach((c) => { expect(c.textContent).toMatch(/Draft/); expect((within(c).getByLabelText('Owner') as HTMLSelectElement).value).not.toBe(''); expect(c.textContent).toMatch(/TND-001-Q\d/); });
    expect(main().textContent).toMatch(/EV-06/);
    expect(cards.some((c) => c.querySelector('textarea')!.value.includes('[Information needed]'))).toBe(true);
  });
  it('F3 turns sample 2 into fields', async () => {
    open('/app/analyse');
    await userEvent.selectOptions(screen.getByLabelText('Sample message'), 'MSG-2');
    await userEvent.click(within(main()).getByRole('button', { name: 'Analyse' }));
    const r = screen.getByTestId('result');
    ['Not ready', 'BDT 5,000,000', 'BDT 100,000 (2%)', '72 h', 'Expired', '0.86', 'R2', 'R5', 'R6', 'Trade licence has expired.', 'Rule engine'].forEach((x) => expect(r.textContent).toContain(x));
    await userEvent.click(within(r).getByRole('button', { name: 'Rule R6' }));
    expect(r.textContent).toContain('divided by 100');
  });
  it('F4 calculates 74%', async () => {
    open('/app/readiness?id=TND-002');
    await click('Calculate');
    const t = screen.getByTestId('score').textContent!;
    ['74%', 'Not ready', '40 + 18 + 16', 'Mandatory gaps2', 'Internal cut-off', 'Drafting'].forEach((x) => expect(t).toContain(x));
  });
  it('F5 approves the first pending item and logs it', async () => {
    const v = open('/app/approvals');
    const first = screen.getAllByTestId('approval')[0];
    await userEvent.click(within(first).getByRole('button', { name: /TND-002/ }));
    await userEvent.click(within(first).getByRole('button', { name: 'Approve' }));
    expect(getState().approvals.find((a) => a.id === 'APR-1')!.status).toBe('Approved');
    expect(screen.getAllByTestId('approval').some((x) => /TND-002/.test(x.textContent!) && /Approved/.test(x.textContent!))).toBe(true);
    v.unmount(); open('/audit');
    expect(main().textContent).toContain('APR-1');
  });
  it('F6 changes menus, buttons, statuses and reasons', async () => {
    const v = open('/app');
    await click('Switch to Bangla');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('বিড ড্যাশবোর্ড');
    expect(screen.getAllByText('প্রস্তুতি').length).toBeGreaterThan(0);
    expect(screen.getAllByText('খসড়া চলছে').length).toBeGreaterThan(0);
    v.unmount(); open('/app/analyse?sample=MSG-2');
    await userEvent.click(within(main()).getByRole('button', { name: 'বিশ্লেষণ' }));
    expect(screen.getByTestId('result').textContent).toContain('ট্রেড লাইসেন্স এর মেয়াদ শেষ।');
    expect(screen.getByTestId('result').textContent).toContain('প্রস্তুত নয়');
  });
  it('F7 runs 12 tests', async () => {
    open('/audit?tab=tests');
    await click('Run tests');
    expect(within(screen.getByRole('region', { name: 'AI test results' })).getAllByRole('row')).toHaveLength(13);
    expect(main().textContent).toContain('Total: 12 of 12 passed');
  });
  it('F8 saves the threshold and the next analysis uses it', async () => {
    const v = open('/admin');
    const box = screen.getByLabelText(/Approval threshold/);
    await userEvent.clear(box); await userEvent.type(box, '0.9');
    await click('Save');
    expect(within(main()).getByRole('status').textContent).toContain('Saved');
    v.unmount(); const w = open('/app/analyse?sample=MSG-2');
    await userEvent.click(within(main()).getByRole('button', { name: 'Analyse' }));
    expect(screen.getByTestId('result').textContent).toContain('threshold 0.9');
    w.unmount(); open('/audit');
    expect(main().textContent).toContain('Change settings');
  });
});

describe('E6 and the guided tour', () => {
  it('shows Offline and keeps working', async () => {
    open('/app/readiness');
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByText('Offline')).toBeTruthy();
    await click('Calculate');
    expect(screen.getByTestId('score').textContent).toContain('74%');
  });
  it('one click starts a 5-step tour that can be skipped', async () => {
    open('/demo-user');
    await userEvent.click(within(main()).getByRole('button', { name: 'Try as user' }));
    expect(screen.getByLabelText('Guided tour').textContent).toContain('1 / 5');
    await click('Next');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Analyse a message');
    await click('Skip tour');
    expect(screen.queryByLabelText('Guided tour')).toBeNull();
    expect(getState().role).toBe('User');
  });
});
