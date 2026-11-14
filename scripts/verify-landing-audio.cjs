const { chromium } = require(process.argv[2] || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base=process.argv[4] || 'http://127.0.0.1:5176/';
(async()=>{
  const browser=await chromium.launch({executablePath:process.argv[3],headless:true});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await context.addInitScript(()=>{
      window.audioProbe={contexts:[],sources:[],gains:[]};
      const RealAudioContext=window.AudioContext;
      window.AudioContext=class extends RealAudioContext {
        constructor(...args){super(...args);window.audioProbe.contexts.push(this)}
        createGain(){const gain=super.createGain();window.audioProbe.gains.push(gain);return gain}
        createBufferSource(){const source=super.createBufferSource();window.audioProbe.sources.push(source);return source}
      };
    });
    const page=await context.newPage();
    // This suite verifies the normalized morning recording; evening retains
    // source amplitude and uses unity gain, covered by the evening suite.
    await page.clock.setFixedTime(new Date('2026-11-14T10:00:00'));
    const errors=[];const audioRequests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if(request.url().includes('/landing/audio/'))audioRequests.push(request.url())});
    await page.goto(base);
    const sound=page.getByRole('button',{name:'Sound on',exact:true});
    const soundOff=page.getByRole('button',{name:'Sound off',exact:true});
    assert.equal(await page.evaluate(()=>window.audioProbe.contexts.length),0);
    assert.deepEqual(audioRequests,[]);
    await sound.focus();
    await page.keyboard.press('Enter');
    assert.equal(await sound.getAttribute('aria-pressed'),'true');
    assert.equal(await sound.locator('svg').evaluate(el=>getComputedStyle(el).visibility),'visible');
    assert.equal(await soundOff.locator('svg').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    assert.equal(await page.locator('#notebook-sound-status').textContent(),'');
    await page.waitForFunction(()=>window.audioProbe.sources.length===1&&window.audioProbe.gains[0].gain.value>.119);
    const initial=await page.evaluate(()=>({state:window.audioProbe.contexts[0].state,loop:window.audioProbe.sources[0].loop,duration:window.audioProbe.sources[0].buffer.duration,gain:window.audioProbe.gains[0].gain.value}));
    assert.equal(initial.state,'running');assert.equal(initial.loop,true);assert.ok(Math.abs(initial.duration-13)<.02);assert.ok(initial.gain<=.121);
    await page.locator('.notebook-controls').screenshot({path:'docs/landing-v2-captures/sound-on.png'});
    await sound.click();
    assert.equal(await sound.getAttribute('aria-pressed'),'true','Sound on must not toggle sound off');
    assert.equal(await page.evaluate(()=>window.audioProbe.sources.length),1,'Repeated Sound on must not create duplicate playback');
    await soundOff.click();
    await page.waitForFunction(()=>window.audioProbe.contexts[0].state==='suspended');
    // A suspended context outputs silence; its AudioParam getter may still hold
    // the preceding render quantum. Check the fade reached its final tiny tail.
    assert.ok(await page.evaluate(()=>window.audioProbe.gains[0].gain.value<.01));
    await sound.click();
    await page.waitForFunction(()=>window.audioProbe.contexts[0].state==='running');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForFunction(()=>window.audioProbe.contexts[0].state==='suspended');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));});
    await page.waitForFunction(()=>window.audioProbe.contexts[0].state==='running');
    await soundOff.click();
    await page.waitForFunction(()=>window.audioProbe.contexts[0].state==='suspended');
    assert.equal(await soundOff.locator('svg').evaluate(el=>getComputedStyle(el).visibility),'visible');
    assert.equal(await sound.locator('svg').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    await page.locator('.notebook-controls').screenshot({path:'docs/landing-v2-captures/sound-off.png'});
    assert.equal(await sound.getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>window.audioProbe.contexts[0].state),'suspended');
    // A failed audio request must not affect the introduction/CTA.
    await page.route('**/landing/audio/**',route=>route.fulfill({status:404,body:''}));
    await page.reload();
    await sound.click();
    await page.waitForFunction(()=>document.querySelector('#notebook-sound-status').textContent.startsWith('Sound unavailable'));
    assert.equal(await sound.getAttribute('aria-pressed'),'false');
    assert.equal(await page.getByRole('link',{name:'Go to my portfolio →'}).getAttribute('href'),'/home');
    await page.unroute('**/landing/audio/**');
    await sound.click();
    await page.waitForFunction(()=>window.audioProbe.sources.length>0&&window.audioProbe.contexts.at(-1).state==='running');
    assert.equal(await sound.getAttribute('aria-pressed'),'true','Sound can retry after load failure');
    assert.deepEqual(errors,[]);
    await context.close();

    const prefs=await browser.newContext({viewport:{width:320,height:568}});
    await prefs.addInitScript(()=>localStorage.setItem('portfolio-accessibility-preferences',JSON.stringify({largeText:true,reduceMotion:true,highContrast:true})));
    const enlarged=await prefs.newPage();
    await enlarged.goto(base);
    await enlarged.locator('.notebook').waitFor();
    const preferences=await enlarged.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,scale:getComputedStyle(document.querySelector('main')).getPropertyValue('--ink-scale'),lights:getComputedStyle(document.querySelector('.notebook-illumination')).display,wordsInsidePaper:[...document.querySelectorAll('.notebook-word')].every(word=>word.getBoundingClientRect().right<=document.querySelector('.notebook-page-left').getBoundingClientRect().right-20)}));
    assert.equal(preferences.overflow,false);assert.equal(preferences.lights,'none');assert.equal(preferences.scale,'1px');
    assert.ok(preferences.wordsInsidePaper,'Enlarged handwriting must stay clear of the binding');
    await enlarged.screenshot({path:'docs/landing-v2-captures/320-accessible.png',fullPage:true});
    await prefs.close();
    await fs.writeFile('docs/landing-v2-captures/audio-verification.json',JSON.stringify({initial,preferences,errors,checks:['keyboard opt-in','ink checkmarks','no caption','decoded loop','fade to silence','hidden pause/visible resume','off preference retained','audio failure/retry','saved accessibility preferences']},null,2));
    console.log('PASS: real Web Audio loop, keyboard/buttons/checkmarks, gain/fades, visibility handling, explicit off, failure/retry, saved accessibility preferences.');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
