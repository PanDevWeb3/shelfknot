import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

test('the film can be replayed from a local file without a server', async ({ page, context }) => {
  await context.setOffline(true);
  const url = pathToFileURL(resolve('out/ShelfKnot.html'));
  url.searchParams.set('table', 'friday');
  await page.goto(url.href);
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await page.getByRole('button', { name: 'Find a group swap' }).click();
  await expect(page.getByText('3 of 3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ask all three to confirm' }).click();
  await expect(page.getByText('From Jun')).toBeVisible();
  await expect(page.getByText('To Theo')).toBeVisible();
});

test('the standalone file works with the network disabled and never contacts a server', async ({
  page,
  context,
}) => {
  const failures: string[] = [],
    requests: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message.slice(0, 140)));
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url());
  });
  await context.setOffline(true);
  await page.goto(pathToFileURL(resolve('out/ShelfKnot.html')).href);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const main = page.getByRole('heading', { level: 1 });
  await expect(main).toHaveText('Mina’s picks');
  await expect(page.getByRole('button', { name: 'Invite' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Blue Hour', exact: true })).toBeVisible();
  await page.evaluate(() => Promise.all([...document.images].map((im) => im.decode())));
  await expect(page.locator('.board .book img')).toHaveCount(4);
  await click('Find a group swap');
  await click('Simulate a dropout');
  await expect(main).toContainText('Eli fits.');
  await click('Send revised offer');
  await click('Accept new swap');
  await click('Start the handoff');
  await click('I received my book');
  await expect(main).toContainText('Books in new hands.');
  await click('Try another example');
  await click('Try these picks');
  await click('切换为中文');
  await click('寻找多人交换');
  await expect(main).toContainText('四本书');
  expect(failures).toEqual([]);
  expect(requests).toEqual([]);
});
