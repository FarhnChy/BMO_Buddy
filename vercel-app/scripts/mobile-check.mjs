import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { fixture } from '../tests/fixture.mjs';
import { handleRequest } from '../lib/handler.mjs';
const f=await fixture();
const publicRoot=resolve('public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.json':'application/json'};
let origin;
const server=createServer(async(req,res)=>{
  try{
    if(req.url.startsWith('/api/')){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const body=Buffer.concat(chunks);
      const request=new Request(origin+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:body});
      const response=await handleRequest(request,f.env,f.db);
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    const pathname=new URL(req.url,origin).pathname;
    const file=resolve(publicRoot,pathname==='/'||pathname==='/fridge'?'index.html':pathname.slice(1));
    if(!file.startsWith(publicRoot+String.fromCharCode(92))&&!file.startsWith(publicRoot+'/')){res.writeHead(403);res.end();return;}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin=`http://localhost:${server.address().port}`;
mkdirSync('test-results',{recursive:true});
let browser;
try{
  browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const requests=[];page.on('request',r=>requests.push(r.url()));
  await page.goto(origin+'/fridge');
  await page.locator('#login-panel').waitFor({state:'visible'});
  await page.setViewportSize({width:360,height:800});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#guest-start.group').waitFor();
  await page.screenshot({path:'test-results/welcome.png',fullPage:true});
  await page.locator('#guest-start').click();
  assert.equal(await page.locator('.item-card').count(),0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await page.locator('.history-panel').isHidden());
  await page.locator('[data-days="0"]').click();
  assert.equal(await page.locator('#expires-on').inputValue(), await page.evaluate(() => window.fridgeDate(0)));
  await page.locator('[data-days=""]').click();
  assert.equal(await page.locator('#expires-on').inputValue(), '');
  await page.locator('#name').fill('Local pears');
  await page.locator('#item-form [type=submit]').click();
  await page.getByText('Local pears',{exact:true}).waitFor();
  await page.locator('#sign-out').click();
  await page.locator('#demo-start').click();
  for (const hours of [1,168,24]) {
    await page.locator(`[data-hours="${hours}"]`).click();
    assert.ok(await page.locator('#temperature-chart').isVisible());
    assert.match(await page.locator('#chart-summary').textContent(), /Low 36.8.*High 37.3/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.locator('.item-card').first().waitFor();
  assert.equal(await page.locator('.item-card').count(),3);
  assert.match(await page.locator('.hero .note').textContent(), /Leftover soup/);
  assert.equal(await page.getByText('Local pears').count(),0);
  await page.locator('#sign-out').click();
  await page.locator('#guest-start').click();
  await page.getByText('Local pears',{exact:true}).waitFor();
  await page.locator('#name').fill('Homemade soup');
  await page.locator('[data-days="1"]').click();
  await page.locator('#quantity').fill('3');
  await page.locator('#item-form [type=submit]').click();
  assert.equal(await page.locator('.item-card strong').first().textContent(), 'Homemade soup');
  assert.equal(await page.locator('.date-badge').first().textContent(), 'Tomorrow');
  assert.match(await page.locator('#stock-count').textContent(), /4 items .*3 due/);
  await page.locator('[data-filter="soon"]').click();
  await page.locator('.edit-item').click();
  await page.locator('#edit-expires-on').fill('2001-01-01');
  await page.locator('#edit-form [type=submit]').click();
  assert.equal(await page.locator('.item-card').count(), 0);
  await page.locator('[data-filter="expired"]').click();
  assert.match(await page.locator('#stock-count').textContent(), /0 due .*3 past/);
  await page.locator('.remove-one').click();
  assert.equal(await page.locator('.quantity').textContent(), 'x2');
  await page.locator('.remove-all').click();
  await page.locator('[data-filter="undated"]').click();
  assert.equal(await page.locator('.item-card strong').textContent(), 'Local pears');
  await page.locator('#sign-out').click();
  await page.locator('#guest-start').waitFor();
  assert.equal(await page.locator('#login-form').count(), 0);
  assert.ok(!requests.some(url => url.includes('/api/')));
  await page.goto(origin+'/#'+f.key);
  await page.locator('#login-password').fill(f.password);
  await page.locator('#login-form button').click();
  await page.locator('#app-content').waitFor({state:'visible'});
  await page.getByText(/No Pi check-in recorded/).waitFor();
  const upload = await f.call('readings', {
    method: 'POST', authenticated: false, body: { temperature_c: 4 },
    headers: { authorization: `Bearer ${f.env.BMO_DEVICE_TOKEN}` },
  });
  assert.equal(upload.status, 201);
  await page.locator('#refresh').click();
  await page.locator('#status-line').filter({ hasText: 'Pi online' }).waitFor();
  for (const hours of [1, 168, 24]) {
    await page.locator(`[data-hours="${hours}"]`).click();
    await page.waitForFunction(value => state.history?.hours === value && state.history.points.length === 1, hours);
    assert.match(await page.locator('#chart-summary').textContent(), /Low 39.2.*High 39.2/);
  }
  assert.equal(await page.locator('.hero .eyebrow').textContent(),'BMO Fridge Buddy');
  assert.equal(requests.some(url=>url.includes('zxing-browser')),false,'Scanner bundle should load only on demand');
  await page.locator('#name').fill('Mobile test soup');await page.locator('#expires-on').fill('2030-01-02');
  await page.locator('#quantity').fill('2');await page.locator('#item-form [type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('.item-card strong')?.textContent==='Mobile test soup');
  for(const width of [360,390,768,1280]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,`Horizontal overflow at ${width}px`);
    await page.screenshot({path:`test-results/fridge-${width}.png`,fullPage:true});
  }
  await page.locator('.edit-item').click();await page.locator('#edit-name').fill('Edited soup');await page.locator('#edit-quantity').fill('3');
  await page.locator('#edit-form [type=submit]').click();await page.waitForFunction(()=>document.querySelector('.item-card strong')?.textContent==='Edited soup');
  await page.locator('.remove-one').click();await page.waitForFunction(()=>document.querySelector('.quantity')?.textContent==='x2');
  await page.locator('#search-food').fill('not-in-the-fridge');assert.equal(await page.locator('.item-card').count(),0);await page.locator('#search-food').fill('');
  await page.evaluate(()=>handleScan('{"name":"QR test leftovers","quantity":1,"expires_on":"2030-02-03"}'));
  assert.equal(await page.locator('#name').inputValue(),'QR test leftovers');
  await page.locator('#item-form [type=submit]').click();await page.waitForFunction(()=>document.querySelectorAll('.item-card').length===2);
  await page.reload();
  await page.goto(origin+'/#'+f.key);
  await page.locator('#resume-owner').click();
  await page.locator('.item-card').first().waitFor();
  await page.locator('#sign-out').click();await page.locator('#login-panel').waitFor({state:'visible'});
  assert.equal(await page.locator('.item-card').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Mobile/desktop browser checks passed at 360, 390, 768 and 1280px; sign-in, manual add, edit, remove one, search, food QR entry and sign-out passed.');
  console.log('Screenshots: test-results/fridge-{width}.png. Real-device camera testing is still required.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await f.pg.close();}
