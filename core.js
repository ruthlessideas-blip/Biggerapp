// Decision logic for NoWait Eats. No page access here, so tests/core.test.js can check every rule directly.
const Core=(()=>{
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const NOTE_LIFE=30*60000,CHEAP=20,OLD_DAYS=14
const norm=s=>String(s).toLowerCase().replace(/[’'‘]/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')

// ---- Dates. All dates are Portland calendar dates written YYYY-MM-DD ----
function portland(ms){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(ms).map(x=>[x.type,x.value]))
 return {date:p.year+'-'+p.month+'-'+p.day,hour:+p.hour+p.minute/60}
}
const utc=date=>Date.parse(date+'T12:00:00Z')
const addDays=(date,n)=>new Date(utc(date)+n*86400000).toISOString().slice(0,10)
const weekday=date=>new Date(utc(date)).getUTCDay()
const pretty=date=>new Date(utc(date)).toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})
function clock(h){
 const m=Math.round(h*60);if(m%1440===0)return 'midnight'
 const hour=Math.floor(m/60)%24,min=m%60
 return (hour%12||12)+(min?':'+String(min).padStart(2,'0'):'')+(hour<12?' AM':' PM')
}
// Dates when restaurants commonly change hours.
function holiday(date){
 const [y,m,d]=date.split('-').map(Number),wd=weekday(date),nth=Math.ceil(d/7)
 const fixed={'1-1':['newyear','New Year’s Day'],'7-4':['july4','July 4'],'12-24':['xmaseve','Christmas Eve'],'12-25':['christmas','Christmas'],'12-31':['nye','New Year’s Eve']}[m+'-'+d]
 const found=fixed||(m===5&&wd===1&&d>24?['memorial','Memorial Day']:m===9&&wd===1&&nth===1?['labor','Labor Day']:m===11&&wd===4&&nth===4?['thanksgiving','Thanksgiving']:null)
 if(found)return {key:found[0],name:found[1]}
 const a=y%19,b=Math.floor(y/100),c=y%100,g=Math.floor((8*b+13)/25),h=(19*a+b-Math.floor(b/4)-g+15)%30,l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7,e=Math.floor((a+11*h+22*l)/451),q=h+l-7*e+114
 return m===Math.floor(q/31)&&d===q%31+1?{key:'easter',name:'Easter'}:null
}

// ---- Schedules ----
function periods(r,date){
 if(r.closed&&r.closed.includes(holiday(date)?.key))return []
 const week=r.hours.split(' '),v=week[weekday(date)]||week[0]
 return v==='x'?[]:v.split(',').map(x=>x.split('-').map(Number))
}
const ago=ms=>{const m=Math.max(0,Math.round(ms/60000));return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)===1?'1 day ago':Math.round(m/1440)+' days ago'}
// state: open, closed or check. "check" never counts as open. caution is a warning on an otherwise usable schedule.
function status(r,date,hour,now=Date.now()){
 if(r.doubt)return {state:'check',open:false,end:999,label:'Check hours',caution:r.doubt}
 if(r.season?.length&&!r.season.includes(+date.slice(5,7)))return {state:'check',open:false,end:999,label:'Check hours',caution:'Only winter hours are on file'}
 const spans=[]
 for(let i=-1;i<=8;i++)for(const [a,b] of periods(r,addDays(date,i))){
  const last=spans[spans.length-1],s=a+i*24,e=b+i*24
  if(last&&s<=last.end)last.end=Math.max(last.end,e);else spans.push({start:s,end:e,day:i})
 }
 const age=now-r.okAt,old=r.okAt&&age>OLD_DAYS*86400000?'Hours last confirmed '+ago(age):''
 const special=day=>{const h=holiday(addDays(date,day));return h&&!(r.closed||[]).includes(h.key)?h.name+' hours not confirmed':''}
 for(const s of spans){
  if(hour>=s.start&&hour<s.end){
   // The date the current shift began decides whether a holiday applies.
   const began=Math.max(...[-1,0,1].filter(i=>periods(r,addDays(date,i)).some(([a,b])=>hour>=a+i*24&&hour<b+i*24)))
   return {state:'open',open:true,end:s.end,label:s.end-s.start>=168?'Open 24 hours':'Open until '+clock(s.end),caution:special(began)||old}
  }
  if(s.start>hour){
   const h=holiday(date),shut=h&&r.closed?.includes(h.key)?'Closed '+h.name+' · ':''
   return {state:'closed',open:false,end:s.start,label:shut+(shut?'opens ':'Opens ')+(s.day>0?DAYS[weekday(addDays(date,s.day))]+' ':'')+clock(s.start),caution:special(s.day)||old,next:{date:addDays(date,s.day),hour:s.start-s.day*24}}
  }
 }
 return {state:'closed',open:false,end:998,label:'Closed',caution:old}
}

