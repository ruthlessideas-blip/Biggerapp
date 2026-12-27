// node tests/offline.cjs   The hosted static edition: installs, reloads offline, upgrades, leaves live answers alone.
const {run,serve,assert,root}=require('./browser.cjs'),fs=require('fs'),os=require('os'),path=require('path')
;(async()=>{run({
 'loads offline with photos and search':async open=>{
  const p=await open({viewport:{width:390,height:820}});await p.goto(await serve(root+'/site'));await p.evaluate(()=>navigator.serviceWorker.ready)
  await p.context().setOffline(true);await p.reload();await p.click('#all');assert.equal(await p.locator('#grid article').count(),36);await p.fill('#q','ramen under $19');await p.locator('#count:text-is("1 match")').waitFor()
  await p.waitForFunction(()=>document.querySelector('#grid img').naturalWidth>0);assert.deepEqual(p.errors,[])},
 'a new build replaces the old one and live answers skip the cache':async open=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nowait-'));fs.cpSync(root+'/site',dir,{recursive:true})
  const p=await open();await p.goto(await serve(dir));await p.evaluate(()=>navigator.serviceWorker.ready)
  fs.writeFileSync(dir+'/index.html',fs.readFileSync(dir+'/index.html','utf8').replace('Pick a vibe.','New build.'));fs.writeFileSync(dir+'/sw.js',fs.readFileSync(dir+'/sw.js','utf8').replace(/nowait-portland-\w+/,'nowait-portland-next'))
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});const until=async f=>{for(let i=0;i<60;i++){if(await p.evaluate(f))return;await p.waitForTimeout(100)}throw Error('timed out: '+f)}
  await until(async()=>(await navigator.serviceWorker.getRegistration()).active?.state.startsWith('activat')&&!!(await (await caches.open('nowait-portland-next')).match('index.html')));await p.reload();assert.match(await p.locator('h1').innerText(),/New build/)
  fs.mkdirSync(dir+'/api');fs.writeFileSync(dir+'/api/facts','1');const read=()=>p.evaluate(async()=>(await fetch('api/facts')).text());assert.equal(await read(),'1');fs.writeFileSync(dir+'/api/facts','2');assert.equal(await read(),'2');fs.rmSync(dir,{recursive:true})},
})})()
