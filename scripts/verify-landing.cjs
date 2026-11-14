// Isolated Chromium QA: node scripts/verify-landing.cjs <playwright-module> <chrome-exe> [url]
const { chromium } = require(process.argv[2] || 'playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.argv[4] || 'http://127.0.0.1:5176/';
const output = path.resolve('docs/landing-v2-captures');

(async () => {
  await fs.mkdir(output, {recursive:true});
  const browser = await chromium.launch({executablePath:process.argv[3],headless:true});
  const report=[];
  try {
    for(const [width,height] of [[1776,946],[1440,955],[1366,768],[1100,768],[1024,768],[768,1024],[390,844],[320,568],[812,375]]) {
      const context = await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
      // A preference saved by the old version must no longer change the lighting.
      await context.addInitScript(()=>localStorage.setItem('portfolio-landing-environment','night'));
      const page=await context.newPage();
      await page.clock.setFixedTime(new Date('2026-11-14T10:00:00'));
      const errors=[]; const audioRequests=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(r.url().includes('/audio/')) audioRequests.push(r.url())});
      await page.goto(base);
      await page.getByRole('heading',{name:'ADITYA SADASHIV',exact:true}).waitFor();
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('.notebook-word')].map(el=>new Promise((resolve,reject)=>{
        const image=new Image(); image.onload=resolve; image.onerror=reject;
        image.src=getComputedStyle(el).backgroundImage.slice(5,-2);
      }))));
      assert.deepEqual(audioRequests,[],'Audio must not load before opt-in');
      assert.equal(await page.getByRole('link',{name:'Optimas.AI Inc',exact:true}).getAttribute('href'),'https://www.optimas.ai/');
      assert.equal(await page.getByRole('link',{name:'Brandon Strittmatter',exact:true}).getAttribute('href'),'https://burcs.dev/');
      assert.equal(await page.getByRole('link',{name:'Go to my portfolio →',exact:true}).getAttribute('href'),'/home');
      for(const name of ['Optimas.AI Inc','Brandon Strittmatter']) {
        assert.equal(await page.getByRole('link',{name,exact:true}).getAttribute('target'),'_blank');
        assert.ok((await page.getByRole('link',{name,exact:true}).getAttribute('rel')).includes('noopener'));
      }
      assert.equal(await page.getByRole('link',{name:'Go to my portfolio →',exact:true}).getAttribute('target'),null);
      if(width===1776) {
        for(const [name,url] of [['Optimas.AI Inc','https://www.optimas.ai/'],['Brandon Strittmatter','https://burcs.dev/']]) {
          await context.route(url,route=>route.fulfill({body:'External link test',contentType:'text/html'}));
          const popupPromise=context.waitForEvent('page');
          // Click actual ink: an inline link spanning lines can have a union box
          // whose center falls in the space between its clickable fragments.
          await page.getByRole('link',{name,exact:true}).locator('.notebook-word').first().click();
          const popup=await popupPromise;
          await popup.waitForLoadState();
          assert.equal(popup.url(),url); assert.equal(page.url(),base);
          await popup.close();
        }
        await page.evaluate(()=>scrollTo(0,0));
      }
      const metrics=await page.evaluate(()=>({
        overflow:document.documentElement.scrollWidth>innerWidth,
        book:document.querySelector('.notebook').getBoundingClientRect().toJSON(),
        words:[...document.querySelectorAll('.notebook-word')].map(el=>({text:el.textContent,box:el.getBoundingClientRect().toJSON()})),
        blankPage:getComputedStyle(document.querySelector('.notebook-page-right')).display,
        transition:getComputedStyle(document.querySelector('.notebook-light')).transitionDuration,
      }));
      assert.equal(metrics.overflow,false,`${width}: horizontal overflow`);
      assert.equal(metrics.book.x,0); assert.equal(metrics.book.y,0); assert.equal(metrics.book.width,width);
      assert.ok(metrics.book.height>=height,`${width}: notebook must fill the viewport`);
      assert.ok(metrics.words.every(w=>w.box.x>=0&&w.box.right<=width),`${width}: writing outside viewport`);
      assert.equal(metrics.transition,'0s','Reduced motion transition');
      assert.equal(await page.getByRole('combobox').count(),0,'No light selector');
      assert.equal(await page.locator('.notebook-light').count(),1,'Only the morning map is rendered');
      assert.equal(await page.locator('[aria-pressed="true"] .notebook-sound-check').count(),1);
      assert.equal(await page.getByRole('button',{name:'Sound off',exact:true}).locator('svg').evaluate(el=>getComputedStyle(el).visibility),'visible');
      assert.equal(await page.getByRole('button',{name:'Sound on',exact:true}).locator('svg').evaluate(el=>getComputedStyle(el).visibility),'hidden');
      assert.equal(await page.locator('#notebook-sound-status').textContent(),'','No separate on/off caption');
      await page.waitForFunction(()=>document.querySelector('.notebook-light').width>1);
      if([1776,1440,390,320].includes(width)) await page.screenshot({path:path.join(output,`${width}-morning.png`),fullPage:true});
      await page.reload();
      assert.equal(await page.getByRole('button',{name:'Sound on',exact:true}).getAttribute('aria-pressed'),'false','Sound must default off');
      await page.getByRole('link',{name:'Go to my portfolio →',exact:true}).focus();
      assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'solid');
      await page.keyboard.press('Enter');
      await page.waitForURL('**/home');
      await page.locator('.profile-rail').waitFor();
      await page.getByRole('button',{name:'Open accessibility settings',exact:true}).click();
      await page.getByRole('dialog',{name:'Accessibility preferences'}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({state:'hidden'});
      await page.goBack();
      await page.locator('.notebook').waitFor();
      assert.deepEqual(errors,[]);
      report.push({viewport:[width,height],...metrics,errors});
      await context.close();
    }
    // Device-local dusk/dawn updates automatically without a visible selector.
    const clockContext=await browser.newContext({timezoneId:'Asia/Kolkata',reducedMotion:'reduce'});
    const clockPage=await clockContext.newPage();
    await clockPage.clock.install({time:new Date('2026-11-14T17:59:59+05:30')});
    await clockPage.goto(base);
    await clockPage.waitForFunction(()=>document.querySelector('canvas').width>1);
    const morningImage=await clockPage.locator('canvas').evaluate(el=>el.toDataURL());
    await clockPage.clock.runFor(31_000);
    assert.equal(await clockPage.locator('main').getAttribute('data-environment'),'evening');
    assert.notEqual(await clockPage.locator('canvas').evaluate(el=>el.toDataURL()),morningImage);
    await clockPage.clock.setSystemTime(new Date('2026-11-15T06:00:00+05:30'));
    await clockPage.clock.runFor(31_000);
    assert.equal(await clockPage.locator('main').getAttribute('data-environment'),'morning');
    await clockContext.close();
    // Resizing the same document must update the lighting map and preserve edge-to-edge paper.
    const resizePage=await browser.newPage({viewport:{width:1440,height:955},reducedMotion:'reduce'});
    await resizePage.goto(base);
    await resizePage.setViewportSize({width:390,height:844});
    await resizePage.waitForFunction(()=>document.querySelector('canvas').width===390);
    assert.equal(await resizePage.locator('.notebook').evaluate(el=>el.getBoundingClientRect().width),390);
    await resizePage.setViewportSize({width:1440,height:955});
    await resizePage.waitForFunction(()=>document.querySelector('canvas').width===440);
    await resizePage.close();
    await fs.writeFile(path.join(output,'verification.json'),JSON.stringify(report,null,2));
    console.log('PASS: nine sizes; edge-to-edge notebook; automatic dusk/dawn; ink checkmarks; no selector/caption; external/same-tab links; handwriting assets; reduced motion; audio off/no request; Home/menu navigation; dynamic resizing.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
