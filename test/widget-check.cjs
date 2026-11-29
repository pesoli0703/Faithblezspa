// Optional DOM integration check: npm install --no-save jsdom && node test/widget-check.cjs
const {JSDOM} = require('jsdom');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const dom = new JSDOM('<!doctype html><body><a id="whatsapp-fab" href="https://wa.me/2347068875382"></a></body>', {url:'http://localhost:3000', runScripts:'outside-only'});
  const w = dom.window; let requests = [];
  w.fetch = async (url, options) => { const body = JSON.parse(options.body); requests.push(body); return {ok:true,json:async()=>body.action === 'lead' ? {ok:true} : {reply:'Swedish massage costs ₦80,000 for 60 minutes.'}}; };
  w.eval(fs.readFileSync('assets/spa-chat.js','utf8'));
  const q = s => w.document.querySelector(s), tick = () => new Promise(r => setTimeout(r,0));
  q('.spa-chat-launcher').click(); assert.equal(q('.spa-chat-panel').hidden,false);
  q('.spa-chat-chip').click(); await tick();
  assert.match(q('.spa-chat-messages').textContent,/₦80,000/); assert.equal(requests[0].messages[0].content,'What services do you offer?');
  assert.match(decodeURIComponent(q('.spa-chat-whatsapp').href),/What services do you offer/);
  q('.spa-chat-min').click(); assert.equal(q('.spa-chat-panel').hidden,true); q('.spa-chat-launcher').click();
  assert.match(q('.spa-chat-messages').textContent,/₦80,000/);
  q('.spa-chat-contact').click(); q('#spa-lead-name').value = 'Ada'; q('#spa-lead-phone').value = '+234 123456789'; q('[name=consent]').checked = true;
  q('.spa-chat-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true})); await tick();
  assert.equal(requests[1].action,'lead'); assert.equal(requests[1].consent,true); assert.match(q('.spa-chat-messages').textContent,/Your enquiry was sent/);
  q('.spa-chat-close').click(); q('.spa-chat-launcher').click(); assert.doesNotMatch(q('.spa-chat-messages').textContent,/₦80,000/);
  console.log('PASS widget chat, context handoff, lead submission, minimise and clear (DOM mocks)'); w.close();
})().catch(e=>{console.error(e); process.exit(1);});
