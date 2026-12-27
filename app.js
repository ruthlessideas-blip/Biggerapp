// Page behavior. Rules live in core.js, facts in data.js.
const liveMode=false // Live.py switches this on when it serves the page.
const linkEdition=false // build.py switches this on for the edition opened from a private claude.ai link. That page can't use location, sharing or live checks.
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const paths={people:'M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M17 4q6 3 0 7m0 3q5 1 5 7',sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z',spark:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3M19 2v6m-3-3h6',house:'M3 10l9-8 9 8v11H3zM9 21v-8h6v8',cup:'M3 9h14v5q0 7-7 7t-7-7zM17 10h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3',heart:'M20.5 5.5Q16 1 12 6Q8 1 3.5 5.5Q-2 11 12 21Q26 11 20.5 5.5Z',pin:'M12 22Q-3 7 9 3Q20 0 20 10Q20 14 12 22ZM15 10a3 3 0 1 0-6 0a3 3 0 1 0 6 0',clock:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6v6l4 2',compass:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M16 8l-3 6-5 2 3-6z',bolt:'M14 2L4 14h7l-1 8 10-13h-7z',food:'M3 3v6q3 5 6 0V3M6 3v18M19 21V3q-6 3-5 11h5',moon:'M21 14A10 10 0 0 1 10 3a10 10 0 1 0 11 11Z'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
all('i').forEach(i=>i.outerHTML=icon(i.textContent))
const photo=n=>typeof photos==='undefined'?n+'.jpg':photos[n]
const url=u=>/^https?:\/\//i.test(u||'')?esc(u):''
const link=(u,text,cls='btn')=>url(u)?`<a class="${cls}" href="${url(u)}" target="_blank" rel="noopener">${text}</a>`:''
const telephone=p=>p.replace(/(...)(...)(....)/,'($1) $2-$3')
const call=(r,text,cls='btn')=>r.phone?`<a class="${cls}" href="tel:+1${esc(r.phone)}">${linkEdition&&!text.includes('(')?text+' '+telephone(r.phone):text}</a>`:''
const maps=(r,apple)=>(apple?'https://maps.apple.com/?daddr=':'https://www.google.com/maps/dir/?api=1&destination=')+encodeURIComponent(r.address?r.name+', '+r.address+', Portland, OR':r.lat+','+r.lon)

// ---- Saved things ----
let prefs={v:2,likes:[],notes:{}},memoryOnly=false
try{
 const now=JSON.parse(localStorage.getItem('nowait.v2')||'null')
 prefs=now?.v===2?now:Core.migrate(JSON.parse(localStorage.getItem('portland')||'null'),data)
}catch{memoryOnly=true}
function save(){try{localStorage.setItem('nowait.v2',JSON.stringify(prefs));memoryOnly=false}catch{memoryOnly=true}}
save()

// ---- Facts ----
let facts={time:0,rows:{},waits:{}},link_error='',loading=false
if(liveMode)try{facts=JSON.parse(localStorage.getItem('nowait.facts'))||facts}catch{}
let checked=[]
const mapped=directory.places.map(p=>({...p,mapped:true,okAt:0,hours:p.hours||''}))
const applyAll=()=>{checked=data.map(r=>Core.applyFacts(r,facts.rows?.[r.id]))}
applyAll()
const byId=id=>checked.find(r=>r.id===id)||mapped.find(r=>r.id===id)

// ---- State ----
const S={flags:new Set(),typed:false,origin:null,geo:'',view:'explore',shown:12,mapOpen:false,loose:false}
let results=[]
function context(ask){
 const now=Date.now(),here=Core.portland(now),isNow=$('when').value===''
 const date=isNow?here.date:$('day').value,hour=isNow?here.hour:+$('when').value
 return {now,isNow,date,hour,area:$('area').value,type:$('type').value,origin:S.origin,radius:S.origin?+$('radius').value:0,sort:$('sort').value,
  maxWait:$('wait').value===''?null:+$('wait').value,
  status:r=>r.mapped?(r.hours?Core.status(r,date,hour,now):{state:'unknown',open:false,end:999,label:''}):Core.status(r,date,hour,now),
  wait:id=>Core.waitFor(id,now,prefs.notes,facts.waits,isNow)}
}
const names=new Set([...data,...mapped].map(r=>Core.norm(r.name)))
const ask=()=>Core.understand($('q').value,[...S.flags],+$('budget').value||0,x=>names.has(x))
// "Dinner tonight" moves the day and time menus. Deleting the words puts them back to now.
function syncTime(a){
 const w=Core.when(a.when,Core.portland(Date.now()))
 if(!w){if(S.typed){S.typed=false;$('day').selectedIndex=0;$('when').value='';times();$('when').value=''}return}
 S.typed=true;$('day').value=w.date;$('when').value='';times()
 if(w.isNow){$('when').value='';return}
 if(![...$('when').options].some(o=>+o.value===w.hour&&o.value!==''))$('when').add(new Option(Core.clock(w.hour),w.hour))
 $('when').value=String(w.hour)
}

// ---- Cards ----
function badge(x,ctx){
 const warn=x.st.caution&&x.st.state!=='check'
 return `<span class="badge ${x.st.state==='check'?'check':x.st.open?warn?'warn':'':'closed'}">${esc(x.st.label)}${ctx.isNow?'':' · '+esc(Core.pretty(ctx.date))}</span>`
}
function reason(r,a){
 const keys=[...a.need,...a.like].filter(k=>r.vibes?.[k])
 if(!keys.length)return esc(r.why)
 return keys.slice(0,2).map(k=>`<b>${esc(Core.VIBES[k])}:</b> ${esc(r.vibes[k][0])}${r.vibes[k][1]==='read'?' (our read)':''}`).join('<br>')
}
function waitLine(x,ctx){
 if(!ctx.isNow)return ''
 if(x.wait)return `<div class="wait known"><b>${esc(x.wait.text)}</b></div>`
 return `<div class="wait"><b>Wait unknown</b>${x.r.phone?' · call to ask':' · no phone on file'}</div>`
}
function best(x,ctx){
 const r=x.r,main='btn main'
 if(ctx.isNow&&x.st.state!=='closed'&&r.phone)return call(r,'Call '+(x.st.state==='check'?'to confirm':'for the wait'),main)
 return link(r.reserve,'Reserve',main)||call(r,'Call',main)||link(r.pickup,'Order pickup',main)||link(r.source||r.site,'Website',main)
}
function heart(r){const on=prefs.likes.includes(r.id);return `<button class="heart" data-act="like" aria-pressed="${on}" aria-label="Save ${esc(r.name)}${r.address?', '+esc(r.address):''}">${icon('heart')}</button>`}
const far=x=>S.origin?` · about ${x.distance<.1?'0.1':x.distance.toFixed(1)} mi`:''
function card(x,a,ctx){
 const r=x.r,m=x.menu,primary=best(x,ctx),price=Core.priceLine(m)
 const second=(primary.includes('>Reserve<')?'':link(r.reserve,'Reserve'))||(primary.includes('>Order pickup<')?'':link(r.pickup,'Pickup'))
 return `<div class="photo">${badge(x,ctx)}<img loading="lazy" src="${photo(r.image)}" alt="" width="640" height="305"><span class="cap">Cuisine photo</span></div>${heart(r)}<div class="body"><h3><button data-act="show">${esc(r.name)}</button></h3><div class="meta">${esc(r.cuisine)} · ${esc(r.address)}${far(x)}</div><p class="fit">${reason(r,a)}</p><div class="rows">${price?`<div class="price">${esc(price)}</div>`:`<div class="none">${m.items.length?'Prices not posted on the menu':'No prices on file'}</div>`}${waitLine(x,ctx)}</div>${x.st.caution?`<div class="caution">${esc(x.st.caution)}</div>`:''}<div class="src">${esc(Core.evidence(r,ctx.now))}</div><div class="act">${primary}${link(maps(r),'Directions')}${second}</div></div>`
}
const ATTRS={o:'Outdoor seating',v:'Vegan options',g:'Gluten-free options',p:'Pickup',w:'Wheelchair access',i:'Wi-Fi',c:'Food cart',r:'Takes reservations',e:'Vegetarian options',h:'Halal',k:'Kosher'}
const tags=r=>[...(r.attrs||'')].filter(c=>ATTRS[c]&&!(c==='e'&&r.attrs.includes('v'))).map(c=>`<span>${ATTRS[c]}</span>`).join('')
function dayHours(r,date){return Core.periods(r,date).map(([a,b])=>b-a>=24?'24 hours':Core.clock(a)+'–'+Core.clock(b)).join(', ')||'closed'}
const stale=r=>+r.seen.slice(0,4)<=new Date().getFullYear()-4
function mapCard(x,a,ctx){
 const r=x.r
 return `<div class="body"><div class="top"><h3><button data-act="show">${esc(r.name)}</button></h3>${heart(r)}</div><div class="meta">${esc([r.cuisine.join(', '),r.address||(r.hood||r.area+' Portland')].filter(Boolean).join(' · '))}${far(x)}</div>${tags(r)||r.chain?`<div class="tags">${r.chain?'<span>Chain or 3+ locations</span>':''}${tags(r)}</div>`:''}<div class="rows"><div class="when">${r.hours?`Map says ${esc(dayHours(r,ctx.date))} ${ctx.isNow?'today':Core.DAYS[Core.weekday(ctx.date)]}, unconfirmed`:'Hours not listed'}</div></div>${stale(r)?`<div class="caution">Map entry last edited ${esc(r.seen.slice(0,4))}. It may have closed</div>`:''}<div class="act">${call(r,'Call to confirm','btn main')||link(r.site,'Website','btn main')}${link(maps(r),'Directions')}${r.phone?link(r.site,'Website'):''}</div></div>`
}
// Replace only what changed, so a timer never moves someone's focus or scroll position.
function paint(grid,rows,html,cls){
 const have=new Map([...grid.children].filter(e=>e.dataset.id).map(e=>[e.dataset.id,e])),focus=document.activeElement
 const held=grid.contains(focus)?{id:focus.closest('[data-id]')?.dataset.id,index:[...(focus.closest('[data-id]')?.querySelectorAll('a,button')||[])].indexOf(focus)}:null
 const next=rows.map(x=>{
  let e=have.get(x.r.id);const h=html(x)
  if(!e){e=document.createElement('article');e.className=cls;e.dataset.id=x.r.id}
  if(e._html!==h){e.innerHTML=h;e._html=h}
  return e
 })
 if(next.length!==grid.children.length||next.some((e,i)=>grid.children[i]!==e))grid.replaceChildren(...next)
 if(held?.id&&!grid.contains(document.activeElement))[...grid.children].find(e=>e.dataset.id===held.id)?.querySelectorAll('a,button')[held.index]?.focus({preventScroll:true})
}
function empty(html,action){
 const box=document.createElement('div');box.className='none-found';box.innerHTML=html
 $('grid').replaceChildren(box);box.querySelector('button')?.addEventListener('click',action)
}

// ---- Drawing ----
let said=''
function render(quiet){
 const a=ask();syncTime(a)
 const ctx=context(a),savedView=S.view==='saved',liked=new Set(prefs.likes)
 for(const [id,n] of Object.entries(prefs.notes))if(ctx.now-n.t>=Core.NOTE_LIFE){delete prefs.notes[id];save()}
 all('[data-flag]').forEach(b=>b.setAttribute('aria-pressed',a.need.has(b.dataset.flag)))
 for(const v of ['explore','saved'])$(v).setAttribute('aria-pressed',S.view===v)
 $('openLabel').textContent=ctx.isNow?'Open now':'Open then'
 $('wait').disabled=!ctx.isNow
 const extra=['budget','type','wait','radius'].filter(k=>$(k).value).length+all('#filters [data-flag]').filter(b=>a.need.has(b.dataset.flag)).length
 $('moreLabel').textContent='Filters'+(extra?' ('+extra+')':'')
 $('gpsLabel').textContent=S.origin?'Clear location':'Near me';$('gps').setAttribute('aria-pressed',!!S.origin)
 $('range').hidden=!S.origin;$('sort').querySelector('[value=closest]').disabled=!S.origin
 // One plain food word needs no explanation.
 const explain=a.read.length>1||a.read.length===1&&!a.terms.length
 $('read').hidden=!explain
 $('read').innerHTML=explain?'How we read that<ul>'+a.read.map(([w,m,warn])=>`<li${warn?' class="warn"':''}><b>“${esc(w)}”</b> ${esc(m)}</li>`).join('')+'</ul>':''

 const pool=savedView?checked.filter(r=>liked.has(r.id)):checked
 let rows=Core.search(pool,a,ctx)
 // The wider directory. With "open" on, its unconfirmed hours stay out unless someone asks for them.
 const wantsOpen=a.need.has('open'),wide=savedView?mapped.filter(r=>liked.has(r.id)):mapped
 const findWide=q=>Core.search(wide,q,{...ctx,sort:'none',status:wantsOpen?ctx.status:()=>({state:'unknown',open:false,end:999})})
 // Prices and vibes are unknown for map places. Someone can ask to see them anyway.
 const guess=k=>k==='cheap'||k==='menu'||Core.VIBES[k]&&!['patio','work'].includes(k)
 const blind={...a,limit:Infinity,need:new Set([...a.need].filter(k=>!guess(k)))}
 const wideRows=findWide(S.loose?blind:a)
 const unread=[[...a.need].some(k=>Core.VIBES[k]&&guess(k))?'vibes':'',a.need.has('cheap')||a.limit<Infinity||a.need.has('menu')?'prices':''].filter(Boolean).join(' or ')
 wideRows.sort((x,y)=>S.origin?x.distance-y.distance:$('sort').value==='name'?x.r.name.localeCompare(y.r.name):y.score-x.score||y.fit-x.fit||!!(y.r.phone||y.r.site)-!!(x.r.phone||x.r.site)||y.r.seen.slice(0,4).localeCompare(x.r.seen.slice(0,4))||!!y.r.hours-!!x.r.hours||x.repeat-y.repeat||y.r.seen.localeCompare(x.r.seen))
 results=savedView?[...rows,...wideRows]:rows.length?rows:wideRows
 $('group').disabled=!results.length
 $('title').textContent=savedView?'Saved places':'Checked spots'
 $('count').textContent=rows.length+(rows.length===1?' match':' matches')
 // With no checked match, the map places move up instead of hiding below an empty box.
 const mapFirst=!rows.length&&wideRows.length>0&&!savedView
 document.body.classList.toggle('mapfirst',mapFirst)
 $('all').hidden=!(a.need.size||a.read.length||extra||$('area').value||ctx.date!==Core.portland(ctx.now).date||!ctx.isNow)
 $('share').hidden=linkEdition||savedView
 const notes=[memoryOnly?'This browser isn’t letting the app save, so hearts and notes last until you close the tab.':'',S.geo,ctx.isNow?'':'Showing '+Core.pretty(ctx.date)+' at '+Core.clock(ctx.hour)+'. Wait reports only apply to now.']
 const h=Core.holiday(ctx.date);if(h)notes.push(h.name+' hours often differ. Call before you go.')
 $('notice').textContent=notes.filter(Boolean).join(' ');$('notice').hidden=!notes.some(Boolean)
 if(rows.length)paint($('grid'),rows,x=>card(x,a,ctx),'card')
 else if(savedView&&!prefs.likes.length)empty('<p>Nothing saved yet. Tap a heart to keep a place here.</p><button class="btn main">Browse places</button>',()=>{S.view='explore';render()})
 else{
  const r=savedView?null:Core.relax(checked,a,ctx),more=!savedView&&!wideRows.length&&unread&&(a.terms.length||a.hood)&&(!r||r.change.word||r.change.flag==='cheap'&&r.count<3)?findWide(blind).length:0,wide=mapFirst?' There '+(wideRows.length===1?'is 1 possible match':'are '+wideRows.length+' possible matches')+' on the map, below.':''
  if(more)empty(`<p>No checked spot fits everything you asked for.</p><button class="btn main">Show ${more.toLocaleString()} on the map, ${esc(unread)} unknown</button>`,()=>{S.loose=true;render()})
  else if(r&&!S.loose)empty(`<p>No checked spot fits everything you asked for.${wide}</p><button class="btn main">Include ${esc(r.label)} (${r.count})</button>`,()=>loosen(r.change))
  else empty(`<p>${savedView?'No checked place among your saved ones.':wide?'None of our checked spots fit.'+wide:'Nothing fits, even with one filter removed.'}</p>${savedView||wide?'':'<button class="btn main">Clear all filters</button>'}`,clearAll)
 }
 // Wider directory
 const hideOpen=wantsOpen&&!S.mapOpen&&!savedView&&!S.loose
 $('wider').hidden=savedView&&!wideRows.length
 const shown=hideOpen?[]:wideRows.slice(0,S.shown)
 $('widerCount').textContent=wideRows.length.toLocaleString()+(wideRows.length===1?' place':' places')
 $('widerNote').textContent=S.loose&&unread?'We haven’t checked '+unread+' for these, so they may not fit. Call first.'
  :!wideRows.length&&unread?'We haven’t checked '+unread+' for the '+mapped.length.toLocaleString()+' other places on the map, so none are shown as a match.'
  :hideOpen&&wideRows.length?'These say they’re open, but the hours were typed in by map volunteers and are often wrong.'
  :'Found through OpenStreetMap. We haven’t checked their hours, prices or vibe, so call first.'
 paint($('widerGrid'),shown,x=>mapCard(x,a,ctx),'card mapped')
 $('widerMore').hidden=!(wideRows.length>shown.length)
 $('widerMore').textContent=hideOpen?'Show '+wideRows.length.toLocaleString()+' with unconfirmed hours':'Show more'
 const text=rows.length+' checked and '+wideRows.length+' map places'
 if(!quiet&&text!==said)$('say').textContent=text
 said=text
 remember()
 freshness()
}
function loosen({flag,field,word}){
 if(word)$('q').value=$('q').value.replace(new RegExp('(?:\\b(?:in|around|near) )?(?:the )?'+word.replace(/[^a-z0-9 ]/gi,'.?'),'i'),' ').replace(/\s+/g,' ').trim()
 if(flag){S.flags.delete(flag);strip(flag)}
 if(field){$(field).value='';if(field==='budget')$('q').value=Core.withoutPrice($('q').value)}
 render();$('results').focus({preventScroll:true})
}
// ---- Links. The address keeps the search, never your location, hearts or notes ----
const FIELDS={area:'area',type:'food',budget:'max',sort:'sort'}
function address(){
 const p=new URLSearchParams(),q=$('q').value.trim();if(q)p.set('q',q)
 if(S.flags.size)p.set('f',[...S.flags].join(','))
 for(const [k,n] of Object.entries(FIELDS))if($(k).value&&!(k==='sort'&&['best','closest'].includes($(k).value)))p.set(n,$(k).value)
 if(!S.typed&&$('when').value!==''){p.set('day',$('day').value);p.set('at',$('when').value)}
 return p.toString()
}
function remember(){
 if(linkEdition||S.view==='saved')return
 const next=address();if(next!==location.hash.slice(1))try{history.replaceState(null,'',next?'#'+next:location.pathname+location.search)}catch{}
}
function open_link(state=location.hash.slice(1)){
 const p=new URLSearchParams(state)
 $('q').value=(p.get('q')||'').slice(0,200)
 S.flags=new Set((p.get('f')||'').split(',').filter(k=>Core.FLAGS.includes(k)))
 for(const [k,n] of Object.entries(FIELDS)){const v=p.get(n)||(k==='sort'?'best':'');$(k).value=[...$(k).options].some(o=>o.value===v)?v:k==='sort'?'best':''}
 const day=p.get('day'),at=p.get('at')
 if(day&&[...$('day').options].some(o=>o.value===day)){$('day').value=day;$('when').value='';times();if([...$('when').options].some(o=>o.value===at))$('when').value=at}
 S.view='explore';return p.get('place')
}
async function share(title,hash){
 const url=location.href.split('#')[0]+(hash?'#'+hash:'')
 if(location.protocol==='file:'){$('say').textContent='';return toast('This file is only on your device, so its links won’t open for others. Host the site folder to share.')}
 try{if(navigator.share)return await navigator.share({title,url})}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{toast(url)}
}
let fading
function toast(text){const box=modal.open?$('toastIn'):$('toast');clearTimeout(fading);if(!box)return;box.textContent=text;box.hidden=false;fading=setTimeout(()=>{box.hidden=true},6000)}
function strip(flag){const w=Core.WORDS.find(w=>w[0]===flag);$('q').value=$('q').value.replace(new RegExp(w[1].source,'gi'),' ').replace(/\s*,(\s*,)+/g,',').replace(/^[\s,]+|[\s,]+$/g,'').replace(/\s+/g,' ')}
function clearAll(){S.flags.clear();$('q').value='';for(const k of ['budget','type','wait','radius','area'])$(k).value='';S.shown=12;S.mapOpen=S.loose=S.typed=false;$('day').selectedIndex=0;$('when').value='';times();$('when').value='';render()}

// ---- Day and time ----
function days(){
 const today=Core.portland(Date.now()).date,keep=$('day').value
 if($('day').options[0]?.value===today)return
 $('day').replaceChildren(...Array.from({length:8},(_,i)=>new Option(i?Core.pretty(Core.addDays(today,i)):'Today',Core.addDays(today,i))))
 $('day').value=keep>today&&keep<=Core.addDays(today,7)?keep:today
 times()
}
function times(){
 const {date,hour}=Core.portland(Date.now()),today=$('day').value===date,keep=$('when').value
 const list=[];for(let h=0;h<24;h+=.5)if(!today||h>hour)list.push(new Option(Core.clock(h),h))
 if(today)list.unshift(new Option('Now',''))
 $('when').replaceChildren(...list)
 $('when').value=[...$('when').options].some(o=>o.value===keep)&&(keep||today)?keep:today?'':'18'
}

// ---- Place details ----
const modal=document.querySelector('dialog')
function show(id){
 const r=byId(id);if(!r)return
 const a=ask(),ctx=context(a),st=ctx.status(r),today=ctx.date,wait=ctx.wait(id)
 const week=Array.from({length:7},(_,i)=>Core.addDays(today,i)).map((d,i)=>`<li class="${i?'':'now'}"><span>${esc(Core.pretty(d))}${Core.holiday(d)?' · '+esc(Core.holiday(d).name):''}</span><span>${r.hours?esc(dayHours(r,d)):'Not listed'}${Core.holiday(d)&&!(r.closed||[]).includes(Core.holiday(d).key)?' ?':''}</span></li>`).join('')
 const noteBox=ctx.isNow?`<div class="note"><b>${wait?esc(wait.text):'Wait unknown'}</b><span>Called or walked by? Note what they told you. It stays on this device for 30 minutes.</span><div class="chips"><label class="pick"><span class="sr">Wait</span><select id="noteWait"><option value="">No note</option>${[0,5,10,15,20,30,45,60,90].map(n=>`<option value="${n}">${n?n+' min':'No wait'}</option>`).join('')}</select></label><label class="pick"><span class="sr">Party size</span><select id="noteParty">${[1,2,3,4,5,6,8,10].map(n=>`<option value="${n}">Party of ${n}</option>`).join('')}</select></label><button class="btn" id="noteSave">Save note</button></div></div>`:''
 let body
 if(r.mapped)body=`<div class="detail plain"><h2 id="dialogTitle">${esc(r.name)}</h2><p>${esc([r.cuisine.join(', '),r.address?r.address+', Portland':'',r.hood||r.area+' Portland'].filter(Boolean).join(' · '))}</p>${r.attrs?`<div class="tags">${tags(r)}</div>`:''}<p class="caution">From OpenStreetMap, last edited ${esc(r.seen)}. We haven’t checked it. Hours can be out of date.</p><div class="act">${call(r,'Call '+telephone(r.phone||''),'btn main')}${link(r.site,'Website')}${link(r.menu,'Menu')}${link(maps(r,true),'Apple Maps')}${link(maps(r),'Google Maps')}${linkEdition?'':'<button class="btn" id="shareOne">Share</button>'}</div><p class="toast" id="toastIn" role="status" hidden></p>${noteBox}<h3>Hours on the map (unconfirmed)</h3><ul class="list">${week}</ul>${link('https://www.openstreetmap.org/'+({n:'node',w:'way',r:'relation'})[r.id[0]]+'/'+r.id.slice(1),'See or fix this map entry','')}</div>`
 else{
  const vibes=Object.entries(r.vibes).map(([k,[text,kind]])=>`<p class="quote"><b>${esc(Core.VIBES[k])}</b> ${esc(text)}<br><span class="src">${kind==='site'?'From the restaurant’s site':'Our read, not the restaurant’s words'}</span></p>`).join('')
  const menus=r.menus.map(m=>`<h3>${esc(m.meal||'Menu')} <span class="src">${m.items.some(i=>i.price)?'read '+esc(Core.ago(ctx.now-m.okAt)):'prices not posted'}</span></h3>${m.doubt?`<p class="caution">${esc(m.doubt)}</p>`:''}<ul class="list">${m.items.map(i=>`<li><span>${esc(i.name)}</span>${i.price?'<b>'+Core.money(i.price)+'</b>':''}</li>`).join('')}</ul>`).join('')
  body=`<div class="detail"><div class="photo">${badge({st},ctx)}<img src="${photo(r.image)}" alt=""><span class="cap">Cuisine photo</span></div><h2 id="dialogTitle">${esc(r.name)}</h2><p>${esc(r.address)}, Portland, OR${r.hood?' · '+esc(r.hood):''}</p><p>${esc(r.why)}</p>${st.caution?`<p class="caution">${esc(st.caution)}</p>`:''}${r.was?`<p class="caution">Hours changed on the restaurant’s site ${esc(Core.ago(ctx.now-r.changed))}.</p>`:''}<div class="act">${call(r,'Call '+telephone(r.phone),'btn main')}${link(r.reserve,'Reserve')}${link(r.pickup,'Pickup')}${link(r.menus[0]?.url||r.menuURL,'Menu')}${link(maps(r,true),'Apple Maps')}${link(maps(r),'Google Maps')}${linkEdition?'':'<button class="btn" id="shareOne">Share</button>'}</div><p class="toast" id="toastIn" role="status" hidden></p>${noteBox}${r.lighter?`<p>${esc(r.lighter)}</p>`:''}${r.tip?`<p>${esc(r.tip)}</p>`:''}${vibes?'<h3>Vibe</h3>'+vibes:''}${menus}${r.menus.length?'<p class="src">A selection of mains, before tax and tip. Menus change by day and season.</p>':''}<h3>Hours</h3><ul class="list">${week}</ul>${r.notice?`<p class="quote"><b>On their site now</b> “${esc(r.notice)}”</p>`:''}<p class="src">${esc(Core.evidence(r,ctx.now))}. “?” marks a holiday the restaurant hasn’t confirmed. Kitchens may close earlier.</p><p>${link(r.source,'Check the restaurant’s site','')}</p><p class="src">${r.count===1?'One location listed on its site.':r.count?r.count+' locations listed on its site.':'Part of a larger group or franchise.'} Ownership isn’t verified.</p></div>`
 }
 $('detail').innerHTML=body
 if(!linkEdition)$('shareOne').onclick=()=>share(r.name,'place='+encodeURIComponent(r.id))
 if($('noteSave')){
  const n=prefs.notes[id];$('noteWait').value=n&&wait?.by==='you'?n.n:'';$('noteParty').value=n?.p||2
  $('noteSave').onclick=()=>{const v=$('noteWait').value;if(v==='')delete prefs.notes[id];else prefs.notes[id]={n:+v,p:+$('noteParty').value,t:Date.now()};save();modal.close();render();$('say').textContent=v===''?'Wait note cleared':'Wait note saved for 30 minutes'}
 }
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}

// ---- Group vote ----
function group(){
 const list=results.slice(0,5).map(x=>({r:x.r,label:x.st.label||'Hours unconfirmed',price:Core.priceLine(x.menu)}));if(!list.length)return
 const scores=list.map(()=>0);let person=1,total=2,index=0,start
 const page=html=>{$('detail').innerHTML='<div class="party">'+html+'</div>';modal.scrollTop=0}
 const ready=()=>{page(`<small>PASS THE PHONE</small><h2 id="dialogTitle">Voter ${person} of ${total}</h2><p>Vote on each spot. Swipe right for yes, left to pass.</p><button class="btn main" id="begin">Start voting</button>`);$('begin').onclick=ballot;$('begin').focus()}
 function vote(yes){
  if(yes)scores[index]++
  if(++index<list.length)return ballot()
  index=0;if(++person<=total)return ready()
  const ranked=list.map((x,i)=>({...x,n:scores[i]})).sort((a,b)=>b.n-a.n),t=Core.tally(scores,total)
  page(`<small>GROUP RESULTS</small><h2 id="dialogTitle">${t.title}</h2>${ranked.map(x=>`<button class="winner" data-pick="${esc(x.r.id)}"><span><b>${esc(x.r.name)}</b>${esc(x.r.address||'')}</span><b>${x.n}/${total}</b></button>`).join('')}<p>${t.kind==='none'?'Try a different list, or loosen your filters.':'Tap a place for hours and directions.'}</p>`)
  all('[data-pick]').forEach(b=>b.onclick=()=>show(b.dataset.pick))
 }
 function ballot(){
  const x=list[index],r=x.r
  page(`<small>VOTER ${person} · PLACE ${index+1} OF ${list.length}</small><h2 id="dialogTitle">${esc(r.name)}</h2>${r.mapped?'':`<img id="swipe" src="${photo(r.image)}" alt="" draggable="false">`}<p>${esc(r.address||'')} · ${esc(x.label)}</p><p>${esc(r.why||[].concat(r.cuisine).join(', '))}</p>${x.price?`<p><b>${esc(x.price)}</b></p>`:''}<div class="duo"><button class="btn" id="pass">Pass</button><button class="btn main" id="yes">Yes, please</button></div>`)
  $('pass').onclick=()=>vote(false);$('yes').onclick=()=>vote(true);$('yes').focus({preventScroll:true})
  const pic=$('swipe');if(pic){pic.ontouchstart=e=>start=e.touches[0].clientX;pic.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>65)vote(dx>0)}}
 }
 page(`<small>GROUP PICK</small><h2 id="dialogTitle">Where should we eat?</h2><p>Vote on ${list.length===1?'this place':'the first '+list.length+' places'} by passing this phone around. To choose your own list, save places first and start from Saved.</p><label class="pick"><span class="sr">People</span><select id="people">${[2,3,4,5,6,7,8].map(n=>`<option value="${n}">${n} people</option>`).join('')}</select></label><button class="btn main" id="start">Get started</button>`)
 $('start').onclick=()=>{total=+$('people').value;ready()}
 modal.showModal()
}

