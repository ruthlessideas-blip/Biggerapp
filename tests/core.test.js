// node --test tests/core.test.js   Rules only. These do not prove that a restaurant is open.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const C=require('../core.js'),root=path.join(__dirname,'..')
const data=JSON.parse(fs.readFileSync(root+'/data/restaurants.json')),wide=JSON.parse(fs.readFileSync(root+'/data/places.json')).places.map(p=>({...p,mapped:true,hours:p.hours||''}))
const NOW=Date.parse('2026-12-28T20:00:00Z') // Monday noon in Portland
const list=data.map(r=>C.applyFacts(r)),get=(n,a='')=>list.find(r=>r.name===n&&r.address.includes(a))
const ctx=(o={})=>{const c={now:NOW,isNow:true,date:'2026-12-28',hour:12,area:'',type:'',origin:null,radius:0,sort:'best',maxWait:null,wait:()=>null,...o};c.status=c.status||(r=>C.status(r,c.date,c.hour,c.now));return c}
const names=(q,flags=[],o)=>C.search(list,C.understand(q,flags),ctx(o)).map(x=>x.r.name)
const st=(r,d,h,now=NOW)=>C.status(r,d,h,now)

test('overnight: Voodoo Old Town on Sunday closes exactly at 3 AM',()=>{
 const v=get('Voodoo Doughnut','22 SW')
 assert.equal(st(v,'2026-12-27',2.5).label,'Open until 3 AM');assert.equal(st(v,'2026-12-27',2.99).open,true)
 assert.equal(st(v,'2026-12-27',3).open,false);assert.equal(st(v,'2026-12-27',3).label,'Opens 6 AM')
})
test('split shift: Screen Door is closed at 3 PM and serves dinner from 4:30',()=>{
 for(const r of list.filter(r=>r.name==='Screen Door')){assert.equal(st(r,'2026-12-30',15).label,'Opens 4:30 PM');assert.equal(st(r,'2026-12-30',16.5).open,true)}
})
test('Huber’s listed closures by date, including Monday holidays',()=>{
 const h=get('Huber’s Cafe')
 for(const d of ['2026-12-25','2027-01-01','2027-05-31','2027-09-06'])for(let t=0;t<24;t+=.5)assert.equal(st(h,d,t).open,false,d+' '+t)
 assert.match(st(h,'2026-12-25',18).label,/^Closed Christmas/);assert.equal(st(h,'2026-12-26',18).open,true)
 assert.equal(st(h,'2026-11-26',18).caution,'Thanksgiving hours not confirmed')
})
test('a holiday applies to the shift that began that day, not the overnight one before it',()=>{
 const v={...get('Voodoo Doughnut','22 SW'),closed:['newyear']}
 assert.equal(st(v,'2027-01-01',2).open,true);assert.equal(st(v,'2027-01-01',12).open,false);assert.equal(st(v,'2027-01-02',2).open,false)
})
test('holidays are computed correctly',()=>{
 for(const [d,k] of [['2026-11-26','thanksgiving'],['2027-03-28','easter'],['2026-04-05','easter'],['2027-07-04','july4'],['2028-05-29','memorial'],['2026-12-28',undefined]])assert.equal(C.holiday(d)?.key,k,d)
})
test('seasonal hours expire instead of rolling into spring',()=>{
 const h=get('Harlow');assert.equal(st(h,'2027-03-31',12).open,true);assert.equal(st(h,'2027-04-01',12).state,'check');assert.equal(st(h,'2027-04-01',12).open,false)
})
test('daylight saving nights keep valid dates',()=>{
 assert.equal(C.addDays('2027-03-13',1),'2027-03-14');assert.equal(C.addDays('2027-11-07',1),'2027-11-08')
 assert.deepEqual(C.portland(Date.parse('2027-03-14T10:00:00Z')),{date:'2027-03-14',hour:3})
})
test('every schedule gives a sensible answer every half hour for a week',()=>{
 for(const r of [...list,...wide.filter(r=>r.hours).slice(0,300)])for(let d=0;d<7;d++)for(let h=0;h<24;h+=.5){const s=st(r,C.addDays('2027-01-04',d),h);assert.ok(s.label&&!/NaN|undefined/.test(s.label),r.name);assert.ok(!s.open||s.end>h)}
})
test('changed hours, then a timeout, then an unreadable page',()=>{
 const base=data.find(r=>r.name==='Tiny’s Coffee'),t=NOW-3*3600000
 const f=(state,x)=>C.applyFacts(base,{hours:{value:'7-20.25',ok:t,checked:NOW,state,...x}})
 const timeout=f('offline');assert.equal(st(timeout,'2026-12-28',19).open,true);assert.match(C.evidence(timeout,NOW),/Last read 3 hr ago · site could not be reached/)
 const changed=f('review',{doubt:'The restaurant’s page changed'})
 assert.equal(st(changed,'2026-12-28',12).open,false);assert.equal(st(changed,'2026-12-28',12).label,'Check hours')
 assert.match(C.evidence(changed,NOW),/Last confirmed 3 hr ago/)
 assert.equal(C.search([changed],C.understand('',['open']),ctx()).length,0)
})
test('old hours carry an age warning',()=>assert.match(st(get('Tiny’s Coffee'),'2027-02-01',12,Date.parse('2027-02-01T20:00Z')).caution,/last confirmed 37 days ago/))
test('menu failure leaves hours alone, and the reverse',()=>{
 const base=data.find(r=>r.name==='Tiny’s Coffee'),u=base.menus[0].url
 const r=C.applyFacts(base,{hours:{value:'7-17',ok:NOW,checked:NOW,state:'ok'},menus:{[u]:{state:'review',doubt:'The menu page changed. Confirm prices',ok:NOW-86400000,value:{'Lox bagel':12}}}})
 assert.equal(r.live,true);assert.equal(r.doubt,'');assert.match(r.menus[0].doubt,/menu page changed/);assert.deepEqual(r.menus[0].items.map(i=>i.name),['Lox bagel'])
})
test('“cute, semi-cheap, good menu, non-chain” gives Tiny’s and explains each word',()=>{
 const q='cute, semi-cheap, good menu, non-chain',a=C.understand(q)
 assert.deepEqual(names(q),['Tiny’s Coffee','Toast']);assert.equal(a.read.length,4);assert.ok(a.read.some(([w,m])=>w==='non-chain'&&/not verified/.test(m)))
 const r=get('Tiny’s Coffee');assert.equal(r.vibes.cute[1],'site');assert.match(r.vibes.cute[0],/‘tiny’ things/)
 assert.equal(C.waitFor(r.id,NOW,{},{}),null)
})
test('“ramen under $19” with small & local on offers other locations and keeps the budget',()=>{
 const a=C.understand('ramen under $19',['local']),r=C.relax(list,a,ctx({hour:18}))
 assert.deepEqual(names('ramen under $19',['local']),[]);assert.deepEqual([r.count,r.change.flag],[1,'local'])
 const shown=C.search(list,C.understand('ramen under $19'),ctx({hour:18}));assert.equal(shown[0].r.name,'AFURI Izakaya');assert.ok(shown[0].menu.min<19)
 assert.deepEqual(names('ramen under $11'),[]);assert.deepEqual(names('ramen up to $15'),['AFURI Izakaya'])
})
test('a lunch price is never used for dinner',()=>{
 const m=get('Mother’s Bistro'),at=(d,h)=>C.menuFor(m,d,h,st(m,d,h))
 assert.equal(at('2026-12-30',12).meal,'Breakfast & Lunch');assert.equal(at('2026-12-30',18).meal,'Dinner');assert.equal(at('2026-12-30',15).meal,'Dinner')
 assert.ok(at('2026-12-30',12).median<=20);assert.ok(at('2026-12-30',18).median>20)
 assert.ok(names('mothers',['cheap'],{date:'2026-12-30',hour:12}).length);assert.equal(names('mothers',['cheap'],{date:'2026-12-30',hour:18}).length,0)
})
test('late-night menus still count after midnight',()=>{const r={...get('Huber’s Cafe'),hours:'17-26'};assert.ok(C.menuFor(r,'2026-12-30',1,st(r,'2026-12-30',1)).items.length)})
test('preferences reorder, requirements remove, “not” excludes',()=>{
 const a=C.understand('ideally cozy');assert.equal(a.need.size,0);assert.ok(a.like.has('cozy'));assert.equal(C.search(list,a,ctx()).length,list.length)
 assert.ok(C.search(list,a,ctx())[0].r.vibes.cozy);assert.ok(!names('not pizza').includes('Sizzle Pie'));assert.ok(names('pizza').includes('Sizzle Pie'))
})
test('Luce: announced closing dates apply, and the unlisted holiday stays a question',()=>{
 const l=get('Luce')
 for(const d of ['2027-01-01','2027-01-05'])for(let t=0;t<24;t+=.5)assert.equal(st(l,d,t).open,false,d+' '+t)
 assert.equal(st(l,'2027-01-05',12).label,'Closed for the day · opens Wed 4 PM');assert.match(st(l,'2027-01-01',12).label,/^Closed New Year’s Day · opens Sat/)
 assert.match(st(l,'2026-12-31',18).caution,/New Year’s Eve hours not confirmed/);assert.equal(st(l,'2028-01-05',18).open,true)
})
test('Either/Or: brunch daily, evenings only Thursday to Saturday',()=>{
 const e=get('Either/Or');assert.equal(st(e,'2026-12-30',17).open,false);assert.equal(st(e,'2027-01-07',17).label,'Open until 10 PM');assert.equal(st(e,'2027-01-07',15).label,'Opens 4 PM')
})
test('cute, cozy and date night each offer a real choice of small places, quoted evidence first',()=>{
 for(const [k,n] of [['cute',8],['cozy',15],['date night',10]])assert.ok(new Set(C.search(list,C.understand(k),ctx({hour:12})).filter(x=>C.isSmall(x.r)).map(x=>x.r.name)).size>=n,k)
 const dinner=C.search(list,C.understand('romantic italian'),ctx({hour:18})).map(x=>x.r.name);assert.deepEqual([...dinner].sort(),['Gabbiano’s','Luce','Mucca Osteria','Serratto']);assert.equal(dinner[0],'Serratto')
})
test('“no wait” is never turned into a claim',()=>{const a=C.understand('no wait tacos');assert.ok(a.nowait);assert.deepEqual(a.terms,['tacos']);assert.match(a.read[0][1],/can’t be promised/)})
test('“not a chain” and “non chain” mean the same thing',()=>{for(const q of ['non chain','non-chain','not a chain','nonchain'])assert.deepEqual([[...C.understand(q).need],C.understand(q).avoid],[['local'],[]],q)})
test('typed symbols never break the search',()=>{for(const q of ['(((','\\','[a-z','$','%%','<script>','."*','😀','under $'])assert.doesNotThrow(()=>C.search(list,C.understand(q),ctx()),q)})
test('wait notes last 30 minutes, for now only',()=>{
 const id=list[0].id,notes=m=>({[id]:{n:10,p:2,t:NOW-m*60000}})
 assert.match(C.waitFor(id,NOW,notes(29),{}).text,/10 min for 2 · 29 min ago/);assert.equal(C.waitFor(id,NOW,notes(31),{}),null);assert.equal(C.waitFor(id,NOW,notes(1),{},false),null)
 assert.equal(C.waitFor(id,NOW,{[id]:{n:0,t:NOW+3600000}},{}),null)
})
test('posted waits expire and outrank a private note',()=>{
 const id=list[0].id,p=x=>({[id]:{lo:15,hi:20,party:2,at:NOW-240000,expires:NOW+x}})
 assert.match(C.waitFor(id,NOW,{[id]:{n:0,t:NOW}},p(1000)).text,/Host posted 15–20 min for 2 · 4 min ago/);assert.equal(C.waitFor(id,NOW,{},p(-1)),null)
})
test('votes: tie, nobody, everyone, one winner',()=>{for(const [s,k] of [[[1,1],'tie'],[[0,0],'none'],[[2,0],'all'],[[2,2],'tie'],[[2,1],'top']])assert.equal(C.tally(s,k==='top'?3:2).kind,k,s.join())})
test('old saved addresses move to branch IDs',()=>{
 const m=C.migrate({likes:['1412 SE 12th Ave','1412 SE 12th Ave','gone'],notes:{'121 SW 3rd Ave':{t:1,n:5}}},data)
 assert.deepEqual(m.likes,['tinys-coffee-1412-se-12th-ave']);assert.deepEqual(Object.keys(m.notes),['mothers-bistro-121-sw-3rd-ave']);assert.deepEqual(C.migrate(null,data).likes,[])
})
test('map places never pass a price or vibe filter they have no evidence for',()=>{for(const k of ['cute','cozy','date','cheap','menu'])assert.equal(C.search(wide,C.understand('',[k]),ctx({status:()=>({open:false,end:0,state:'unknown'})})).length,0,k)})
test('small & local leaves out known chains on the map',()=>{const r=C.search(wide,C.understand('',['local']),ctx({status:()=>({open:false,end:0,state:'unknown'})})).map(x=>x.r.name);for(const n of ['McDonald\'s','Starbucks','Subway'])assert.ok(!r.includes(n),n);assert.ok(r.length>1500)})
test('distance is close to a known pair',()=>assert.ok(Math.abs(C.miles({latitude:45.52211,longitude:-122.67354},get('Tiny’s Coffee'))-1.16)<.1))