// ---- Freshness. Live results are merged over the saved snapshot, never the reverse ----
// fact: {value,ok,checked,state,doubt,was,changed}. See Live.py merge().
const REASONS={offline:'site could not be reached',limited:'site asked us to slow down',blocked:'site blocks automated readers',missing:'page was moved',review:'page format changed'}
function applyFacts(base,row){
 const r={...base,okAt:Date.parse(base.checked),live:false,menus:base.menus||[]}
 const f=row?.hours
 if(f){
  if(f.value)r.hours=f.value
  if(f.ok)r.okAt=Math.max(r.okAt,f.ok)
  r.live=f.state==='ok';r.hoursState=f.state;r.checkedAt=f.checked
  r.doubt=f.doubt||'';r.was=f.was||'';r.changed=f.changed||0
 }
 r.notice=row?.notice||''
 r.menus=r.menus.map(m=>{
  const g=row?.menus?.[m.url]
  if(!g)return {...m,okAt:Date.parse(base.checked)}
  return {...m,okAt:Math.max(Date.parse(base.checked),g.ok||0),state:g.state,doubt:g.doubt||'',
   items:m.items.map(i=>!g.value?i:i.name in g.value?{...i,price:g.value[i.name]}:{...i,gone:true}).filter(i=>!i.gone)}
 })
 return r
}
function evidence(r,now=Date.now()){
 const when=ago(now-r.okAt)
 if(r.doubt)return 'Last confirmed '+when
 if(r.live)return 'Read from the restaurant’s site '+when
 if(r.hoursState&&r.hoursState!=='ok')return 'Last read '+when+' · '+(REASONS[r.hoursState]||'latest check failed')
 return 'Read from the restaurant’s site '+portlandDate(r.okAt)
}
const portlandDate=ms=>pretty(portland(ms).date)

// ---- Menus. A lunch price is never shown as a dinner price ----
function menuFor(r,date,hour,st){
 const all=r.menus||[]
 if(!all.length)return {items:[],prices:[],meal:'',state:''}
 const at=st&&!st.open&&st.next?st.next.hour:((hour%24)+24)%24
 const h=at<4&&st?.open?at+24:at
 const use=all.filter(m=>h>=m.start&&h<m.end)
 const items=use.flatMap(m=>m.items.map(i=>({...i,meal:m.meal}))),prices=items.map(i=>i.price).filter(Number.isFinite).sort((a,b)=>a-b)
 const n=prices.length,median=n?n%2?prices[(n-1)/2]:(prices[n/2-1]+prices[n/2])/2:NaN
 return {items,prices,median,min:prices[0],max:prices[n-1],meal:use.map(m=>m.meal).filter(Boolean).join(' & '),url:use[0]?.url||all[0].url,
  okAt:Math.min(...(use.length?use:all).map(m=>m.okAt)),doubt:use.find(m=>m.doubt)?.doubt||'',state:use.find(m=>m.state&&m.state!=='ok')?.state||use[0]?.state||''}
}
const money=n=>'$'+(Number.isInteger(n)?n:n.toFixed(2))
function priceLine(m){
 if(!m.prices.length)return ''
 return (m.meal?m.meal+' mains ':'Mains ')+(m.min===m.max?money(m.min):money(m.min)+'–'+money(m.max))+(m.prices.length>2?' · middle '+money(m.median):'')
}