// ---- Location stays on this device ----
function locate(){
 if(S.origin){S.origin=null;S.geo='';$('radius').value='';$('sort').value='best';return render()}
 const fail=why=>{S.geo=why;render()}
 if(!navigator.geolocation||!window.isSecureContext)return fail('Location isn’t available here. Choose an area at the top instead.')
 S.geo='Finding your location…';render()
 navigator.geolocation.getCurrentPosition(({coords:{latitude,longitude}})=>{
  S.origin={latitude,longitude};$('sort').value='closest'
  const away=Math.min(...checked.map(r=>Core.miles(S.origin,r)))
  S.geo=away>25?'You seem to be about '+Math.round(away)+' miles from Portland.':'Distances are straight lines, so the trip will be longer.'
  render()
 },e=>fail(e.code===1?'Location is turned off for this page. Choose an area at the top instead.':'Couldn’t find your location. Choose an area at the top instead.'),{timeout:9000,maximumAge:300000})
}

// ---- Live updates ----
const timeOf=ms=>new Date(ms).toLocaleTimeString('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit'})
function freshness(){
 $('refresh').hidden=!liveMode;$('refresh').disabled=loading
 if(!liveMode){
  const age=Date.now()-Date.parse(data[0].checked)
  $('coverage').textContent='Hours and prices saved '+Core.portlandDate(Date.parse(data[0].checked))
  if(linkEdition)return $('stamp').textContent='This page can’t check sites by itself. Call before a special trip.'
  $('stamp').textContent=age>14*86400000?'That’s '+Core.ago(age)+'. Call to confirm, or run Live.py for current hours.':'Run Live.py to check restaurants’ sites now.'
  return
 }
 const rows=Object.values(facts.rows||{}),ok=rows.filter(r=>r.hours?.state==='ok').length,menus=new Map(rows.flatMap(r=>Object.entries(r.menus||{}))),good=[...menus.values()].filter(m=>m.state==='ok').length,flagged=rows.filter(r=>r.hours?.doubt).length
 $('coverage').textContent=facts.time?`${ok} of ${data.length} schedules and ${good} of ${menus.size} menus read ${Core.ago(Date.now()-facts.time)}`:'Using saved hours'
 $('stamp').innerHTML=(link_error?`<span class="warn">${esc(link_error)}</span>`:loading?'Checking restaurants’ sites…':facts.next>Date.now()?'Sites are checked every 15 minutes. Next check '+timeOf(facts.next)+'.':'')+(flagged?` <span class="warn">${flagged} need confirming.</span>`:'')
}
let polling=0
async function update(manual){
 if(loading)return
 loading=true;freshness()
 try{
  for(let i=0;i<40;i++){
   const res=await fetch('/api/facts',{headers:{'X-NoWait':'1'},cache:'no-store',signal:AbortSignal.timeout(15000)})
   if(!res.ok)throw Error(res.status)
   const next=await res.json();if(!next||typeof next.rows!=='object')throw Error('shape')
   const fresh=next.time!==facts.time||JSON.stringify(next.waits)!==JSON.stringify(facts.waits)
   facts=next;link_error=''
   if(fresh){applyAll();try{localStorage.setItem('nowait.facts',JSON.stringify(facts))}catch{}render(true)}
   if(!next.refreshing)break
   await new Promise(r=>setTimeout(r,2500))
  }
  if(manual)$('say').textContent='Showing the latest check, '+Core.ago(Date.now()-facts.time)
 }catch{link_error='Can’t reach the live reader. Showing the last hours we read. Make sure Live.py is still running, then check again.'}
 finally{loading=false;render(true)}
}

