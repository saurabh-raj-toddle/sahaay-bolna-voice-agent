// Live, potentially billable, web-only smoke test. No real microphone or phone.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import assert from 'node:assert/strict';

const { BOLNA_API_KEY, BOLNA_AGENT_ID } = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
assert(BOLNA_API_KEY && BOLNA_AGENT_ID, 'Missing local Bolna configuration');
const sdk = readFileSync(new URL('./node_modules/@bolna/web-call/dist/bolna-web-call.min.js',import.meta.url),'utf8');
const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream','--mute-audio']
});
try {
  const page = await browser.newPage();
  // Isolate the test page and the single-use credentials in this ephemeral browser.
  const origin = 'https://sahaay.test';
  await page.route(origin+'/', route => route.fulfill({contentType:'text/html',body:'<button>Start</button>'}));
  let minted = false;
  await page.route(origin+'/session', async route => {
    if (minted || route.request().method() !== 'POST') return route.abort();
    minted = true;
    const r = await fetch('https://api.bolna.ai/web-call/session', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: {Authorization:'Bearer '+BOLNA_API_KEY,'Content-Type':'application/json'},
      body: JSON.stringify({agent_id:BOLNA_AGENT_ID})
    });
    const data=await r.json();
    if (!r.ok || data.agent_id !== BOLNA_AGENT_ID) return route.abort();
    await route.fulfill({json:data,headers:{'Cache-Control':'no-store'}});
  });
  await page.goto(origin);
  await page.addScriptTag({content:sdk});
  await page.evaluate(() => {
    const call = new BolnaWebCall({sessionUrl:'/session'});
    const result=window.result={started:false,peak:0,ended:false,error:null};
    call.on('call-start',()=>result.started=true);
    call.on('volume-level',level=>result.peak=Math.max(result.peak,level));
    call.on('error',e=>result.error=e.code);
    call.on('call-end',e=>result.ended=e.reason);
    window.stopCall=()=>call.stop();
    document.querySelector('button').onclick=()=>call.start().catch(()=>result.error ||= 'start_failed');
  });
  await page.click('button');
  try {
    await page.waitForFunction(()=>result.error||result.ended||(result.started && result.peak>0.01),null,{timeout:30000});
  } finally {
    await page.evaluate(()=>window.stopCall());
  }
  await page.waitForFunction(()=>result.ended,null,{timeout:3000}).catch(()=>{});
  const result=await page.evaluate(()=>window.result);
  console.log(result);
  assert(result.started && result.peak>0.01 && !result.error && result.ended,'No confirmed audio and hangup');
} finally {
  await browser.close();
}
