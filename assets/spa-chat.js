(() => {
  const root = document.createElement('div');
  root.className = 'spa-chat';
  root.innerHTML = `
    <button class="spa-chat-launcher" aria-label="Open AI chat" aria-expanded="false" aria-controls="spa-chat-panel" title="Chat with us"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.5 11.3c0 4.7-3.8 8.2-8.5 8.2-1 0-2-.2-2.9-.5L4 20l1.2-4a7.9 7.9 0 0 1-1.7-4.7c0-4.6 3.8-8.3 8.5-8.3s8.5 3.7 8.5 8.3Z"/><path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" stroke-linecap="round" stroke-width="3"/></svg></button>
    <section class="spa-chat-panel" id="spa-chat-panel" role="dialog" aria-label="Healing Hand Spa AI assistant" hidden>
      <header class="spa-chat-header"><span class="spa-chat-avatar" aria-hidden="true">✧</span><div class="spa-chat-heading"><strong>Healing Hand Spa</strong><small>AI assistant · Here to help</small></div><button type="button" class="spa-chat-icon-btn spa-chat-min" aria-label="Minimise chat" title="Minimise">−</button><button type="button" class="spa-chat-icon-btn spa-chat-close" aria-label="Close and clear chat" title="Close and clear">×</button></header>
      <div class="spa-chat-body"><div class="spa-chat-messages" role="log" aria-live="polite" aria-relevant="additions"></div><div class="spa-chat-suggestions" aria-label="Suggested questions"><button class="spa-chat-chip" type="button">What services do you offer?</button><button class="spa-chat-chip" type="button">How much do your services cost?</button><button class="spa-chat-chip" type="button">How can I get started?</button><button class="spa-chat-chip" type="button">How can I contact your team?</button></div><p class="spa-chat-typing" role="status" hidden>Assistant is typing<span aria-hidden="true">…</span></p></div>
      <form class="spa-chat-form" hidden><p>Leave your details and our team can follow up. Please don't include sensitive health or payment information.</p><label for="spa-lead-name">Name *</label><input id="spa-lead-name" name="name" maxlength="100" required autocomplete="name"><label for="spa-lead-phone">Phone (or email)</label><input id="spa-lead-phone" name="phone" maxlength="40" autocomplete="tel" type="tel"><label for="spa-lead-email">Email (or phone)</label><input id="spa-lead-email" name="email" maxlength="254" autocomplete="email" type="email"><label for="spa-lead-enquiry">How can we help? *</label><textarea id="spa-lead-enquiry" name="enquiry" maxlength="1500" required></textarea><label class="spa-chat-consent"><input name="consent" type="checkbox" required> <span>I consent to Healing Hand Spa storing these details and contacting me about this enquiry.</span></label><button class="spa-chat-primary" type="submit">Send enquiry</button> <button class="spa-chat-link spa-chat-back" type="button">Back to chat</button><p class="spa-chat-form-status" role="status"></p></form>
      <div class="spa-chat-actions"><a class="spa-chat-link spa-chat-whatsapp" target="_blank" rel="noopener noreferrer">WhatsApp (includes your questions) ↗</a><button class="spa-chat-link spa-chat-contact" type="button">Request a follow-up</button></div>
      <form class="spa-chat-compose"><label class="sr-only" for="spa-chat-input">Your message</label><input id="spa-chat-input" maxlength="1200" placeholder="Ask us anything…" autocomplete="off" required><button class="spa-chat-send" type="submit">Send</button></form>
      <p class="spa-chat-disclaimer">AI responses may be inaccurate. Messages are sent to Google Gemini to generate replies. Avoid sharing sensitive personal information.</p>
    </section>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  const panel = $('.spa-chat-panel'), launcher = $('.spa-chat-launcher'), body = $('.spa-chat-body'), messagesEl = $('.spa-chat-messages'), suggestions = $('.spa-chat-suggestions'), typing = $('.spa-chat-typing'), compose = $('.spa-chat-compose'), input = $('#spa-chat-input'), sendButton = $('.spa-chat-send'), leadForm = $('.spa-chat-form'), actions = $('.spa-chat-actions');
  const wa = document.getElementById('whatsapp-fab');
  let history = [], active = false, controller = null, generation = 0;
  function addMessage(content, role) {
    const wrap = document.createElement('div'), bubble = document.createElement('div'), time = document.createElement('span');
    wrap.className = `spa-chat-message ${role}`; bubble.className = 'spa-chat-bubble'; bubble.textContent = content;
    time.className = 'spa-chat-time'; time.textContent = new Intl.DateTimeFormat(undefined, {hour:'numeric', minute:'2-digit'}).format(new Date());
    wrap.append(bubble, time); messagesEl.append(wrap); body.scrollTop = body.scrollHeight;
  }
  function welcome() { addMessage('Hello! I’m the Healing Hand Spa AI assistant. How can I help you today?', 'assistant'); }
  function setOpen(open) { panel.hidden = !open; launcher.hidden = open; launcher.setAttribute('aria-expanded', String(open)); if (open) input.focus(); else launcher.focus(); }
  function showLead(show) { leadForm.hidden = !show; body.hidden = show; compose.hidden = show; actions.hidden = show; if (show) { $('.spa-chat-form-status').textContent = ''; $('#spa-lead-name').focus(); } else input.focus(); }
  function updateWhatsApp() {
    const base = wa && /^https:\/\/wa\.me\/\d+/.test(wa.href) ? wa.href.split('?')[0] : '';
    const link = $('.spa-chat-whatsapp');
    if (!base) { link.hidden = true; return; }
    const latest = history.filter(m => m.role === 'user').slice(-2).map(m => m.content).join(' | ');
    link.href = base + '?text=' + encodeURIComponent('Hello Healing Hand Spa, I would like to speak with your team.' + (latest ? ' My enquiry: ' + latest.slice(0, 700) : ''));
  }
  async function ask(message) {
    message = message.trim(); if (!message || active) return;
    const lastGeneration = generation;
    history.push({role: 'user', content: message}); history = history.slice(-11);
    addMessage(message, 'user'); suggestions.hidden = true; input.value = ''; active = true; sendButton.disabled = true; typing.hidden = false;
    body.scrollTop = body.scrollHeight; updateWhatsApp(); controller = new AbortController();
    try {
      const response = await fetch('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'chat', messages:history}), signal:controller.signal});
      const data = await response.json(); if (!response.ok || !data.reply) throw new Error(data.error || 'The assistant is unavailable. Please contact us on WhatsApp.');
      if (generation !== lastGeneration) return;
      addMessage(data.reply, 'assistant'); history.push({role:'assistant', content:data.reply.slice(0, 1200)});
    } catch (error) {
      if (generation !== lastGeneration || error.name === 'AbortError') return;
      history.pop(); addMessage(error.message || 'Please try again or contact us on WhatsApp.', 'assistant');
    } finally { if (generation === lastGeneration) { active = false; sendButton.disabled = false; typing.hidden = true; controller = null; } }
  }
  launcher.addEventListener('click', () => setOpen(true));
  $('.spa-chat-min').addEventListener('click', () => setOpen(false));
  $('.spa-chat-close').addEventListener('click', () => { generation++; if (controller) controller.abort(); active = false; sendButton.disabled = false; typing.hidden = true; history = []; messagesEl.replaceChildren(); suggestions.hidden = false; leadForm.reset(); showLead(false); welcome(); updateWhatsApp(); setOpen(false); });
  compose.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  suggestions.addEventListener('click', e => { if (e.target.matches('button')) ask(e.target.textContent); });
  $('.spa-chat-contact').addEventListener('click', () => { const last = history.filter(m => m.role === 'user').slice(-1)[0]; if (last && !$('#spa-lead-enquiry').value) $('#spa-lead-enquiry').value = last.content; showLead(true); });
  $('.spa-chat-back').addEventListener('click', () => showLead(false));
  leadForm.addEventListener('submit', async e => {
    e.preventDefault(); const f = new FormData(leadForm), status = $('.spa-chat-form-status'), button = leadForm.querySelector('[type=submit]');
    if (!String(f.get('phone')).trim() && !String(f.get('email')).trim()) { status.textContent = 'Please provide a phone number or email.'; return; }
    button.disabled = true; status.textContent = 'Sending…';
    try {
      const response = await fetch('/api/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'lead', name:f.get('name'), phone:f.get('phone'), email:f.get('email'), enquiry:f.get('enquiry'), consent:f.get('consent') === 'on'})});
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not send your enquiry.');
      leadForm.reset(); showLead(false); addMessage('Your enquiry was sent to the team. You can also reach us on WhatsApp.', 'assistant');
    } catch (error) { status.textContent = error.message || 'Could not send your enquiry. Please use WhatsApp instead.'; }
    finally { button.disabled = false; }
  });
  welcome(); updateWhatsApp();
})();
