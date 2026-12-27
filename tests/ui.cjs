// node tests/ui.cjs   The standalone file in a real browser, at a fixed Portland time.
const {run,serve,assert,root}=require('./browser.cjs'),fs=require('fs')
const WED='2026-12-30T20:30:00Z',phone={viewport:{width:390,height:844},hasTouch:true}
;(async()=>{
const url=await serve(root,root+'/NoWait-Eats.html'),cards=p=>p.locator('#grid article'),out=root+'/tests/output';fs.mkdirSync(out,{recursive:true})
const start=async(open,o={},time=WED)=>{const p=await open(o);await p.clock.install({time:new Date(time)});await p.goto(url);return p}
const type=async(p,t)=>{await p.fill('#q',t);await p.clock.runFor(300)}
run({
 'fits every width with reachable controls':async open=>{
  for(const width of [1360,768,390,320]){
   const p=await start(open,{viewport:{width,height:844}});await p.click('#more')
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,'sideways scroll at '+width)
   const off=await p.evaluate(()=>[...document.querySelectorAll('header button,header select,main button,main select,main input')].filter(e=>e.offsetParent&&!e.closest('main>.chips')).map(e=>[e.id||e.textContent.trim().slice(0,25),e.getBoundingClientRect()]).filter(([,r])=>r.left<0||r.right>innerWidth+.5||r.height<24).map(x=>x[0]))
   assert.deepEqual(off,[],'off screen or tiny at '+width)
   // On phones the quick filters are one row that scrolls. Filters itself is always in view.
   assert.ok(await p.locator('#more').evaluate(e=>e.getBoundingClientRect().right<=innerWidth))
   const lastChip=p.locator('main>.chips>button').last();await lastChip.focus();assert.ok(await lastChip.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}),'chip row at '+width);await p.locator('#more').focus()
   await p.click('#more')
   if(width<700){await p.evaluate(()=>scrollTo(0,0));assert.ok(await p.locator('#grid article').first().evaluate(e=>e.getBoundingClientRect().top)<520,'first restaurant is low at '+width)}
   await p.screenshot({path:`${out}/${width}.png`});assert.deepEqual(p.errors,[])
  }},
 'card shows reason, price, wait and action together':async open=>{
  const p=await start(open,phone);await type(p,'cute, semi-cheap, good menu, non-chain')
  assert.equal(await cards(p).count(),2);const t=await cards(p).first().innerText()
  for(const x of ['Tiny’s Coffee','‘tiny’ things','$10–$12','Wait unknown','Call for the wait','Open until 5 PM'])assert.ok(t.includes(x),x+' missing: '+t)
  assert.match(await p.locator('#read').innerText(),/ownership not verified/)
  await p.screenshot({path:out+'/match.png'})},
 'one relaxation with its count keeps the budget':async open=>{
  const p=await start(open,phone);await p.click('[data-flag=local]');await type(p,'ramen under $19');assert.equal(await cards(p).count(),0)
  const b=p.locator('.none-found button');assert.equal(await b.innerText(),'Include places with more locations (1)');await b.click()
  assert.equal(await cards(p).count(),1);assert.match(await cards(p).innerText(),/AFURI/);assert.equal(await p.inputValue('#q'),'ramen under $19')},
 'lunch prices do not leak into dinner':async open=>{
  const p=await start(open);await type(p,'mothers');assert.match(await cards(p).innerText(),/Breakfast & Lunch mains/)
  await p.selectOption('#when','18');assert.match(await cards(p).innerText(),/Dinner mains \$16–\$29/)
  await p.click('[data-flag=cheap]');assert.equal(await cards(p).count(),0)},
 'New Year’s Day: Huber’s closed, others flagged':async open=>{
  const p=await start(open);await p.selectOption('#day','2027-01-01');await p.click('[data-flag=open]');await type(p,'huber')
  assert.match(await cards(p).innerText(),/Closed New Year’s Day/);await type(p,'tusk');assert.match(await cards(p).innerText(),/New Year’s Day hours not confirmed/)
  assert.match(await p.locator('#notice').innerText(),/New Year’s Day hours often differ/)},
 'map places are found, and never slip into Open now':async open=>{
  const p=await start(open,phone);await type(p,'thai');assert.ok(await p.locator('#widerGrid article').count()===12);assert.match(await p.locator('#widerGrid').innerText(),/unconfirmed/)
  await p.click('[data-flag=open]');assert.equal(await p.locator('#widerGrid article').count(),0)
  await p.click('#widerMore');assert.ok(await p.locator('#widerGrid article').count()>0);assert.ok(!/Open until/.test(await p.locator('#widerGrid').innerText()))
  await p.locator('#widerGrid [data-act=show]').first().click();assert.match(await p.locator('dialog').innerText(),/We haven’t checked it/)},
 'saved places and old favorites survive a reload':async open=>{
  const p=await start(open);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('portland',JSON.stringify({likes:['1412 SE 12th Ave'],notes:{}}))});await p.reload()
  await p.click('#saved');assert.match(await cards(p).innerText(),/Tiny’s/)
  await p.click('#explore');await type(p,'thai');await p.locator('#widerGrid .heart').first().click();await p.reload();await p.click('#saved')
  assert.equal(await cards(p).count(),1);assert.equal(await p.locator('#widerGrid article').count(),1)},
 'wait note shows at 29 minutes, not 31, not for later':async open=>{
  const p=await start(open);await type(p,'tiny');await p.click('[data-act=show]');await p.selectOption('#noteWait','10');await p.click('#noteSave')
  assert.match(await cards(p).innerText(),/10 min for 2/);await p.clock.runFor(29*60000);assert.match(await cards(p).innerText(),/29 min ago/)
  await p.selectOption('#when','15');assert.ok(!/min for 2/.test(await cards(p).innerText()));await p.selectOption('#when','')
  await p.clock.runFor(2*60000);assert.match(await cards(p).innerText(),/Wait unknown/)},
 'timer keeps focus and announces nothing':async open=>{
  const p=await start(open);await p.locator('#grid [data-act=show]').nth(2).focus();const before=await p.evaluate(()=>{window.kept=document.activeElement;document.getElementById('say').textContent='';return kept.textContent})
  await p.clock.runFor(95000);assert.deepEqual(await p.evaluate(()=>[document.activeElement===kept,document.activeElement.textContent,document.getElementById('say').textContent]),[true,before,''])},
 'keyboard: open, close, focus returns, heart keeps focus':async open=>{
  const p=await start(open);const t=p.locator('#grid [data-act=show]').first();await t.focus();await p.keyboard.press('Enter');assert.ok(await p.locator('dialog').isVisible())
  await p.keyboard.press('Escape');assert.ok(await t.evaluate(e=>e===document.activeElement))
  const h=p.locator('#grid .heart').first();await h.focus();await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>document.activeElement.className+document.activeElement.getAttribute('aria-pressed')),'hearttrue')},
 'near me sorts by distance, denial leaves areas usable':async open=>{
  const p=await start(open,{geolocation:{latitude:45.5128,longitude:-122.6536},permissions:['geolocation']});await p.click('#gps');await p.locator('#gpsLabel:has-text("Clear location")').waitFor()
  assert.match(await cards(p).first().innerText(),/Tiny’s|Lardo/);await p.click('#more');await p.selectOption('#radius','1');for(const m of (await p.locator('#grid .meta').allInnerTexts()))assert.ok(+m.match(/about ([\d.]+) mi/)[1]<=1)
  const d=await start(open,{permissions:[]});await d.click('#gps');await d.locator('#notice:has-text("Choose an area")').waitFor();await d.selectOption('#area','NE');assert.ok(await cards(d).count()>0)},
 'group vote: agreement, tie, nobody':async open=>{
  const p=await start(open,phone)
  for(const [votes,title] of [[[1,0,0,0,0,1,0,0,0,0],'Everyone agrees!'],[[1,0,0,0,0,0,1,0,0,0],'It’s a tie'],[Array(10).fill(0),'No votes in favor']]){
   await p.click('#group');await p.click('#start');for(let i=0;i<10;i++){if(i%5===0)await p.click('#begin');await p.click(votes[i]?'#yes':'#pass')}
   assert.equal(await p.locator('#dialogTitle').innerText(),title);if(title==='It’s a tie'){await p.locator('.winner').first().click();assert.match(await p.locator('dialog').innerText(),/Hours/)}
   await p.click('#close')}},
 'filters combine and clear':async open=>{
  const p=await start(open);assert.equal(await cards(p).count(),55);assert.ok(!await p.locator('#all').isVisible());await p.click('[data-flag=open]');const n=await cards(p).count();assert.ok(n>0&&n<55)
  await p.click('#more');await p.click('[data-flag=late]');assert.equal(await cards(p).count(),3);await p.selectOption('#budget','12');assert.equal(await cards(p).count(),0);await p.click('#all');assert.equal(await cards(p).count(),55)},
 'thai: map results are on the first screen':async open=>{
  const p=await start(open,phone);await type(p,'thai');const top=await p.locator('#widerGrid article').first().evaluate(e=>e.getBoundingClientRect().top)
  assert.ok(top<844-120,'first Thai place starts at '+top);assert.match(await p.locator('#grid').innerText(),/\d+ possible matches on the map/);await p.screenshot({path:out+'/thai.png'})},
 'typed times move the menus, and the menus win back':async open=>{
  const p=await start(open,phone);await type(p,'brunch sunday');assert.equal(await p.inputValue('#day'),'2027-01-03');assert.equal(await p.inputValue('#when'),'10.5');assert.match(await p.locator('#notice').innerText(),/Sun, Jan 3 at 10:30 AM/)
  await p.selectOption('#when','12');assert.equal(await p.inputValue('#q'),'brunch');assert.equal(await p.inputValue('#when'),'12')
  await p.click('#all');assert.equal(await p.inputValue('#when'),'');await type(p,'dinner tomorrow');assert.equal(await p.inputValue('#day'),'2026-12-31');await type(p,'');assert.equal(await p.inputValue('#when'),'');assert.equal(await p.inputValue('#day'),'2026-12-30')},
 'unknown prices are offered, not assumed':async open=>{
  const p=await start(open,phone);await type(p,'cheap tacos');assert.equal(await cards(p).count(),0);const b=p.locator('.none-found button');assert.match(await b.innerText(),/on the map, prices unknown/);await b.click()
  assert.ok(await p.locator('#widerGrid article').count()>5);assert.match(await p.locator('#widerNote').innerText(),/haven’t checked prices for these/)
  await type(p,'kid friendly pizza');assert.match(await p.locator('#read .warn').innerText(),/no information on whether a place suits kids/)},
 'a link brings back the search, and never the location':async open=>{
  const p=await start(open,{geolocation:{latitude:45.5128,longitude:-122.6536},permissions:['geolocation']});await type(p,'cozy');await p.click('[data-flag=open]');await p.selectOption('#area','SE');await p.click('#gps');await p.locator('#gpsLabel:has-text("Clear location")').waitFor()
  const link=await p.evaluate(()=>location.href);assert.ok(!/45\.5|122\./.test(link),link);const n=await cards(p).count()
  const o=await open();await o.clock.install({time:new Date(WED)});await o.goto(link);assert.equal(await o.inputValue('#q'),'cozy');assert.equal(await o.inputValue('#area'),'SE');assert.equal(await cards(o).count(),n)
  await o.goto(url+'#place=tinys-coffee-1412-se-12th-ave');await o.locator('dialog[open]').waitFor();assert.match(await o.locator('#dialogTitle').innerText(),/Tiny’s/)
  const x=await open();await x.goto(url+'#q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&f=nope,__proto__&area=ZZ&place=zzz');assert.equal(await x.locator('main img[src=x]').count(),0);assert.deepEqual(x.errors,[])},
 'works when the browser blocks saving':async open=>{
  const p=await open();await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}}));await p.goto(url);assert.ok(await cards(p).count()>0);assert.match(await p.locator('#notice').innerText(),/isn’t letting the app save/);assert.deepEqual(p.errors,[])},
 'every control has a name and text has contrast':async open=>{
  const p=await start(open,phone);await p.click('#more');const bad=await p.evaluate(()=>{
   const lum=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(x=>(x/=255)<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]}
   const bg=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;if(!/, 0\)|transparent/.test(c))return c}return 'rgb(255,252,246)'}
   const names=[...document.querySelectorAll('button,select,input,a')].filter(e=>e.offsetParent&&!(e.getAttribute('aria-label')||e.textContent.trim()||e.labels?.[0]?.textContent.trim())).map(e=>'unnamed '+e.outerHTML.slice(0,60))
   const low=[...document.querySelectorAll('main *,header *')].filter(e=>e.offsetParent&&[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())&&!e.closest(':disabled,option,.photo')).filter(e=>{const [a,b]=[lum(getComputedStyle(e).color),lum(bg(e))].sort((x,y)=>y-x);return (a+.05)/(b+.05)<4.5}).map(e=>'contrast '+e.className+' '+e.textContent.slice(0,30))
   return [...names,...low]});assert.deepEqual(bad,[])},
})})()
