// node tests/live.cjs   Live mode in the browser against a real local server with scripted answers. No restaurant sites are contacted.
const {run,assert,root}=require('./browser.cjs'),{spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path')
const TINY='tinys-coffee-1412-se-12th-ave',U='https://www.tinyscoffee.com/'
;(async()=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nowait-')),py=process.env.PYTHON||(process.platform==='win32'?'python':'python3')
const server=spawn(py,['-c',`import sys;sys.path.insert(0,${JSON.stringify(root)});sys.dont_write_bytecode=True
import Live;from pathlib import Path
Live.store=Live.Store(Path(${JSON.stringify(dir)}),lambda u:Live.Page('offline',''))
Live.write_json(Path(${JSON.stringify(dir)})/'hosts.json',{Live.hashlib.sha256(b'k').hexdigest():'${TINY}'})
s=Live.ThreadingHTTPServer(('127.0.0.1',0),Live.Handler);print(s.server_port,flush=True);s.serve_forever()`],{stdio:['ignore','pipe','inherit']})
const base='http://127.0.0.1:'+String(await new Promise(r=>server.stdout.once('data',r))).trim()+'/'
const answer=(hours,menu={},o={})=>({time:Date.now(),next:Date.now()+9e5,refreshing:false,waits:{},rows:{[TINY]:{hours:{checked:Date.now(),ok:Date.now(),doubt:'',...hours},menus:{[U]:{checked:Date.now(),ok:Date.now(),state:'ok',doubt:'',value:{'Lox bagel':14,'Breakfast burrito':16,'Turkey club':15},...menu}}}},...o})
await run({
 'changed hours and prices, then a flagged page, then an outage':async open=>{
  const p=await open({viewport:{width:390,height:850}});let now=answer({value:'0-24',state:'ok',was:'7-17',changed:Date.now()})
  await p.route('**/api/facts',r=>now?r.fulfill({json:now}):r.abort());await p.goto(base);await p.fill('#q','tiny');const c=p.locator('#grid article');await p.locator('#count:text-is("1 match")').waitFor()
  await c.getByText('Open 24 hours').waitFor();assert.match(await c.innerText(),/\$14–\$16/);assert.match(await c.innerText(),/Read from the restaurant’s site just now/)
  now=answer({value:'0-24',state:'review',doubt:'The restaurant’s page changed. Confirm before you go',ok:Date.now()-7200000},{state:'offline'});await p.click('#refresh');await c.getByText('Check hours').waitFor()
  assert.match(await c.innerText(),/Last confirmed \d+ (min|hr|day)s? ago/);assert.match(await c.innerText(),/Call to confirm/);await p.click('[data-flag=open]');assert.equal(await c.count(),0);await p.click('[data-flag=open]')
  now=null;await p.click('#refresh');await p.locator('#stamp:has-text("Can’t reach the live reader")').waitFor();assert.match(await c.innerText(),/Check hours/);assert.match(await c.innerText(),/\$14–\$16/)
  await p.reload();await p.fill('#q','tiny');await p.locator('#count:text-is("1 match")').waitFor();await c.getByText('Check hours').waitFor();assert.deepEqual(p.errors,[])},
 'real server: every site down keeps saved hours, and a host can post a wait':async open=>{
  const p=await open();await p.goto(base);await p.locator('#coverage:has-text("0 of 36 schedules")').waitFor();await p.fill('#q','tiny');await p.locator('#count:text-is("1 match")').waitFor();assert.match(await p.locator('#grid article').innerText(),/site could not be reached/)
  const h=await open();await h.goto(base+'host');await h.fill('[name=key]','k');await h.fill('[name=lo]','15');await h.fill('[name=hi]','20');await h.click('button');await h.getByText('Posted for Tiny’s Coffee').waitFor()
  await p.click('#refresh');await p.locator('#grid article:has-text("Host posted 15–20 min for 2")').waitFor();assert.deepEqual([...p.errors,...h.errors],[])},
});server.kill();fs.rmSync(dir,{recursive:true})
})()
