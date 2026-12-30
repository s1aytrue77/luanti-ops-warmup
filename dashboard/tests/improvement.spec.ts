import { test, expect } from '@playwright/test';

for(const viewport of [{width:1280,height:630},{width:1366,height:768},{width:1920,height:1080}]){
  test('improvement replay fits all 18 stages at '+viewport.width+'x'+viewport.height,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/improvement-preview.html');
    const steps=page.locator('.im-step');
    await expect(steps).toHaveCount(18);
    for(let i=0;i<18;i++){
      await steps.nth(i).click();
      await expect(steps.nth(i)).toHaveAttribute('aria-current','step');
      await expect(page.locator('.im-node')).toHaveCount(14);
      expect(await page.evaluate(()=>{
        const detail=document.querySelector('.im-detail')!;
        const map=document.querySelector('.im-cloud')!;
        return Math.max(document.documentElement.scrollHeight-innerHeight,detail.scrollHeight-detail.clientHeight,map.scrollHeight-map.clientHeight);
      })).toBeLessThanOrEqual(2);
    }
    await expect(page.getByText('本階段改善')).toBeVisible();
    await expect(page.getByText('即時監控本機驗證').first()).toBeVisible();
    await page.getByRole('button',{name:'重設'}).click();
    await expect(steps.first()).toHaveAttribute('aria-current','step');
    await page.getByRole('button',{name:'播放'}).click();
    await expect(steps.nth(1)).toHaveAttribute('aria-current','step',{timeout:5000});
    await page.getByRole('button',{name:'暫停'}).click();
  });
}
test('raw config link preserves historical snapshots',async({page})=>{
  await page.goto('/improvement-preview.html');
  await page.getByRole('link',{name:'Config 原始快照'}).click();
  await expect(page.locator('.ev-event')).toHaveCount(5);
  await page.locator('.ev-event').nth(1).click();
  await expect(page.locator('.ev-evidence')).toContainText('欄位變更');
  await page.getByRole('link',{name:'改善歷程'}).click();
  await expect(page.locator('.im-step')).toHaveCount(18);
});
