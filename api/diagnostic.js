// Temporary, token-protected integration diagnostic. Never returns credentials.
const crypto = require('node:crypto');
function validToken(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(input), b = Buffer.from(expected);
  return a.length === b.length && a.length >= 32 && crypto.timingSafeEqual(a, b);
}
function normalize(value) {
  let key = value.trim().replace(/^GEMINI_API_KEY\s*=\s*/, '').trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1).trim();
  return key;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!validToken(req.headers['x-spa-diagnostic'], process.env.SPA_DIAGNOSTIC_TOKEN)) return res.status(404).json({error:'Not found'});
  const raw = process.env.GEMINI_API_KEY || '';
  const cleaned = normalize(raw);
  async function call(key, generate) {
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/' + (generate ? 'models/gemini-2.5-flash:generateContent' : 'models?pageSize=1'), {
        method:generate ? 'POST' : 'GET', headers:{'Content-Type':'application/json','x-goog-api-key':key},
        ...(generate ? {body:JSON.stringify({contents:[{parts:[{text:'Say hello.'}]}], generationConfig:{maxOutputTokens:100,thinkingConfig:{thinkingBudget:0}}})} : {}), signal:AbortSignal.timeout(15000)
      });
      const result = await response.json();
      const reason = result.error?.details?.find(d => d.reason)?.reason;
      const known = ['API_KEY_INVALID', 'API_KEY_SERVICE_BLOCKED', 'ACCESS_TOKEN_TYPE_UNSUPPORTED', 'SERVICE_DISABLED', 'API_KEY_EXPIRED', 'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_IP_ADDRESS_BLOCKED'];
      return {status: response.status, reason: known.includes(reason) ? reason : null, textReturned: !!result.candidates?.[0]?.content?.parts?.some(p => p.text)};
    } catch { return {status:0}; }
  }
  const rawList = await call(raw, false);
  const cleanedList = raw === cleaned ? rawList : await call(cleaned, false);
  const generate = cleanedList.status === 200 ? await call(cleaned, true) : null;
  return res.status(200).json({configured:!!raw, hadOuterFormatting:raw !== cleaned, containsWhitespace:/\s/.test(cleaned), looksMasked:/[•*…]/.test(cleaned), supportedKeyPrefix:/^(AQ\.|AIza)/.test(cleaned), rawList, cleanedList, generate});
};
