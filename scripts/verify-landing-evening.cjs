const { chromium } = require(process.argv[2] || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.argv[4] || 'http://127.0.0.1:5176/';
const output = 'docs/landing-evening-captures';
(async () => {
  await fs.mkdir(output, {recursive:true});
  const browser = await chromium.launch({executablePath:process.argv[3],headless:true});
  const errors=[];
  try {
    for (const [width,height] of [[1440,955],[1024,768],[390,844],[320,568]]) {
      const page = await browser.newPage({viewport:{width,height},timezoneId:'Asia/Kolkata',reducedMotion:'reduce'});
      page.on('pageerror',e=>errors.push(e.message));
      await page.clock.setFixedTime(new Date('2026-11-14T20:00:00+05:30'));
      await page.goto(base);
      await page.waitForFunction(()=>document.querySelector('canvas')?.width>1);
      assert.equal(await page.locator('main').getAttribute('data-environment'),'evening');
      assert.equal(await page.getByRole('combobox').count(),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('.notebook-word')].map(el=>new Promise(resolve=>{
        const img=new Image();img.onload=resolve;img.src=getComputedStyle(el).backgroundImage.slice(5,-2);
      }))));
      await page.screenshot({path:`${output}/${width}-evening.png`,fullPage:true});
      if(width===1440) {
        const light=await page.locator('canvas').evaluate(el=>{
          const ctx=el.getContext('2d');
          return [.25,.75].map(x=>[...ctx.getImageData(Math.floor(el.width*x),Math.floor(el.height*.5),1,1).data]);
        });
        assert.ok(light[0][0]>light[1][0]+60,'Writing page receives the main lamplight');
        assert.ok(light[0][0]>light[0][2],'Warm lamp');
        assert.ok(light[1][2]>light[1][0],'Cool ambient on blank page');
      }
      await page.close();
    }
    // Same absolute instant, different local time zones: no forced India time.
    for(const [timezone,expected] of [['Asia/Kolkata','evening'],['America/New_York','morning']]) {
      const page=await browser.newPage({timezoneId:timezone});
      await page.clock.setFixedTime(new Date('2026-11-14T15:00:00Z'));
      await page.goto(base);
      assert.equal(await page.locator('main').getAttribute('data-environment'),expected);
      await page.close();
    }
    const page=await browser.newPage({timezoneId:'Asia/Kolkata'});
    page.on('pageerror',e=>errors.push(e.message));
    const requests=[];
    page.on('request',r=>{if(r.url().includes('/landing/audio/'))requests.push(r.url())});
    await page.addInitScript(()=>{
      window.probe={contexts:[],sources:[]};
      const Original=window.AudioContext;
      window.AudioContext=class extends Original {
        constructor(...args){super(...args);window.probe.contexts.push(this)}
        createBufferSource(){
          const source=super.createBufferSource();window.probe.sources.push(source);
          source.addEventListener('ended',()=>source.finished=true);
          return source;
        }
      };
    });
    const setTime=async(time)=>{
      await page.clock.setFixedTime(new Date(time));
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    };
    await page.clock.setFixedTime(new Date('2026-11-14T17:59:00+05:30'));
    await page.goto(base);
    assert.deepEqual(requests,[]);
    await page.getByRole('button',{name:'Sound on',exact:true}).click();
    await page.waitForFunction(()=>window.probe.sources.length===1);
    assert.ok(requests[0].endsWith('morning-birds-audible-loop.mp3'));
    await setTime('2026-11-14T18:00:00+05:30');
    await page.waitForFunction(()=>window.probe.sources.length===2&&window.probe.sources[0].finished);
    assert.ok(requests[1].endsWith('evening-ambient-loop.mp3'));
    assert.equal(await page.evaluate(()=>window.probe.contexts.length),1,'Keep gesture-unlocked context');
    assert.equal(await page.evaluate(()=>window.probe.sources[1].loop),true);
    assert.ok(Math.abs(await page.evaluate(()=>window.probe.sources[1].buffer.duration)-13)<.02);
    await page.getByRole('button',{name:'Sound off',exact:true}).click();
    await page.waitForFunction(()=>window.probe.contexts[0].state==='suspended');
    await setTime('2026-11-15T06:00:00+05:30');
    assert.equal(await page.getByRole('button',{name:'Sound off',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>window.probe.sources.length),2,'Dawn does not turn sound on');
    await page.getByRole('button',{name:'Sound on',exact:true}).click();
    await page.waitForFunction(()=>window.probe.sources.length===3);
    assert.equal(requests.length,2,'Decoded tracks are reused');
    // Cancel a dusk swap partway through its fade; it must not restart after Off.
    await setTime('2026-11-15T18:00:00+05:30');
    await page.getByRole('button',{name:'Sound off',exact:true}).click();
    await page.waitForFunction(()=>window.probe.contexts[0].state==='suspended');
    assert.equal(await page.evaluate(()=>window.probe.sources.length),3);
    assert.deepEqual(errors,[]);
    await fs.writeFile(`${output}/verification.json`,JSON.stringify({errors,requests,checks:['four responsive evening captures','device-local time zones','no selector','warm writing/cool blank page','real audio dusk swap','one context','13-second loop','off retained at dawn','cached audio','cancelled swap stays off']},null,2));
    console.log('PASS: evening layouts, device-local clock, dusk audio switching, off retained, cancelled swap, loop/cache, no browser errors.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