// ---- Understanding a request ----
const VIBES={cute:'Cute',cozy:'Cozy',date:'Date night',artsy:'Artsy',historic:'Historic',lively:'Lively',casual:'Casual',work:'Good for working',patio:'Outdoor seating'}
const WORDS=[
 ['local',/\b(?:non[ -]?chains?|not? (?:a )?chains?|independent|locally owned|small and local|local)\b/,'1–2 locations, not a known chain (ownership not verified)'],
 ['cute',/\b(?:cute|charming|adorable|whimsical|quirky)\b/,'cute (evidence quoted on each card)'],
 ['cozy',/\b(?:co[sz]y|comfy|homey|warm vibes?|snug)\b/,'cozy (evidence quoted on each card)'],
 ['date',/\b(?:date[ -]night|romantic|date spot|for a date|date|elegant|fancy)\b/,'date night (evidence quoted on each card)'],
 ['artsy',/\b(?:artsy|arty|local art)\b/,'artsy (evidence quoted on each card)'],
 ['historic',/\b(?:historic(?:al)?|old[ -]school|classic portland)\b/,'historic (evidence quoted on each card)'],
 ['lively',/\b(?:lively|vibrant|buzzing|energetic)\b/,'lively (evidence quoted on each card)'],
 ['casual',/\b(?:casual|relaxed|laid[ -]back|chill)\b/,'casual (evidence quoted on each card)'],
 ['work',/\b(?:wi-?fi|laptops?|to work|working|study|studying)\b/,'good for working (evidence quoted on each card)'],
 ['patio',/\b(?:patios?|outdoors?(?: seating)?|outside)\b/,'outdoor seating'],
 ['vegan',/\bvegan\b/,'vegan options listed'],
 ['gf',/\b(?:gluten[ -]free|gf)\b/,'gluten-free options listed'],
 ['menu',/\b(?:good|great|nice) menus?\b/,'3 or more dishes we’ve read (quality isn’t rated)'],
 ['late',/\b(?:24(?:\/7|[ -]?hours?)|all night)\b/,'open 24 hours'],
 ['night',/\b(?:open late|late[ -]night|after midnight)\b/,'open past 11 PM that day'],
 ['open',/\b(?:open (?:right )?now|open then|open)\b/,'open at the chosen time'],
 ['pickup',/\b(?:pick[ -]?up|take[ -]?out|to[ -]go|takeaway)\b/,'pickup link'],
 ['reserve',/\b(?:reservations?|book(?:able|ing)?|reserve)\b/,'reservation link'],
 ['cheap',/\b(?:semi[ -]?cheap|cheap|affordable|inexpensive|budget[ -]?friendly|budget)\b/,'middle main at '+money(CHEAP)+' or less for that meal'],
]
const FLAGS=WORDS.map(w=>w[0])
const NOWAIT=/\b(?:no[ -]?waits?|no lines?|no queue|without (?:a )?waits?|short waits?|quick(?:ly)?|fast)\b(?! food)/
const STOP=/^(?:a|an|the|and|or|with|for|in|at|on|of|to|my|i|im|us|we|want|need|some|something|somewhere|anything|portland|pdx|place|places|spot|spots|restaurants?|find|me|please|near|nearby|around|here|now|today|good|great|nice|best|food|eat|eats|that|is|are|really|very|vibes?|but|dinner|lunch)$/
function understand(text,flags=[],budget=0){
 let s=' '+norm(text)+' '
 const need=new Set(flags),like=new Set(),avoid=[],read=[],out={limit:budget||Infinity,strict:false,nowait:false}
 s=s.replace(/(?:under|below|less than|up to|max(?:imum)?|at most)\s*\$?\s*(\d+(?:\.\d+)?)(?:\s*(?:dollars|bucks))?|\$(\d+(?:\.\d+)?)\s*(?:or less|or under|max)/g,(m,a,b)=>{
  const n=+(a||b),strict=/under|below|less than/.test(m)&&!/or under/.test(m)
  if(n<out.limit){out.limit=n;out.strict=strict}
  read.push([m.trim(),'a listed main '+(strict?'under ':'up to ')+money(n)]);return ' , '
 })
 if(NOWAIT.test(s)){const m=s.match(NOWAIT)[0];out.nowait=true;read.push([m,'can’t be promised: no live feed. Fresh wait reports come first']);s=s.replace(NOWAIT,' ')}
 // "ideally", "maybe" and "prefer" make a wish that affects order, not a rule that hides places.
 s=s.replace(/\b(?:ideally|maybe|preferably|prefer(?:red)?|hopefully|bonus if)\b([^,.;]*)/g,(m,part)=>{
  let rest=part;for(const [k,re] of WORDS)if(re.test(rest)){like.add(k);read.push([rest.match(re)[0],'preferred: '+k.replace('gf','gluten-free')+' ranks higher']);rest=rest.replace(re,' ')}
  return rest
 })
 s=s.replace(/\bnon?t? (?:a )?(?!chain)([a-z]{3,})\b/g,(m,w)=>{if(/^(?:chains?|wait|line)$/.test(w))return m;avoid.push(w);read.push([m.trim(),'leaves out “'+w+'”']);return ' '})
 for(const [k,re,means] of WORDS){const g=new RegExp(re.source,'g');if(re.test(s)){read.push([s.match(re)[0].trim(),means]);need.add(k);s=s.replace(g,' ')}}
 const terms=s.replace(/[^a-z0-9$&+\- ]/g,' ').split(/\s+/).filter(t=>t&&t!=='-'&&!STOP.test(t))
 if(terms.length)read.push([terms.join(' '),'matched against names, dishes, cuisines and streets'])
 return {...out,need,like,avoid,terms,read}
}

