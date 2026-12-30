import { test, expect } from '@playwright/test';
test('live dashboard reads observed states, plays records, and flags stale data', async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  const now=new Date().toISOString();
  let stale=false;
  await page.route('**/api/live',route=>route.fulfill({json:{schema:1,day:now.slice(0,10),updatedAt:stale?'2000-01-01T00:00:00Z':now,state:{E1:{state:'running',source:'EC2',observedAt:now},E2:{state:'ALARM',source:'CloudWatch',observedAt:now},E3:{state:'MISSING',source:'EC2 Security Group',observedAt:now},E4:{state:'AVAILABLE',source:'S3',observedAt:now,bytes:123}},health:{EC2:'OK','GitHub Issues':'UNAVAILABLE'},events:[{id:'1',type:'E3',source:'AWS Config',state:'MISSING',timestamp:now,kind:'record'},{id:'2',type:'E4',source:'GitHub Issues',state:'REPORTED',timestamp:now,kind:'notification',issue:48}]}}));
  await page.goto('/');
  await page.getByRole('button',{name:'當日 Live'}).click();
  await expect(page.getByText('收集器已連線')).toBeVisible();
  await expect(page.locator('.live-resource').filter({hasText:'遊戲防火牆'})).toContainText('遊戲規則缺失');
  await page.getByRole('button',{name:'播放',exact:true}).click();
  await expect(page.locator('.live-evidence')).toContainText('E3');
  await expect(page.locator('.live-evidence')).toContainText('Issue #48');
  stale=true;
  await expect(page.getByText('收集器未連線／資料過期')).toBeVisible({timeout:8000});
  await expect(page.locator('.live-resource').filter({hasText:'遊戲防火牆'})).toContainText('未確認');
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
