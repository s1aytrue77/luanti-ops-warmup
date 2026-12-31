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
  await expect(page.getByRole('heading', { name: '玩家連線成功（R3 驗證）' })).toBeVisible();
  await expect(page.getByText('2026-12-28 13:53', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /13:40:27.*Lambda END · 執行失敗/ }).click();
  await expect(page.getByText('AttributeError', { exact: true })).toBeVisible();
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
  await expect(page.getByText('未開 Issue：當時 token 尚未設定')).toBeVisible();
  await expect(page.getByText('59.5 秒')).toBeVisible();
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'screenshots/mobile.png', fullPage: true, animations: 'disabled' });
});

for (const viewport of [{ width: 1440, height: 1050 }, { width: 390, height: 844 }]) {
  test(`E4 replay and evidence at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByLabel('事故', { exact: true }).selectOption('E4-1');
    await expect(page.getByRole('heading', { name: '原備份版本存在' })).toBeVisible();
    await expect(page.getByText('6.403 秒', { exact: true })).toBeVisible();
    await expect(page.getByText('0.920 秒', { exact: true })).toBeVisible();
    await expect(page.getByText('7.323 秒', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /DeleteMarker 建立/ }).click();
    await expect(page.getByText('備份不可用（推定）', { exact: true })).toBeVisible();
    await expect(page.getByText('回放至此尚未出現通報證據')).toBeVisible();
    await page.getByRole('button', { name: /S3 自動還原完成/ }).click();
    await expect(page.getByRole('heading', { name: 'S3 自動還原完成' })).toBeVisible();
    await page.getByRole('button', { name: /原備份完整性驗證/ }).click();
    await expect(page.getByText('14,332,519 bytes')).toBeVisible();
    await expect(page.getByText('原版本、大小、位元組、SHA-256 一致；DeleteMarker 已不存在；封存檔驗證成功')).toBeVisible();
    await expect(page.getByRole('link', { name: '已確認自動建立 #48' })).toBeVisible();
    await page.getByLabel('事件時區').selectOption('UTC');
    await expect(page.getByText('2026-12-30 05:02:11.114', { exact: true })).toBeVisible();
    expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: `screenshots/e4-${viewport.width === 390 ? 'mobile' : 'desktop'}.png`, fullPage: true, animations: 'disabled' });
    await page.getByLabel('事故', { exact: true }).selectOption('E3-1');
    await expect(page.getByRole('heading', { name: '組態記錄 · 規則存在' })).toBeVisible();
  });
}