// ---- Matching ----
const isSmall=r=>r.mapped?!r.chain:r.count===1||r.count===2
const miles=(o,r)=>o?Math.hypot((r.lat-o.latitude)*69,(r.lon-o.longitude)*48.4):0
const hay=r=>r._hay||(r._hay=norm([r.name,r.address,r.area,Array.isArray(r.cuisine)?r.cuisine.join(' '):r.cuisine,r.extra||'',r.why||'',r.tip||'',...(r.menus||[]).flatMap(m=>m.items.map(i=>i.name))].join(' ')))
const ALSO={brunch:'breakfast',tacos:'mexican',taco:'mexican',bbq:'barbecue',boba:'bubble tea',noodles:'ramen',donuts:'doughnut',donut:'doughnut',doughnuts:'donut',cafe:'coffee',veggie:'vegetarian'}
const wordIn=(h,t)=>{
 const text=' '+h.replace(/[^a-z0-9&+]/g,' '),stem=t.length>4&&t.endsWith('s')&&!t.endsWith('ss')?t.slice(0,-1):t
 return text.includes(' '+stem)||!!ALSO[t]&&text.includes(' '+ALSO[t])
}
const has=(r,k)=>r.mapped?({patio:'o',vegan:'v',gf:'g',pickup:'p',reserve:'r',work:'i'}[k]?(r.attrs||'').includes({patio:'o',vegan:'v',gf:'g',pickup:'p',reserve:'r',work:'i'}[k]):false):
 k==='vegan'?(r.diet||'').includes('v'):k==='gf'?(r.diet||'').includes('g'):k==='pickup'?!!r.pickup:k==='reserve'?!!r.reserve:!!r.vibes?.[k]
