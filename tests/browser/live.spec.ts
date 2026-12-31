import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import type { Session } from '../../lib/protocol';

const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const act = (p: Page, name: string) => btn(p, name).click();
const headline = (p: Page) => p.getByRole('heading', { level: 1 });
const enter = (p: Page, label: string, text: string) =>
  p.getByLabel(label, { exact: true }).fill(text);

test('four isolated readers coordinate, repair a stale offer and pause a partially completed handoff', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(145000);
  const contexts: BrowserContext[] = [];
  async function phone(width = 390, height = 844) {
    const c = await browser.newContext({
      baseURL,
      viewport: { width, height },
      reducedMotion: 'reduce',
    });
    contexts.push(c);
    return await c.newPage();
  }
  try {
    const host = await phone(1366, 768);
    await host.goto('/');
    await act(host, 'Invite');
    await enter(host, 'Club name', 'The Last Chapter');
    await enter(host, 'Your nickname', 'Mina');
    await enter(host, 'Book you’re bringing', 'Blue Hour');
    await act(host, 'Create & invite');
    await expect(host.locator('.big-code')).toBeVisible();
    const key = (await host.locator('.big-code').innerText()).replace(/ /g, '');
    expect(key).toMatch(/^[A-Z2-9]{12}$/);
    await act(host, 'Close');
    const url = '/room/' + key;
    const api = '/api/rooms/' + key;
    const [theo, jun, eli] = await Promise.all([phone(), phone(375, 812), phone(430, 932)]);
    async function join(page: Page, name: string, book: string) {
      await page.goto(url);
      await expect(page.getByText('The Last Chapter')).toBeVisible();
      await enter(page, 'Your nickname', name);
      await enter(page, 'Book you’re bringing', book);
      await act(page, 'Join this club');
      await expect(headline(page)).toHaveText('Your picks');
    }
    await Promise.all([
      join(theo, 'Theo', 'Red Moon'),
      join(jun, 'Jun', 'The Orchard'),
      join(eli, 'Eli', 'Paper Birds'),
    ]);
    const participants = [host, theo, jun, eli];
    const read = async (p: Page) => (await (await p.request.get(api)).json()) as Session;
    await Promise.all(participants.map((p) => expect(p.getByRole('checkbox')).toHaveCount(3)));
    async function choose(page: Page, list: string[]) {
      for (const name of list) {
        const c = page.getByRole('checkbox', { name, exact: true });
        await c.check();
        await expect(c).toBeChecked();
      }
      await act(page, 'I’m ready');
      await expect(btn(page, 'I’m ready')).toHaveCount(0);
    }
    await Promise.all([
      choose(host, ['The Orchard from Jun', 'Paper Birds from Eli']),
      choose(theo, ['Blue Hour from Mina']),
      choose(jun, ['Red Moon from Theo']),
      choose(eli, ['Red Moon from Theo']),
    ]);
    const all = await Promise.all(participants.map(read));
    expect(new Set(all.map((r) => r.actor)).size).toEqual(4);
    for (const r of all) {
      expect(r.room.readers.filter((d) => d.wishes.length)).toHaveLength(1);
      expect(r.room.readers.find((d) => d.id === r.actor)?.wishes.length).toBeGreaterThan(0);
    }
    await act(host, 'Find a group swap');
    await act(host, 'Ask all three to confirm');
    await act(theo, 'Accept this swap');
    await expect(host.getByText('1 of 3 confirmed')).toBeVisible();
    const before = await read(theo);
    await act(jun, 'Sit this one out');
    await act(jun, 'Leave this round');
    await expect(headline(jun)).toContainText('sitting this one out');
    await expect(headline(host)).toContainText('Eli fits.');
    await expect(host.getByText('0 of 3 confirmed')).toBeVisible();
    const late = await theo.request.post(api, {
      data: {
        command: { type: 'confirm', loop: before.room.loops[0].id },
        revision: before.revision,
      },
    });
    expect(late.status()).toBe(409);
    expect((await late.json()).error).toBe('stale');
    await act(host, 'Send revised offer');
    await expect(eli.getByText('To Mina')).toBeVisible();
    await expect(eli.getByText('From Theo')).toBeVisible();
    await Promise.all([host, theo, eli].map((p) => act(p, 'Accept new swap')));
    await expect(headline(host)).toHaveText('Everyone agreed.');
    await act(host, 'Start the handoff');
    await act(host, 'Start passing books');
    await act(eli, 'I received my book');
    await expect(host.getByText('1 of 3 received')).toBeVisible();
    await act(host, 'Pause handoff');
    await expect(headline(theo)).toHaveText('Check the books.');
    await expect(btn(theo, 'I received my book')).not.toBeVisible();
    await act(host, 'Check and resume');
    await act(host, 'Resume handoff');
    await Promise.all([host, theo].map((p) => act(p, 'I received my book')));
    await Promise.all(
      [host, theo, eli].map((p) => expect(headline(p)).toHaveText('Books in new hands.')),
    );
    await expect(host.locator('dd')).toHaveText(['0', '3', '3', '3']);
    await theo.reload();
    await expect(headline(theo)).toHaveText('Books in new hands.');
    const final = await read(host);
    expect(final.room.loops[0].received.sort()).toEqual(
      [all[0].actor, all[1].actor, all[3].actor].sort(),
    );
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
