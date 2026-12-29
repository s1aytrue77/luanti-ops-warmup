import { expect, test } from '@playwright/test';

test('desktop playback, evidence, time zone and screenshots', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Infrastructure Replay' })).toBeVisible();
  await expect(page.getByText('2026-12-28 21:37:16.025000')).toBeVisible();
  await page.getByLabel('事件時區').selectOption('UTC');
  await expect(page.getByText('2026-12-28 13:37:16.025000')).toBeVisible();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.getByRole('heading', { name: '移除規則 API 成功' })).toBeVisible();
  await page.getByRole('button', { name: '上一步' }).click();
  await page.getByLabel('速度').selectOption('4');
  await page.getByRole('button', { name: '播放', exact: true }).click();
  await expect(page.getByRole('button', { name: '暫停' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '組態記錄 · 規則存在' })).toBeHidden();
  await page.getByRole('button', { name: '暫停' }).click();
  await expect(page.getByRole('button', { name: '播放', exact: true })).toBeVisible();
  const slider = page.getByRole('slider');
  await slider.click({ position: { x: 8, y: 8 } });
  const track = (await slider.boundingBox())!;
  await page.mouse.move(track.x + 8, track.y + track.height / 2);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width - 8, track.y + track.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '下一步' })).toBeDisabled();
  await slider.focus();
  await slider.press('End');
  await expect(page.getByRole('button', { name: '下一步' })).toBeDisabled();
  await page.getByRole('button', { name: '重設' }).click();
  await page.getByRole('button', { name: /組態記錄 · 規則缺失/ }).click();
  await expect(page.getByRole('heading', { name: '組態記錄 · 規則缺失' })).toBeVisible();
  await page.getByText('去識別化 JSON').click();
  await expect(page.getByText(/"gamePortRulePresent": false/)).toBeVisible();
  await page.screenshot({ path: 'screenshots/desktop.png', fullPage: true, animations: 'disabled' });
});

test('mobile incident switch, failed API and no horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('事故', { exact: true }).selectOption('E3-2');
  await expect(page.getByRole('heading', { name: '移除規則失敗' })).toBeVisible();
  await expect(page.getByText('Client.InvalidPermission.NotFound', { exact: true })).toBeVisible();
  await expect(page.getByText('未驗證／未找到對應 Issue')).toBeVisible();
  await expect(page.getByText('59.5 秒')).toBeVisible();
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'screenshots/mobile.png', fullPage: true, animations: 'disabled' });
});