const pastEleven=(r,date)=>periods(r,date).some(([,b])=>b>23)
const VIBE_KEYS=Object.keys(VIBES)
function test(r,ask,ctx){
 const {need}=ask,st=ctx.status(r),menu=r.mapped?{items:[],prices:[]}:menuFor(r,ctx.date,ctx.hour,st)
 for(const k of need){
  if(k==='open'){if(!st.open)return null}
  else if(k==='local'){if(!isSmall(r))return null}
  else if(k==='menu'){if(menu.items.length<3)return null}
  else if(k==='cheap'){if(!(menu.median<=CHEAP))return null}
  else if(k==='late'){if(r.doubt||r.hours!=='0-24')return null}
  else if(k==='night'){if(st.state==='check'||!r.hours||!pastEleven(r,ctx.date))return null}
  else if(!has(r,k))return null
 }
 if(ask.limit<Infinity&&!menu.prices.some(p=>ask.strict?p<ask.limit:p<=ask.limit))return null
 const h=hay(r)
 if(!ask.terms.every(t=>wordIn(h,t))||ask.avoid.some(t=>wordIn(h,t)))return null
 if(ctx.area&&ctx.area!==r.area||ctx.type&&![].concat(r.cuisine).includes(ctx.type))return null
 const distance=miles(ctx.origin,r)
 if(ctx.origin&&ctx.radius&&distance>ctx.radius)return null
 const wait=ctx.wait(r.id)
 if(ctx.maxWait!=null&&!(wait&&wait.lo<=ctx.maxWait))return null
 let score=0
 for(const k of ask.like)if(k==='cheap'?menu.median<=CHEAP:k==='local'?isSmall(r):k==='open'?st.open:k==='menu'?menu.items.length>2:has(r,k))score++
 return {r,st,menu,distance,wait,score}
}
const CMP={
 best:(a,b)=>b.st.open-a.st.open||b.score-a.score||!!a.st.caution-!!b.st.caution||a.repeat-b.repeat||(a.st.open?0:a.st.end-b.st.end),
 closest:(a,b)=>a.distance-b.distance,
 price:(a,b)=>(a.menu.median||1e3)-(b.menu.median||1e3),
 closing:(a,b)=>b.st.open-a.st.open||a.st.end-b.st.end,
 name:(a,b)=>a.r.name.localeCompare(b.r.name),
}
function search(list,ask,ctx){
 const rows=list.map(r=>test(r,ask,ctx)).filter(Boolean),seen={}
 for(const x of rows){const k=x.r.name+x.st.open;x.repeat=seen[k]=(seen[k]??-1)+1}
 // Known short waits lead only when the person asked about waits.
 const w=x=>x.wait?x.wait.lo:999
 rows.sort((a,b)=>(ask.nowait||ctx.sort==='wait'?w(a)-w(b):0)||(CMP[ctx.sort]||CMP.best)(a,b))
 return rows
}
// When nothing matches, find the single constraint that is worth dropping. Everything else stays.
function relax(list,ask,ctx){
 const tries=[]
 const drop=(k,label)=>{if(ask.need.has(k)){const need=new Set(ask.need);need.delete(k);tries.push([{...ask,need},ctx,label,{flag:k}])}}
 drop('local','places with more locations');drop('open','places that aren’t confirmed open then');drop('menu','places with shorter menus on file');drop('cheap','places above the semi-cheap line')
 if(ctx.radius)tries.push([ask,{...ctx,radius:0},'places farther away',{field:'radius'}])
 if(ctx.area)tries.push([ask,{...ctx,area:''},'the rest of Portland',{field:'area'}])
 for(const k of [...VIBE_KEYS,'vegan','gf','pickup','reserve','night','late'])drop(k,'places without “'+(VIBES[k]||{vegan:'vegan',gf:'gluten-free',pickup:'pickup',reserve:'reservations',night:'open late',late:'24 hours'}[k]).toLowerCase()+'” on file')
 if(ask.limit<Infinity)tries.push([{...ask,limit:Infinity},ctx,'places above '+money(ask.limit)+' or without prices on file',{field:'budget'}])
 if(ctx.maxWait!=null)tries.push([ask,{...ctx,maxWait:null},'places without a fresh wait report',{field:'wait'}])
 for(const [a,c,label,change] of tries){const n=search(list,a,c).length;if(n)return {label,count:n,change}}
 return null
}

// ---- Waits. Unknown stays unknown. Reports expire ----
function waitFor(id,now,notes,posted,live=true){
 if(!live)return null
 const p=posted?.[id]
 if(p&&p.expires>now&&p.at<=now+60000)return {lo:p.lo,hi:p.hi,at:p.at,party:p.party,by:'host',text:'Host posted '+(p.hi?p.lo===p.hi?p.lo+' min':p.lo+'–'+p.hi+' min':'no wait')+(p.party?' for '+p.party:'')+' · '+ago(now-p.at)}
 const n=notes?.[id]
 if(n&&now-n.t<NOTE_LIFE&&n.t<=now+60000)return {lo:n.n,hi:n.n,at:n.t,party:n.p,by:'you',text:'Your note: '+(n.n?n.n+' min':'no wait')+(n.p?' for '+n.p:'')+' · '+ago(now-n.t)}
 return null
}
// ---- Group vote ----
function tally(scores,voters){
 const top=Math.max(...scores),leaders=scores.filter(s=>s===top).length
 return top<=0?{kind:'none',title:'No votes in favor'}:leaders>1?{kind:'tie',title:'It’s a tie'}:top===voters?{kind:'all',title:'Everyone agrees!'}:{kind:'top',title:'Top choice'}
}
// Version 1 stored addresses. Version 2 stores branch IDs.
function migrate(old,list){
 const id=Object.fromEntries(list.map(r=>[r.address,r.id])),notes={}
 for(const [a,n] of Object.entries(old?.notes||{}))if(id[a])notes[id[a]]=n
 return {v:2,likes:[...new Set((old?.likes||[]).map(a=>id[a]).filter(Boolean))],notes}
}
return {DAYS,CHEAP,NOTE_LIFE,VIBES,FLAGS,WORDS,norm,portland,addDays,weekday,pretty,clock,holiday,periods,ago,status,applyFacts,evidence,portlandDate,menuFor,priceLine,money,understand,isSmall,miles,test,search,relax,waitFor,tally,migrate}
})()
if(typeof module!=='undefined')module.exports=Core
