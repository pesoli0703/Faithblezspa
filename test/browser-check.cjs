// Optional: npm install --no-save playwright-core @sparticuz/chromium; run with local dev server on port 3000.
const {chromium} = require('playwright-core');
const chromiumBin = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath: await chromiumBin.executablePath(), args: chromiumBin.args, headless: true});
  for (const viewport of [{width:320,height:568},{width:768,height:1024},{width:1440,height:900}]) {
    const page = await browser.newPage({viewport});
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (url.includes('/api/chat')) {
        const body = route.request().postDataJSON();
        return route.fulfill({status:200, contentType:'application/json', body:JSON.stringify(body.action === 'lead' ? {ok:true} : {reply:'A Swedish massage costs ₦80,000 for 60 minutes.'})});
      }
      if (!url.startsWith('http://localhost:3000')) {
        if (url.includes('tailwindcss')) return route.fulfill({contentType:'application/javascript', body:'window.tailwind={config:{}};'});
        if (url.includes('aos.js')) return route.fulfill({contentType:'application/javascript', body:'window.AOS={init(){}};'});
        return route.fulfill({status:200,body:''});
      }
      return route.continue();
    });
    await page.goto('http://localhost:3000', {waitUntil:'load'});
    // External Tailwind is mocked because this sandbox has no access to CDN hosts.
    await page.addStyleTag({content:'#preloader{display:none!important}'});
    assert.equal(await page.locator('#services-grid > div').count(), 8);
    assert.equal(await page.locator('#faq details').count(), 6);
    await page.getByRole('button',{name:'Open AI chat'}).click();
    const panel = page.locator('.spa-chat-panel'); const box = await panel.boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, `panel out of bounds: ${JSON.stringify({viewport,box})}`);
    await page.getByRole('button',{name:'What services do you offer?'}).click();
    await page.getByText('A Swedish massage costs ₦80,000 for 60 minutes.').waitFor();
    assert.match(await page.locator('.spa-chat-whatsapp').getAttribute('href'), /wa\.me\/2347068875382\?text=/);
    assert.match(decodeURIComponent(await page.locator('.spa-chat-whatsapp').getAttribute('href')), /What services do you offer/);
    await page.getByRole('button',{name:'Minimise chat'}).click();
    await page.getByRole('button',{name:'Open AI chat'}).click();
    assert.equal(await page.getByText('A Swedish massage costs ₦80,000 for 60 minutes.').count(),1);
    await page.getByRole('button',{name:'Request a follow-up'}).click();
    await page.locator('#spa-lead-name').fill('Ada'); await page.locator('#spa-lead-phone').fill('+234 123456789');
    await page.locator('[name=consent]').check(); await page.getByRole('button',{name:'Send enquiry'}).click();
    await page.getByText('Your enquiry was sent to the team.', {exact:false}).waitFor();
    await page.getByRole('button',{name:'Close and clear chat'}).click();
    await page.getByRole('button',{name:'Open AI chat'}).click();
    assert.equal(await page.getByText('A Swedish massage costs ₦80,000 for 60 minutes.').count(),0);
    assert.deepEqual(errors, []);
    console.log(`PASS ${viewport.width}x${viewport.height}`);
    await page.close();
  }
  await browser.close();
})().catch(e => {console.error(e); process.exit(1);});
