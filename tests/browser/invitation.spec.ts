import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('the invitation prints only public details and a disconnected screen recovers', async ({
  page: p,
  browserName,
  context,
}, info) => {
  test.skip(browserName !== 'chromium', 'PDF compatibility check in Chromium');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('/');
  const click = (name: string) => p.getByRole('button', { name, exact: true }).click();
  await click('Invite');
  await p.getByLabel('Club name', { exact: true }).fill('The Reading Room');
  await p.getByLabel('Your nickname', { exact: true }).fill('Secret reader');
  await p.getByLabel('Book you’re bringing', { exact: true }).fill('My Private Title');
  await click('Create & invite');
  await expect(p.getByRole('button', { name: 'Print table card' })).toBeVisible();
  const code = (await p.locator('.big-code').innerText()).replaceAll(' ', '');
  await expect(p).toHaveURL(new RegExp('/room/' + code + '$'));
  const card = p.locator('.table-card');
  await expect(card).not.toBeVisible();
  for (const language of ['en', 'zh']) {
    await p.emulateMedia({ media: 'print' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('The Reading Room');
    await expect(card).not.toContainText('Secret reader');
    await expect(card).not.toContainText('My Private Title');
    await expect(card).toContainText(code);
    await expect(p.locator('.workspace')).not.toBeVisible();
    await expect(p.locator('.invite-sheet')).not.toBeVisible();
    const path = info.outputPath('invitation-' + language + '.pdf');
    await p.pdf({
      path,
      format: 'A4',
      margin: { top: '12mm', bottom: '12mm', left: '14mm', right: '14mm' },
    });
    const content = await readFile(path);
    expect(content.toString('ascii', 0, 5)).toBe('%PDF-');
    await p.emulateMedia({ media: 'screen' });
    await click(language === 'en' ? 'Close' : '关闭');
    if (language === 'en') {
      await click('切换为中文');
      await click('邀请');
      await expect(p.getByRole('button', { name: '打印邀请卡' })).toBeVisible();
    }
  }
  await click('Switch to English');
  try {
    await context.setOffline(true);
    await expect(p.getByText('Connection lost. Wait before passing books.')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(p.getByText('Connection lost. Wait before passing books.')).toHaveCount(0);
  await expect(p.getByRole('heading', { level: 1 })).toHaveText('Your picks');
  await p.reload();
  await expect(p.getByRole('heading', { level: 1 })).toHaveText('Your picks');
  expect(p.url()).toContain(code);
});
