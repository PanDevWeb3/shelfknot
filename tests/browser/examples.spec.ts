import { test, expect } from '@playwright/test';

test('all four families of examples load as editable tables', async ({ page }) => {
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  const click = (name: string | RegExp) => button(name).click();
  for (const [family, title] of [
    [/A pair can swap/, 'Two books.'],
    [/Three-way only/, 'Three books.'],
    [/Four-way only/, 'Four books.'],
    [/No possible swap/, 'No swap yet.'],
  ] as const) {
    await page.goto('/?examples=1');
    await expect(page.getByText('What pairs miss')).toBeVisible();
    await click(family);
    await expect(button(family)).toHaveAttribute('aria-pressed', 'true');
    const initial = await page.locator('.table-example ul').innerText();
    await click('Next example');
    await expect(page.locator('.table-example ul')).not.toHaveText(initial, { useInnerText: true });
    await click('Previous example');
    await expect(page.locator('.table-example ul')).toHaveText(initial, { useInnerText: true });
    await click('Try these picks');
    await expect(page).toHaveURL(/\?table=\d+$/);
    await page.reload();
    if (title === 'Four books.')
      await expect(page.getByRole('checkbox', { name: 'Paper Birds from Eli' })).toBeChecked();
    await click('Find a group swap');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title);
  }
  await click('Reset demo');
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await expect(page).not.toHaveURL(/table=/);
  await click('Find a group swap');
  await click('Why this loop?');
  await click('Explore 256 examples');
  await expect(page.locator('.table-example li')).toHaveCount(4);
});

test('the small-screen Chinese example is navigable and remains separate from the original demo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/?examples=1&lang=zh');
  await expect(page.getByText('两人互换会错过什么？')).toBeVisible();
  await page.getByRole('button', { name: /只能四人换/ }).click();
  await page.getByRole('button', { name: '试试这组选择' }).click();
  await page.getByRole('button', { name: '寻找多人交换' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('四本书');
  await expect(page.locator('.board .arrow-line')).toHaveCount(4);
  await expect(page.locator('.board .placed-book:not(.concealed)')).toHaveCount(4);
  await page.getByRole('button', { name: 'ShelfKnot 菜单' }).click();
  await page.getByRole('button', { name: '重置演示' }).click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2);
});