// ---- Everyday requests ----
const HERE={date:'2026-12-30',hour:18.5} // a Wednesday
const at=(text,here=HERE)=>{const w=C.when(C.understand(text).when,here);return w&&(w.isNow?'now':w.date+' '+w.hour)}
test('days and times in a request become a Portland date and hour',()=>{
 for(const [text,want] of [['dinner tonight','now'],['tonight','now'],['brunch sunday','2027-01-03 10.5'],['open at 9pm','2026-12-30 21'],['open at 5pm','2026-12-31 17'],['tomorrow at noon','2026-12-31 12'],['friday night','2027-01-01 19'],['quick lunch','2026-12-31 12.5'],['until midnight','2026-12-31 0'],['saturday at 7','2027-01-02 19'],['coffee at 7:30am tomorrow','2026-12-31 7.5'],['this weekend','2027-01-02 18.5'],['brunch',null],['date night',null],['after midnight',null]])
  assert.equal(at(text),want,text)
 assert.equal(at('brunch sunday',{date:'2027-01-03',hour:10}),'now')
 assert.equal(at('brunch sunday',{date:'2027-01-03',hour:20}),'2027-01-10 10.5')
 assert.equal(at('tonight',{date:'2026-12-30',hour:9}),'2026-12-30 19')
 assert.equal(C.withoutTime('thai tomorrow at 7pm'),'thai');assert.equal(C.withoutTime('Cozy Thai'),'Cozy Thai')
})
test('prices in everyday words',()=>{
 for(const [text,limit] of [['$15',15],['under 15',15],['burgers under $15',15],['$10-20',20],['around $20',20],['20 bucks',20],['lunch at 12',Infinity],['party of 6',Infinity]])assert.equal(C.understand(text).limit,limit,text)
 for(const text of ['not too expensive','reasonably priced','not pricey'])assert.deepEqual([...C.understand(text).need],['cheap'],text)
 assert.equal(C.withoutPrice('ramen under $19'),'ramen')
})
test('unknown facts are named, never matched or silently dropped',()=>{
 for(const text of ['kid friendly pizza','dog friendly','quiet','happy hour','big group','party of 6'])assert.ok(C.understand(text).read.some(x=>x[2]==='warn'&&/no information/.test(x[1])),text)
 assert.deepEqual(C.understand('kid friendly pizza').terms,['pizza'])
})
test('neighborhoods, sides of town and restaurant names',()=>{
 assert.equal(C.understand('sushi in the pearl').hood,'Pearl District');assert.equal(C.understand('st. johns').terms.length,0)
 assert.equal(C.understand('tacos northeast').side,'NE')
 const a=C.understand('Cozy Congee',[],0,x=>x==='cozy congee');assert.equal(a.need.size,0);assert.deepEqual(a.terms,['cozy','congee'])
 assert.equal(C.understand('burger king').hood,'')
})
test('words match foods, not fragments or lookalike dishes',()=>{
 const r=(o)=>({id:'x',name:'Cafe',address:'1 SE Oak St',cuisine:'Bowls',count:1,menus:[],hours:'0-24',okAt:0,...o})
 const c={now:0,isNow:true,date:'2026-12-30',hour:12,area:'',type:'',origin:null,radius:0,sort:'best',maxWait:null,wait:()=>null,status:x=>C.status(x,'2026-12-30',12,0)}
 const n=(q,o)=>C.search([r(o)],C.understand(q),c).length
 assert.equal(n('pho',{tip:'Use the phone line'}),0);assert.equal(n('tacos',{cuisine:'Mexican'}),1)
 assert.equal(n('thai',{menus:[{start:0,end:30,items:[{name:'Thai bowl',price:9}]}]}),0);assert.equal(n('not fast food',{extra:'fastfood'}),0)
})
