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
// closed holds holiday keys, or dates such as 2027-01-05 for one announced closure.
const shut=(r,date)=>!!r.closed&&(r.closed.includes(date)||r.closed.includes(holiday(date)?.key))
function periods(r,date){
 if(shut(r,date))return []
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
 const special=day=>{const h=holiday(addDays(date,day));return h&&!shut(r,addDays(date,day))?h.name+' hours not confirmed':''}
 for(const s of spans){
  if(hour>=s.start&&hour<s.end){
   // The date the current shift began decides whether a holiday applies.
   const began=Math.max(...[-1,0,1].filter(i=>periods(r,addDays(date,i)).some(([a,b])=>hour>=a+i*24&&hour<b+i*24)))
   return {state:'open',open:true,end:s.end,label:s.end-s.start>=168?'Open 24 hours':'Open until '+clock(s.end),caution:special(began)||old}
  }
  if(s.start>hour){
   const why=shut(r,date)?'Closed '+(holiday(date)?.name||'for the day')+' · ':''
   return {state:'closed',open:false,end:s.start,label:why+(why?'opens ':'Opens ')+(s.day>0?DAYS[weekday(addDays(date,s.day))]+' ':'')+clock(s.start),caution:special(s.day)||old,next:{date:addDays(date,s.day),hour:s.start-s.day*24}}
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
 ['cute',/\b(?:cute|charming|adorable|whimsical|quirky|fun)\b/,'cute (evidence quoted on each card)'],
 ['cozy',/\b(?:co[sz]y|comfy|homey|warm vibes?|snug)\b/,'cozy (evidence quoted on each card)'],
 ['date',/\b(?:date[ -]night|romantic|date spot|for a date|date|elegant|fancy|upscale|anniversary)\b/,'date night (evidence quoted on each card)'],
 ['artsy',/\b(?:artsy|arty|local art)\b/,'artsy (evidence quoted on each card)'],
 ['historic',/\b(?:historic(?:al)?|old[ -]school|classic portland)\b/,'historic (evidence quoted on each card)'],
 ['lively',/\b(?:lively|vibrant|buzzing|energetic)\b/,'lively (evidence quoted on each card)'],
 ['casual',/\b(?:casual|relaxed|laid[ -]back|chill|low[ -]key)\b/,'casual (evidence quoted on each card)'],
 ['work',/\b(?:wi-?fi|laptops?|to work|working|study|studying)\b/,'good for working (evidence quoted on each card)'],
 ['patio',/\b(?:patios?|outdoors?(?: seating)?|outside)\b/,'outdoor seating'],
 ['vegan',/\bvegan\b/,'vegan options listed'],
 ['veg',/\b(?:vegetarian|veggie|meatless)\b/,'vegetarian or vegan options listed'],
 ['gf',/\b(?:gluten[ -]free|gf)\b/,'gluten-free options listed'],
 ['wheel',/\b(?:wheelchair(?:[ -](?:accessible|access|friendly))?|accessible)\b/,'wheelchair access noted on the map. We haven’t recorded it for checked spots'],
 ['cart',/\bfood ?(?:carts?|trucks?)\b/,'food carts and trucks'],
 ['menu',/\b(?:good|great|nice) menus?\b/,'3 or more dishes we’ve read (quality isn’t rated)'],
 ['late',/\b(?:24(?:\/7|[ -]?hours?)|all night)\b/,'open 24 hours'],
 ['night',/\b(?:open late|late[ -]night|after midnight)\b/,'open past 11 PM that day'],
 ['open',/\b(?:open (?:right )?now|open then|open)\b/,'open at the chosen time'],
 ['pickup',/\b(?:pick[ -]?up|take[ -]?out|to[ -]go|takeaway)\b/,'pickup link'],
 ['reserve',/\b(?:reservations?|book(?:able|ing)?|reserve)\b/,'reservation link'],
 ['cheap',/\b(?:semi[ -]?cheap|not? (?:too |very |so |that )?(?:expensive|pricey|spendy)|cheap(?:er|ish)?|affordable|inexpensive|reasonabl[ey](?: priced)?|budget[ -]?friendly|budget)\b/,'middle main at '+money(CHEAP)+' or less for that meal'],
]
const FLAGS=WORDS.map(w=>w[0])
const NOWAIT=/\b(?:no[ -]?waits?|no lines?|no queue|without (?:a )?waits?|short waits?|quick(?:ly)?|fast)\b/
const STOP=/^(?:a|an|the|and|or|with|for|in|at|on|of|to|by|my|i|im|us|we|me|you|your|our|want|need|craving|feel|feeling|like|like|looking|lets|get|getting|grab|go|going|have|can|could|should|where|what|whats|which|any|some|something|somewhere|anything|anywhere|portland|pdx|oregon|place|places|spot|spots|restaurants?|joints?|shops?|street|district|neighborhood|find|show|please|near|nearby|close|around|here|there|right|now|today|time|good|great|nice|best|top|favorite|tasty|delicious|yummy|food|foods|eat|eats|eating|eatery|options?|hungry|meal|that|this|is|are|its|it|be|really|very|super|too|so|but|not|vibes?|s|dinner|lunch|warm)$/
// Things people ask for that no source we use records. Saying so beats returning nothing, or pretending.
const UNKNOWN=[
 [/\b(?:kids?|child|children|family|toddler|baby)(?:[ -]?friendly|s menu)?\b/,'whether a place suits kids'],[/\b(?:dogs?|pets?)[ -]?friendly\b/,'dog policies'],
 [/\bhappy hours?\b/,'happy hour deals'],[/\blive (?:music|bands?)\b/,'live music'],[/\b(?:quiet|not (?:too )?(?:loud|noisy)|peaceful)\b/,'noise levels'],
 [/\b(?:big|large) (?:group|party|table)s?\b|\bgroups?\b|\b(?:party|table|group) (?:of|for) \d+\b|\bfor \d+ (?:people|persons?|adults)\b/,'group seating. Call ahead'],
 [/\b(?:free |easy )?parking\b/,'parking'],[/\b(?:rooftop|with a view|scenic|waterfront view)\b/,'views'],[/\b(?:healthy|high protein|keto|low carb)\b/,'nutrition'],
 [/\b(?:highly|top|best)[ -]rated\b|\b(?:\d|five|four)[ -]stars?\b/,'ratings'],
]
// Official neighborhood names from OpenStreetMap, plus what people call them.
const HOODS={'pearl district':'Pearl District','the pearl':'Pearl District',pearl:'Pearl District',downtown:'Downtown','old town chinatown':'Old Town','old town':'Old Town',chinatown:'Old Town','nob hill':'Northwest District',slabtown:'Northwest District','alphabet district':'Northwest District','northwest district':'Northwest District','goose hollow':'Goose Hollow','south waterfront':'South Portland','lloyd district':'Lloyd District',lloyd:'Lloyd District','st johns':'Saint Johns','saint johns':'Saint Johns','multnomah village':'Multnomah','mt tabor':'Mount Tabor','mount tabor':'Mount Tabor','north tabor':'North Tabor','sellwood moreland':'Sellwood-Moreland',sellwood:'Sellwood-Moreland',westmoreland:'Sellwood-Moreland','foster powell':'Foster-Powell','central eastside':'Buckman',ladds:'Hosford-Abernethy','ladds addition':'Hosford-Abernethy','beaumont village':'Beaumont-Wilshire','hayden island':'Hayden Island','grant park':'Grant Park','arbor lodge':'Arbor Lodge','rose city park':'Rose City Park','cathedral park':'Cathedral Park','university park':'University Park','creston kenilworth':'Creston-Kenilworth','sullivans gulch':'Sullivan\'s Gulch',buckman:'Buckman',kerns:'Kerns',montavilla:'Montavilla',kenton:'Kenton',lents:'Lents',cully:'Cully',concordia:'Concordia',irvington:'Irvington',laurelhurst:'Laurelhurst',eastmoreland:'Eastmoreland',hillsdale:'Hillsdale',hollywood:'Hollywood',parkrose:'Parkrose',woodstock:'Woodstock',woodlawn:'Woodlawn',sabin:'Sabin',alameda:'Alameda',piedmont:'Piedmont',eliot:'Eliot',roseway:'Roseway'}
const HOOD=new RegExp('\\b(?:in |around |near )?(?:the )?('+Object.keys(HOODS).sort((a,b)=>b.length-a.length).join('|')+')\\b(?: (?:neighborhood|area))?')
const SIDES={northwest:'NW',northeast:'NE',southwest:'SW',southeast:'SE',nw:'NW',ne:'NE',sw:'SW',se:'SE','north portland':'N'}

// ---- Days and times inside a request: "dinner tonight", "brunch Sunday", "open at 9pm" ----
// [first hour, last hour, hour to use when that part of the day is not happening now]
const PARTS={breakfast:[6,11,9],brunch:[9,14,10.5],lunch:[11,15,12.5],dinner:[16.5,22,18.5],supper:[16.5,22,18.5],morning:[6,11.5,9],afternoon:[12,17,14],evening:[17,23,19],tonight:[17,28,19],night:[17,28,19]}
const DAYNAMES={sunday:0,monday:1,tuesday:2,tues:2,wednesday:3,weds:3,thursday:4,thurs:4,friday:5,fri:5,saturday:6,sat:6}
function readTime(text){
 let s=text,w=null;const said=[]
 const take=(re,fn)=>{const m=s.match(re);if(!m)return;const v=fn(m);if(!v)return;w={...w,...v};said.push(m[0].trim());s=s.replace(re,v.keep||' ')}
 take(/\b(?:at|after|around|by|until|till|til|before|from)?\s*(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\b\.?/,m=>({hour:+m[1]%12+(m[3]==='p'?12:0)+(+m[2]||0)/60}))
 if(w?.hour==null)take(/\b(?:at|around|by|until|till|til)\s+(1[0-2]|[1-9])(?::([0-5]\d))?\b(?!\s*(?:st|nd|rd|th|min|people|\d))/,m=>({hour:(+m[1]===11?11:+m[1]===12?12:+m[1]+12)+(+m[2]||0)/60}))
 if(w?.hour==null)take(/\b(?:at|around|by|until|till|til)?\s*(noon|midnight)\b/,m=>/after midnight/.test(s)?null:{hour:m[1]==='noon'?12:24})
 take(/\btomorrow\b/,()=>({add:1}))
 if(w?.add==null){
  take(/\b(?:this |next )?weekend\b/,()=>({weekend:true}))
  take(/\b(?:this |on |next )?(sunday|monday|tuesday|tues|wednesday|weds|thursday|thurs|friday|fri|saturday|sat)\b/,m=>({wd:DAYNAMES[m[1]]}))
 }
 take(/\btonight\b/,()=>({part:'tonight',today:true}))
 const dated=()=>w&&(w.add!=null||w.weekend||w.wd!=null||w.today)
 take(/\bthis (morning|afternoon|evening)\b/,m=>({part:m[1],today:true}))
 if(dated())take(/\b(morning|afternoon|evening|night)\b/,m=>({part:m[1]}))
 // Breakfast and brunch are also kinds of food, so those words stay in the search.
 take(/\b(dinner|supper|lunch)\b/,m=>({part:m[1]}))
 if(dated()&&!['dinner','supper','lunch'].includes(w.part)){const m=s.match(/\b(breakfast|brunch)\b/);if(m){w.part=m[1];said.push(m[1])}}
 return {rest:s,when:w,said:said.join(' ')}
}
// Turn that into a Portland date and hour. here is portland(now).
function when(w,here){
 if(!w)return null
 const today=weekday(here.date),part=PARTS[w.part]
 let add=w.add??(w.weekend?(today%6===0?0:6-today):w.wd!=null?(w.wd-today+7)%7:0)
 if(add===0&&w.hour==null&&(part?here.hour>=part[0]&&here.hour<part[1]||w.today&&here.hour<4:true))return {date:here.date,hour:here.hour,isNow:true}
 let hour=w.hour??(part?part[2]:18.5)
 if(add===0&&hour<=here.hour)add=w.wd!=null?7:1
 if(hour>=24){hour-=24;add++}
 return {date:addDays(here.date,add),hour,isNow:false}
}
const PRICE=/(?:under|below|less than|up to|around|about|max(?:imum)?|at most)\s*\$\s*(\d+(?:\.\d+)?)|(?:under|below|less than|up to|max(?:imum)?|at most)\s*(\d+(?:\.\d+)?)(?!\s*(?:-|min|mile|hour|people))(?:\s*(?:dollars|bucks))?|\$\d+\s*(?:-|to)\s*\$?(\d+)|\$(\d+(?:\.\d+)?)(?:\s*(?:or less|or under|max))?|\b(\d+)\s*(?:dollars|bucks)\b/g
function understand(text,flags=[],budget=0,isName=()=>false){
 let s=' '+norm(text).replace(/\b(st|mt)\./g,'$1').replace(/\s+/g,' ')+' '
 const need=new Set(flags),like=new Set(),avoid=[],read=[],out={limit:budget||Infinity,strict:false,nowait:false,when:null,hood:'',side:''}
 // "Cozy Congee" is a restaurant, not a mood.
 if(isName(s.trim())){const w=s.trim();return {...out,need,like,avoid,terms:w.replace(/[^a-z0-9&+ ]/g,' ').split(/\s+/).filter(Boolean),read:[[w,'the name of a place']]}}
 s=s.replace(/\b(?:under|below|less than|up to)\s*\d+\s*min(?:ute)?s?\b/,' no wait ')
 s=s.replace(PRICE,(m,...g)=>{
  const n=+g.slice(0,5).find(Boolean),strict=/under|below|less than/.test(m)&&!/or under/.test(m)
  if(n<out.limit){out.limit=n;out.strict=strict}
  read.push([m.trim(),'a listed main '+(strict?'under ':'up to ')+money(n)]);return ' , '
 })
 for(const [re,what] of UNKNOWN){const m=s.match(re);if(m){read.push([m[0].trim(),'not used: we have no information on '+what,'warn']);s=s.replace(re,' ')}}
 const t=readTime(s);s=t.rest
 if(t.when){out.when=t.when;need.add('open')
  read.push([t.said,'only places open then'])}
 // Two-word foods are matched as one word.
 s=s.replace(/\bfast food\b/g,'fastfood').replace(/\bdim sum\b/g,'dimsum').replace(/\bice cream\b/g,'icecream')
 if(NOWAIT.test(s)){const m=s.match(NOWAIT)[0];out.nowait=true;read.push([m,'can’t be promised: no live feed. Fresh wait reports come first']);s=s.replace(NOWAIT,' ')}
 // "ideally", "maybe" and "prefer" make a wish that affects order, not a rule that hides places.
 s=s.replace(/\b(?:ideally|maybe|preferably|prefer(?:red)?|hopefully|bonus if)\b([^,.;]*)/g,(m,part)=>{
  let rest=part;for(const [k,re] of WORDS)if(re.test(rest)){like.add(k);read.push([rest.match(re)[0],'preferred: '+k.replace('gf','gluten-free')+' ranks higher']);rest=rest.replace(re,' ')}
  return rest
 })
 s=s.replace(/\bno[nt]? (?:a )?(?!chain|too |very |so |that |expensive|pricey|spendy)([a-z]{3,})\b/g,(m,w)=>{if(/^(?:chains?|wait|line)$/.test(w))return m;avoid.push(w);read.push([m.trim().replace('fastfood','fast food'),'leaves out “'+w.replace('fastfood','fast food')+'”']);return ' '})
 const h=s.match(HOOD)
 if(h){out.hood=HOODS[h[1]];read.push([h[1],'in or on '+out.hood]);s=s.replace(HOOD,' ')}
 const side=s.match(/\b(north portland|northwest|northeast|southwest|southeast|nw|ne|sw|se)\b(?: portland)?/)
 if(side){out.side=SIDES[side[1]];read.push([side[0],out.side+' Portland']);s=s.replace(side[0],' ')}
 for(const [k,re,means] of WORDS){const g=new RegExp(re.source,'g');if(re.test(s)){read.push([s.match(re)[0].trim(),means]);need.add(k);s=s.replace(g,' ')}}
 const terms=s.replace(/[^a-z0-9$&+\- ]/g,' ').split(/\s+/).filter(t=>t&&!/^[-$&+]+$/.test(t)&&!STOP.test(t))
 if(terms.length)read.push([terms.map(plain).join(' '),'matched against names, dishes, cuisines and streets'])
 return {...out,need,like,avoid,terms,read}
}
const plain=t=>({fastfood:'fast food',dimsum:'dim sum',icecream:'ice cream'})[t]||t
// Remove the part of a request that a control on the page now decides.
const withoutTime=text=>{const t=readTime(' '+text.toLowerCase()+' ');if(!t.when)return text;return t.rest.replace(/\s+/g,' ').trim()}
const withoutPrice=text=>text.replace(new RegExp(PRICE.source,'gi'),' ').replace(/\s+/g,' ').trim()

// ---- Matching ----
const isSmall=r=>r.mapped?!r.chain:r.count===1||r.count===2
const miles=(o,r)=>o?Math.hypot((r.lat-o.latitude)*69,(r.lon-o.longitude)*48.4):0
const hay=r=>r._hay||(r._hay=norm([r.name,r.address,r.area,Array.isArray(r.cuisine)?r.cuisine.join(' '):r.cuisine,r.extra||'',r.hood||'',r.mapped&&(r.attrs||'').includes('f')?'fastfood':'',r.mapped&&(r.attrs||'').includes('h')?'halal':'',r.mapped&&(r.attrs||'').includes('k')?'kosher':'',r.why||'',r.tip||'',...(r.menus||[]).flatMap(m=>m.items.map(i=>i.name))].join(' ')).replace(/\bdim sum\b/g,'dimsum').replace(/\bice cream\b/g,'icecream'))
const ALSO={brunch:['breakfast'],taco:['mexican'],burrito:['mexican'],bbq:['barbecue'],boba:['bubble tea'],noodle:['ramen','pho','noodles'],donut:['doughnut'],doughnut:['donut'],cafe:['coffee'],espresso:['coffee'],coffee:['cafe'],pasta:['italian'],gyro:['greek','mediterranean'],falafel:['middle eastern'],soup:['ramen','pho'],dimsum:['cantonese'],icecream:['ice cream','gelato'],sweet:['dessert'],sweets:['dessert'],cocktail:['bar'],drinks:['bar'],beer:['pub','brewery'],curry:['indian','thai'],diner:['diner'],steak:['steakhouse'],bakery:['pastry']}
// Short words must match whole, so "pho" does not find "phone". Longer ones may start a word.
const inText=(text,w)=>w.length<=4?text.includes(' '+w+' ')||text.includes(' '+w+'s '):text.includes(' '+w)
// A "Thai bowl" on a menu does not make a Thai restaurant, so these words skip dish names.
const NATION=/^(?:thai|korean|mexican|chinese|vietnamese|italian|japanese|indian|greek|cuban|haitian|ethiopian|hawaiian|french|spanish|peruvian|lebanese|cajun)$/
const style=r=>r._style||(r._style=norm([r.name,r.address,[].concat(r.cuisine).join(' '),r.extra||'',r.why||''].join(' ')))
const wordIn=(h,t)=>{
 const text=' '+h.replace(/[^a-z0-9&+]/g,' ')+' ',stem=t.length>3&&t.endsWith('s')&&!t.endsWith('ss')?t.slice(0,-1):t
 return inText(text,stem)||(ALSO[stem]||ALSO[t]||[]).some(w=>inText(text,w))
}
const CODE={patio:'o',vegan:'v',veg:'e',gf:'g',pickup:'p',reserve:'r',work:'i',wheel:'w',cart:'c'}
const has=(r,k)=>r.mapped?!!CODE[k]&&(r.attrs||'').includes(CODE[k]):
 k==='vegan'?(r.diet||'').includes('v'):k==='veg'?(r.diet||'').includes('v')||hay(r).includes('vegetarian'):k==='gf'?(r.diet||'').includes('g'):k==='pickup'?!!r.pickup:k==='reserve'?!!r.reserve:k==='cart'?/food (?:cart|truck)/.test(hay(r)):!!r.vibes?.[k]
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
 if(!ask.terms.every(t=>wordIn(NATION.test(t)?style(r):h,t))||ask.avoid.some(t=>wordIn(h,t)))return null
 // A neighborhood name also counts when it is part of the street or place name.
 if(ask.hood&&r.hood!==ask.hood&&(/[ -]/.test(ask.hood)||!norm(r.name+' '+r.address).includes(norm(ask.hood)+' ')))return null
 if(ask.side&&r.area!==ask.side)return null
 if(ctx.area&&ctx.area!==r.area||ctx.type&&![].concat(r.cuisine).includes(ctx.type))return null
 const distance=miles(ctx.origin,r)
 if(ctx.origin&&ctx.radius&&distance>ctx.radius)return null
 const wait=ctx.wait(r.id)
 if(ctx.maxWait!=null&&!(wait&&wait.lo<=ctx.maxWait))return null
 // What a place is known for beats one dish on its menu.
 const known=norm(r.name+' '+[].concat(r.cuisine).join(' ')),fit=ask.terms.filter(t=>wordIn(known,t)).length
 let score=0
 for(const k of ask.like)if(k==='cheap'?menu.median<=CHEAP:k==='local'?isSmall(r):k==='open'?st.open:k==='menu'?menu.items.length>2:has(r,k))score++
 // A vibe quoted from the restaurant's own site ranks above our reading of one.
 const proof=[...ask.need,...ask.like].filter(k=>r.vibes?.[k]?.[1]==='site').length
 return {r,st,menu,distance,wait,score,fit,proof,shown:(menu.prices.length>0)+(Object.keys(r.vibes||{}).length>0)}
}
const CMP={
 best:(a,b)=>b.st.open-a.st.open||b.score-a.score||b.fit-a.fit||!!a.st.caution-!!b.st.caution||a.repeat-b.repeat||b.proof-a.proof||b.shown-a.shown||isSmall(b.r)-isSmall(a.r)||(a.st.open?0:a.st.end-b.st.end),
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
 drop('local','places with more locations');drop('open','places that aren’t confirmed open then');drop('menu','places with shorter menus on file');drop('cheap','places above '+money(CHEAP)+' or without prices on file')
 if(ask.hood)tries.push([{...ask,hood:''},ctx,'places outside '+ask.hood,{word:ask.read.find(x=>x[1].startsWith('in or on '))?.[0]}])
 if(ctx.radius)tries.push([ask,{...ctx,radius:0},'places farther away',{field:'radius'}])
 if(ctx.area)tries.push([ask,{...ctx,area:''},'the rest of Portland',{field:'area'}])
 for(const k of [...VIBE_KEYS,'vegan','veg','gf','wheel','cart','pickup','reserve','night','late'])drop(k,'places without “'+(VIBES[k]||{vegan:'vegan',veg:'vegetarian',wheel:'wheelchair access',cart:'food cart',gf:'gluten-free',pickup:'pickup',reserve:'reservations',night:'open late',late:'24 hours'}[k]).toLowerCase()+'” on file')
 if(ask.limit<Infinity)tries.push([{...ask,limit:Infinity},ctx,'places above '+money(ask.limit)+' or without prices on file',{field:'budget'}])
 if(ask.terms.length>1||ask.terms.length&&(ask.need.size||ask.hood||ask.side))for(const t of ask.terms)tries.push([{...ask,terms:ask.terms.filter(x=>x!==t)},ctx,'places that don’t mention “'+plain(t)+'”',{word:plain(t)}])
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
return {DAYS,CHEAP,NOTE_LIFE,VIBES,FLAGS,WORDS,norm,portland,addDays,weekday,pretty,clock,holiday,periods,ago,status,applyFacts,evidence,portlandDate,menuFor,priceLine,money,understand,when,withoutTime,withoutPrice,isSmall,miles,test,search,relax,waitFor,tally,migrate}
})()
if(typeof module!=='undefined')module.exports=Core
