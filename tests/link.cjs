// node tests/link.cjs   The private-link edition, inside a locked-down frame like the one claude.ai uses.
const {run,assert,root}=require('./browser.cjs'),http=require('http'),fs=require('fs'),path=require('path')
;(async()=>{
const page=fs.readFileSync(path.join(root,'link/index.html'))
const s=http.createServer((q,r)=>{
 r.setHeader('content-type','text/html')
 if(q.url!=='/app')return r.end('<!doctype html><body style="margin:0"><iframe src="/app" sandbox="allow-scripts allow-popups allow-forms" style="border:0;width:100%;height:100vh"></iframe>')
 r.setHeader('content-security-policy',"default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:;connect-src 'none'");r.end(page)
}).listen(0,'127.0.0.1');s.unref();await new Promise(r=>s.once('listening',r));const url='http://127.0.0.1:'+s.address().port+'/'
const start=async(open,o)=>{const p=await open(o);p.bad=[];p.on('console',m=>{if(/Refused|violates|blocked/i.test(m.text()))p.bad.push(m.text())});await p.goto(url);const f=p.frameLocator('iframe');await f.locator('#grid article').first().waitFor();return [p,f]}
run({
 'opens, searches and saves for the visit with nothing blocked':async open=>{
  const [p,f]=await start(open,{viewport:{width:390,height:844}});assert.equal(await f.locator('#grid article').count(),55)
  await f.locator('#q').fill('cozy italian');await f.locator('#count:text-is("4 matches")').waitFor()
  await f.locator('#grid .heart').first().click();await f.locator('#saved').click();await f.locator('#grid article').first().waitFor();assert.equal(await f.locator('#grid article').count(),1)
  assert.ok(await f.locator('#grid img').first().evaluate(e=>e.decode().then(()=>e.naturalWidth>0)));assert.deepEqual([...p.errors,...p.bad],[])},
 'offers nothing the frame refuses, and shows phone numbers as text':async open=>{
  const [p,f]=await start(open);for(const id of ['#gps','#share','#refresh'])assert.ok(!await f.locator(id).isVisible(),id)
  assert.match(await f.locator('#stamp').innerText(),/can’t check sites by itself/);assert.ok(!/Live\.py/.test(await f.locator('body').innerText()))
  await f.locator('#q').fill('serratto');await f.locator('#count:text-is("1 match")').waitFor();assert.match(await f.locator('#grid article').innerText(),/Reserve|\(503\) 221-1195/)
  await f.locator('#grid article h3 button').click();await f.locator('dialog[open]').waitFor();assert.match(await f.locator('dialog').innerText(),/Call \(503\) 221-1195/);assert.equal(await f.locator('#shareOne').count(),0);assert.deepEqual([...p.errors,...p.bad],[])},
 'fits a small phone':async open=>{const [p,f]=await start(open,{viewport:{width:320,height:640}});assert.ok(await f.locator('html').evaluate(e=>e.scrollWidth<=320));assert.deepEqual(p.errors,[])},
})})()