// ---- Wiring ----
for(const t of [...new Set([...data.map(r=>r.cuisine),...mapped.flatMap(r=>r.cuisine)])].filter(t=>t&&(data.some(r=>r.cuisine===t)||mapped.filter(r=>r.cuisine.includes(t)).length>4)).sort())$('type').add(new Option(t,t))
days();times()
let typing;const reset=()=>{S.shown=12;S.mapOpen=S.loose=false;render()}
$('q').oninput=()=>{clearTimeout(typing);typing=setTimeout(reset,140)}
document.querySelector('form').onsubmit=e=>{e.preventDefault();clearTimeout(typing);reset();$('results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
const own=()=>{$('q').value=Core.withoutTime($('q').value);S.typed=false}
$('day').onchange=()=>{own();times();if($('when').value!=='')S.flags.add('open');reset()}
$('when').onchange=()=>{own();if($('when').value!=='')S.flags.add('open');reset()}
for(const k of ['area','type','budget','wait','radius','sort'])$(k).onchange=reset
all('[data-flag]').forEach(b=>b.onclick=()=>{const k=b.dataset.flag;if(ask().need.has(k)){S.flags.delete(k);strip(k)}else S.flags.add(k);reset()})
$('all').onclick=clearAll;$('gps').onclick=locate;$('group').onclick=group;$('refresh').onclick=()=>update(true)
$('more').onclick=()=>{$('filters').hidden=!$('filters').hidden;$('more').setAttribute('aria-expanded',!$('filters').hidden)}
$('explore').onclick=()=>{S.view='explore';render()}
$('saved').onclick=()=>{S.view='saved';clearAll()}
$('widerMore').onclick=()=>{if(ask().need.has('open')&&!S.mapOpen)S.mapOpen=true;else S.shown+=24;render()}
for(const g of ['grid','widerGrid'])$(g).onclick=e=>{
 const id=e.target.closest('[data-id]')?.dataset.id,act=e.target.closest('[data-act]')?.dataset.act
 if(!id)return
 if(act==='like'){prefs.likes=prefs.likes.includes(id)?prefs.likes.filter(x=>x!==id):[...prefs.likes,id];save();render()}
 else if(!e.target.closest('a')&&!getSelection().toString())show(id)
}
$('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
// A new version of the linked page reloads it, so the search is handed over.
const hot=linkEdition?window.claude?.hot:null
if(linkEdition)$('gps').hidden=true
hot?.snapshot?.(()=>({search:address()}))
const linked=open_link(linkEdition?hot?.data?.search||'':undefined);render(true)
if(linked)show(linked)
window.onhashchange=()=>{if(linkEdition)return;const id=open_link();render();if(id)show(id)}
$('share').onclick=()=>share('NoWait Eats Portland',address())
setInterval(()=>{days();if($('day').selectedIndex===0&&document.activeElement!==$('when'))times();render(true);if(liveMode&&!document.hidden&&(Date.now()>=(facts.next||0)||++polling%2===0))update()},30000)
if(liveMode){update();document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()})}
