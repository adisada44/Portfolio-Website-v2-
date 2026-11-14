// Usage matches verify-homepage.cjs. Audits the entire animation, not one pose.
const { chromium } = require(process.argv[2] || 'playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const output=path.resolve('docs/homepage-captures/mascot-stability');
const base=process.argv[4] || 'http://127.0.0.1:5176/home';

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.argv[3],headless:true});
  const report=[];
  try {
    for (const [width,height] of [[1440,955],[390,844]]) {
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
      await page.clock.install();
      await page.goto(base);
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(im=>im.decode()));});
      await page.clock.pauseAt(new Date(Date.now()+1000));
      const inspect=()=>page.locator('.mascot-pose.is-visible').evaluate(el=>({
        src:el.getAttribute('src'),natural:[el.naturalWidth,el.naturalHeight],
        rect:el.getBoundingClientRect().toJSON(),transform:getComputedStyle(el).transform,
        control:document.querySelector('.mascot-control').getBoundingClientRect().toJSON(),
      }));
      const frames=[];
      for(let i=0;i<40;i++) {
        await page.clock.runFor(220);
        const metric=await inspect(); frames.push(metric);
        assert.deepEqual(metric.natural,[1254,1254]);
        assert.ok(Math.abs(metric.rect.width-metric.control.height*.93)<.05,'Square canvas must not be clamped by the global image max-width');
        assert.ok(Math.abs(metric.rect.width-metric.rect.height)<.01,'Every frame must render as a square');
        const reference=frames[0].rect;
        for (const key of ['x','y','width','height']) assert.ok(Math.abs(metric.rect[key]-reference[key])<.01,`${width}: changed ${key}`);
        if(width===1440) await page.screenshot({path:path.join(output,`frame-${String(i).padStart(2,'0')}.png`),clip:{x:width-200,y:height-260,width:200,height:260}});
      }
      assert.equal(new Set(frames.map(f=>f.src)).size,6);
      const trigger=page.getByRole('button',{name:'Open accessibility settings',exact:true});
      await trigger.click(); await page.mouse.move(0,0); await page.clock.runFor(600);
      const attentive=await inspect();
      for(const key of ['x','y','width','height']) assert.ok(Math.abs(attentive.rect[key]-frames[0].rect[key])<.01,`${width}: menu pose changed ${key}`);
      await page.getByRole('switch',{name:'Reduced motion'}).click();
      await page.keyboard.press('Escape'); await page.clock.runFor(500);
      const resting=await inspect(); await page.clock.runFor(5000);
      assert.deepEqual(await inspect(),resting);
      await page.screenshot({path:path.join(output,`${width}-stable-full-page.png`)});
      report.push({viewport:[width,height],uniqueFrames:6,frames,attentive,reducedMotion:'static across 5 seconds',geometry:'identical across four complete loops and menu pose'});
      await page.close();
    }
    await fs.writeFile(path.join(output,'verification.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report.map(({viewport,uniqueFrames,geometry,reducedMotion})=>({viewport,uniqueFrames,geometry,reducedMotion})),null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
