// Run with: node scripts/verify-homepage.cjs <playwright-module> <chrome-exe> [url]
// A separate headless test profile; never attaches to the user's Chrome profile.
const { chromium } = require(process.argv[2] || 'playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve('docs/homepage-captures');
const base = process.argv[4] || 'http://127.0.0.1:5176/home';

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.argv[3], headless: true });
  const report = [];
  try {
    for (const [width, height] of [[1440,955],[1612,884],[1024,600],[390,844],[320,568],[812,375]]) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://api.open-meteo.com/**', route => route.fulfill({ json: { current: {weather_code:3,cloud_cover:100,precipitation:0,temperature_2m:28} } }));
      await page.goto(base);
      await page.getByRole('heading', {name:'Aditya Sadashiv'}).waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      const metrics = await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          mascot: box('.mascot-control'), rail: box('.profile-rail'),
          bio: box('.profile-bio'), interests: box('.profile-interests'),
          links: box('.workspace-footer'), story:box('.workspace-empty-state'),
          bodyFont: getComputedStyle(document.querySelector('.profile-bio-copy')).fontSize,
          loadedAssets: [...document.images].map(image => ({src:image.getAttribute('src'), width:image.naturalWidth, height:image.naturalHeight, rendered:image.getBoundingClientRect().toJSON()})),
          masks: [...document.querySelectorAll('.quick-link-glyph,.external-link-icon')].map(el => ({mask:getComputedStyle(el).maskImage,box:el.getBoundingClientRect().toJSON()})),
          interLoaded: document.fonts.check('15px Inter'),
        };
      });
      assert.equal(metrics.overflow,false,`${width}: horizontal overflow`);
      assert.ok(metrics.loadedAssets.every(asset=>asset.width>0&&asset.height>0),`${width}: broken image`);
      assert.equal(metrics.bodyFont,'15px');
      assert.ok(metrics.masks.every(asset=>asset.mask!=='none'&&asset.box.width>0));
      if(width===1440) {
        assert.equal(metrics.mascot.x,1322);
        assert.equal(metrics.mascot.y,810);
        assert.equal(metrics.mascot.width,110);
        assert.equal(metrics.rail.width,344);
      }
      const stem = `${width}x${height}`;
      if([1440,390].includes(width)) await page.screenshot({path:path.join(output,`${stem}-closed.png`),fullPage:width<1024});
      const trigger = page.getByRole('button',{name:'Open accessibility settings',exact:true});
      await trigger.click();
      const dialog = page.getByRole('dialog',{name:'Accessibility preferences'});
      await dialog.waitFor();
      const panel = await dialog.boundingBox();
      assert.ok(panel.x>=0&&panel.y>=0&&panel.x+panel.width<=width+1&&panel.y+panel.height<=height+1,`${stem}: menu outside viewport`);
      assert.equal(await page.getByRole('switch').count(),5);
      if([1440,390,812].includes(width)) await page.screenshot({path:path.join(output,`${stem}-open.png`)});
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      assert.ok(await trigger.evaluate(el=>document.activeElement===el),`${stem}: focus was not returned`);
      await page.keyboard.press('Space');
      await dialog.waitFor();
      await page.getByRole('switch',{name:'Larger text'}).click();
      const enlarged = await page.locator('.profile-bio-copy').evaluate(el=>getComputedStyle(el).fontSize);
      assert.equal(enlarged,'20px');
      const largePanel=await dialog.boundingBox();
      assert.ok(largePanel.y>=0&&largePanel.y+largePanel.height<=height+1);
      for (const name of ['Reduced motion','Higher contrast','Stronger focus','No sound']) {
        const control=page.getByRole('switch',{name,exact:true});
        const before=await control.getAttribute('aria-checked');
        await control.click();
        assert.equal(await control.getAttribute('aria-checked'),before==='true'?'false':'true');
        await control.click();
        assert.equal(await control.getAttribute('aria-checked'),before);
      }
      await page.getByRole('button',{name:'Reset visual preferences'}).click();
      await page.keyboard.press('Escape');
      await trigger.click();
      await page.mouse.click(width/2,12);
      await dialog.waitFor({state:'hidden'});
      assert.deepEqual(errors,[]);
      report.push({viewport:[width,height],...metrics,panel,checks:'images, masks, overflow, menu bounds, 5 switches, Escape focus return, keyboard opening, large text, reset, outside-click dismissal',errors});
      await context.close();
    }
    const motionPage = await browser.newPage({viewport:{width:1440,height:955},reducedMotion:'no-preference'});
    await motionPage.goto(base);
    await motionPage.waitForFunction(()=>document.querySelector('.mascot-pose.is-visible')?.getAttribute('src')?.includes('Curl_02'));
    await motionPage.screenshot({path:path.join(output,'1440x955-animated.png')});
    await motionPage.getByRole('button',{name:'Open accessibility settings',exact:true}).click();
    await motionPage.waitForFunction(()=>document.querySelector('.accessibility-panel')&&Number(getComputedStyle(document.querySelector('.accessibility-panel')).opacity)>.999);
    await motionPage.screenshot({path:path.join(output,'1440x955-animated-open.png')});
    await motionPage.keyboard.press('Escape');
    await motionPage.getByRole('dialog').waitFor({state:'hidden'});
    await motionPage.close();
    await fs.writeFile(path.join(output,'verification.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report.map(({viewport,mascot,panel,interLoaded})=>({viewport,mascot,panel,interLoaded})),null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
