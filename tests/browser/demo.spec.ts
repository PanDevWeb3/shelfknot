import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const go = async (p: Page, name: string) => button(p, name).click();
const title = (p: Page) => p.getByRole('heading', { level: 1 });
const match = async (p: Page) => go(p, 'Find a group swap');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(title(page)).toHaveText('Mina’s picks');
  await page.evaluate(() => document.fonts.ready);
});

test('Friday film table works through receipts, reset, withdrawal and a switch back to Sunday', async ({
  page: p,
}) => {
  const failures: string[] = [];
  p.on('pageerror', (error) => failures.push(error.message));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/?table=friday');
  await expect(p.getByRole('checkbox')).toHaveCount(2);
  await expect(p.getByRole('checkbox', { name: 'The Orchard from Jun' })).toBeChecked();
  await expect(p.locator('.board .book img')).toHaveCount(3);
  await match(p);
  await expect(p.getByText('3 of 3', { exact: true })).toBeVisible();
  await go(p, 'Ask all three to confirm');
  await expect(p.getByText('To Theo')).toBeVisible();
  await expect(p.getByText('From Jun')).toBeVisible();
  await go(p, 'Accept this swap');
  await go(p, 'Start the handoff');
  await go(p, 'I received my book');
  await expect(p.locator('dd')).toHaveText(['0', '3', '3', '3']);
  await go(p, 'Reset demo');
  await expect(p.getByRole('checkbox')).toHaveCount(2);
  await match(p);
  await go(p, 'Simulate a dropout');
  await expect(title(p)).toContainText('No new loop.');
  await expect(p.getByText('No books should move.')).toBeVisible();
  await go(p, '切换为中文');
  await go(p, 'ShelfKnot 菜单');
  await expect(p.getByRole('dialog')).toContainText('周五读书会');
  await go(p, '试试四人换书');
  await expect(p.getByRole('checkbox')).toHaveCount(3);
  await expect(p).not.toHaveURL(/table=friday/);
  await go(p, 'ShelfKnot 菜单');
  await go(p, '试试三人换书');
  await expect(p).toHaveURL(/table=friday/);
  await expect(p.getByRole('checkbox')).toHaveCount(2);
  expect(failures).toEqual([]);
});

test('zero pairs, repaired loop, fresh consent, receipt, reset', async ({ page: p }) => {
  await expect(p.getByText('No two readers match.')).toBeVisible();
  await match(p);
  await expect(title(p)).toContainText('Three books.');
  await expect(p.getByText('3 of 4')).toBeVisible();
  await go(p, 'Why this loop?');
  await expect(p.getByRole('dialog')).toContainText('only 2 first picks');
  await p.keyboard.press('Escape');
  await go(p, 'Simulate a dropout');
  await expect(title(p)).toContainText('Eli fits.');
  await expect(p.getByText('0 of 3 confirmed')).toBeVisible();
  await go(p, 'Send revised offer');
  await expect(p.getByText('2 of 3 confirmed')).toBeVisible();
  await expect(p.getByText('To Theo')).toBeVisible();
  await expect(p.getByText('From Eli')).toBeVisible();
  await go(p, 'Accept new swap');
  await expect(title(p)).toHaveText('Everyone agreed.');
  await go(p, 'Start the handoff');
  await expect(title(p)).toHaveText('Pass the books.');
  await go(p, 'I received my book');
  await expect(title(p)).toHaveText('Books in new hands.');
  await expect(p.locator('dd')).toHaveText(['0', '3', '3', '3']);
  await go(p, 'Reset demo');
  await expect(p.getByRole('checkbox')).toHaveCount(3);
});

test('unchecking a second choice makes an impossible repair visibly fail', async ({ page: p }) => {
  await p.getByRole('checkbox', { name: 'Paper Birds from Eli' }).uncheck();
  await match(p);
  await go(p, 'Simulate a dropout');
  await expect(title(p)).toContainText('No new loop.');
  await expect(p.getByText('Mina didn’t pick Paper Birds.')).toBeVisible();
  await go(p, 'Reopen wishlists');
  await expect(p.getByRole('checkbox', { name: 'Paper Birds from Eli' })).not.toBeChecked();
  await p.getByRole('checkbox', { name: 'Paper Birds from Eli' }).check();
  await match(p);
  await expect(p.getByText('3 of 3')).toBeVisible();
});

test('reader preference edits, replacement copies and direct trades', async ({ page: p }) => {
  await go(p, 'Also happy with · Make Paper Birds first pick');
  await match(p);
  await expect(p.getByText('Jun is waiting')).toBeVisible();
  await p.reload();
  await go(p, 'Edit Theo’s picks for Red Moon');
  await expect(title(p)).toContainText('Theo');
  await p.getByRole('checkbox', { name: 'The Orchard from Jun' }).check();
  await expect(p.getByText('1 direct swap possible.')).toBeVisible();
  await go(p, 'Edit book list');
  await p.getByLabel('Book title', { exact: true }).fill('The Art of Seeing');
  await p.getByLabel('Nickname').fill('Iris');
  await go(p, 'Save changes');
  await expect(title(p)).toHaveText('Iris’s picks');
  await go(p, 'Edit Jun’s picks for The Orchard');
  await expect(p.getByRole('checkbox', { name: 'The Art of Seeing from Iris' })).not.toBeChecked();
  await match(p);
  await expect(title(p)).toContainText('No swap yet.');
});

test('mobile Chinese experience, decline, and start a new demo', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await go(p, '切换为中文');
  await expect(p.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await go(p, '寻找多人交换');
  await go(p, '模拟有人退出');
  await go(p, '发出新方案');
  await expect(title(p)).toHaveText('换书方案变了');
  await expect(p.getByText('来自 Eli')).toBeVisible();
  await go(p, '这次不换了');
  await go(p, '退出本轮');
  await expect(title(p)).toContainText('没有新组合。');
  await go(p, '重置演示');
  await expect(title(p)).toHaveText('Mina 的心愿');
  await go(p, 'Switch to English');
  await expect(title(p)).toHaveText('Mina’s picks');
});

test('keyboard and accessibility on the demo, explanatory sheet and consent', async ({
  page: p,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Axe runs in Chromium');
  const check = async () => {
    const issues = (
      await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations;
    expect(issues.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
  };
  await check();
  const b = button(p, 'Edit Jun’s picks for The Orchard');
  await b.focus();
  await p.keyboard.press('Enter');
  await expect(title(p)).toHaveText('Jun’s picks');
  await match(p);
  await check();
  await go(p, 'Why this loop?');
  await check();
  await go(p, 'Explore 256 examples');
  await check();
  await p.keyboard.press('Escape');
  await go(p, 'Ask all three to confirm');
  await check();
});

test('layout fits common screen widths without clipping the books or primary action', async ({
  page: p,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Chromium size matrix');
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [412, 915],
    [768, 1024],
    [820, 850],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    const screen = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      button: document.querySelector('.primary')!.getBoundingClientRect().bottom,
      clipped: Array.from(document.querySelectorAll('.placed-book .book')).some((el) => {
        const r = el.getBoundingClientRect();
        const box = document.querySelector('.board')!.getBoundingClientRect();
        return (
          r.left < box.left - 1 ||
          r.right > box.right + 1 ||
          r.top < box.top - 1 ||
          r.bottom > box.bottom + 1
        );
      }),
    }));
    expect(screen.overflow || screen.clipped, JSON.stringify({ width, height, ...screen })).toBe(
      false,
    );
    if (height >= 667) expect(screen.button).toBeLessThanOrEqual(height + 1);
  }
});
