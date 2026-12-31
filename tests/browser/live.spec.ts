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

// The three readers, books and handoff order in the Friday Book Club film.
// The two guests use separate browser sessions, never the host's demo controls.
test('Friday Book Club in a real room gives three readers their first picks and three receipts', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(95000);
  const phone = (width: number) =>
    browser.newPage({ baseURL, reducedMotion: 'reduce', viewport: { width, height: 844 } });
  const people = await Promise.all([phone(390), phone(375), phone(430)]);
  const [mina, theo, jun] = people;
  const names = ['Mina', 'Theo', 'Jun'];
  const books = ['Blue Hour', 'Red Moon', 'The Orchard'];
  const langs = ['en', 'en', 'zh'];
  const ui = (index: number, en: string, zh: string) => (langs[index] === 'zh' ? zh : en);
  async function describeBook(p: Page, i: number) {
    await enter(p, ui(i, 'Your nickname', '你的昵称'), names[i]);
    await enter(p, ui(i, 'Book you’re bringing', '你带来的书'), books[i]);
  }
  try {
    await mina.goto('/?table=friday');
    await expect(mina.getByRole('checkbox')).toHaveCount(2);
    await act(mina, 'Invite');
    await enter(mina, 'Club name', 'Friday Book Club');
    await describeBook(mina, 0);
    await act(mina, 'Create & invite');
    const code = (await mina.locator('.big-code').innerText()).replace(/ /g, '');
    await act(mina, 'Close');
    const read = async (p: Page) =>
      (await (await p.request.get('/api/rooms/' + code)).json()) as Session;
    for (const i of [1, 2]) {
      const p = people[i];
      await p.goto('/room/' + code + '?lang=' + langs[i]);
      await describeBook(p, i);
      await act(p, ui(i, 'Join this club', '加入读书会'));
      await expect(p.getByRole('checkbox')).toHaveCount(i);
    }
    for (const i of [0, 2, 1]) {
      const p = people[i];
      const j = (i + 2) % 3;
      await expect(p.getByRole('checkbox')).toHaveCount(2);
      const name = ui(i, books[j] + ' from ' + names[j], names[j] + ' 的《' + books[j] + '》');
      const pick = p.getByRole('checkbox', { name, exact: true });
      await expect(pick).not.toBeChecked();
      await pick.check();
      await act(p, ui(i, 'I’m ready', '我选好了'));
    }
    await expect(mina.getByText('3 of 3 ready')).toBeVisible();
    const sessions = await Promise.all(people.map(read));
    const ids = sessions.map((s) => s.actor);
    expect(new Set(ids).size).toBe(3);
    for (const [i, s] of sessions.entries()) {
      for (const reader of s.room.readers) {
        const mine = reader.id === s.actor;
        const wanted = ids[(i + 2) % 3];
        expect(reader.first).toBe(mine ? wanted : null);
        expect(reader.wishes).toEqual(mine ? [wanted] : []);
      }
    }
    await act(mina, 'Find a group swap');
    await expect(btn(mina, 'Ask all three to confirm')).toBeVisible();
    const result = (await read(mina)).room;
    expect(result.direct).toBe(0);
    expect(result.favorites).toBe(3);
    expect(result.loops[0].order).toEqual(ids);
    await act(mina, 'Ask all three to confirm');
    for (const [i, p] of people.entries()) {
      const handoff = p.locator('.handoff strong');
      await expect(handoff).toHaveText([
        ui(i, 'To ', '交给 ') + names[(i + 1) % 3],
        ui(i, 'From ', '来自 ') + names[(i + 2) % 3],
      ]);
      await expect(p.locator('.wish-confirm')).toContainText(books[(i + 2) % 3]);
    }
    await act(theo, 'Accept this swap');
    await act(jun, '同意换书');
    await expect(mina.getByText('2 of 3 confirmed')).toBeVisible();
    await expect(btn(mina, 'Start the handoff')).not.toBeVisible();
    await act(mina, 'Accept this swap');
    await expect(headline(jun)).toHaveText('全员已同意。');
    await expect(btn(theo, 'I received my book')).not.toBeVisible();
    await act(mina, 'Start the handoff');
    await act(mina, 'Start passing books');
    await act(theo, 'I received my book');
    await expect(mina.getByText('1 of 3 received')).toBeVisible();
    await act(jun, '我已收到这本书');
    await expect(mina.getByText('2 of 3 received')).toBeVisible();
    await act(mina, 'I received my book');
    for (const [i, p] of people.entries()) {
      await expect(headline(p)).toHaveText(ui(i, 'Books in new hands.', '书已交到新主人手中。'));
      await expect(p.locator('dd')).toHaveText(['0', '3', '3', '3']);
    }
  } finally {
    await Promise.all(people.map((p) => p.close()));
  }
});
