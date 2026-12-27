// Approximate Portland block centers, keyed to the catalog street addresses.
const blocks={
'949 SW Oak St':[45.5218,-122.6805],'923 SE 7th Ave':[45.5161,-122.6587],
'2038 NE Alberta St':[45.559,-122.644], '3810 SE Division St':[45.505,-122.623],
'3704 SW Bond Ave':[45.496,-122.671],'1131 NW Couch St':[45.524,-122.683],
'2337 E Burnside St':[45.523,-122.641],'1205 SW Washington St':[45.521,-122.684],
'1506 NW 23rd Ave':[45.533,-122.699],'1375 SE Hawthorne Blvd':[45.512,-122.652],
'22 SW 3rd Avenue':[45.523,-122.673],'1501 NE Davis St':[45.525,-122.65],
'2039 NE Alberta St':[45.559,-122.644],'523 SE Grand Ave':[45.519,-122.661],
'425 NE Hassalo St':[45.531,-122.661],'11950 N Center Ave':[45.61,-122.683],
'10428 SE Stark St':[45.519,-122.555],'1212 SE Hawthorne Blvd':[45.512,-122.653],
'2811 NE Glisan St':[45.526,-122.637],'548 SE Ash St':[45.521,-122.66],
'2448 E Burnside St':[45.523,-122.64],'1412 SE 12th Ave':[45.513,-122.654],
'121 SW 3rd Ave':[45.522,-122.674],'411 SW 3rd Ave':[45.52,-122.675],
'1717 NW 23rd Ave':[45.535,-122.699],'2204 NE Alberta St':[45.559,-122.643],
'1100 SE Division St #100':[45.505,-122.655],'125 NE Schuyler St':[45.536,-122.664],
'7151 NE Prescott St':[45.555,-122.589],'4110 SE Woodstock Blvd':[45.479,-122.62],
'3320 SE Belmont St':[45.516,-122.63],'4405 SW Vermont St':[45.476,-122.722],
'1914 NE 42nd Ave':[45.537,-122.62],'909 NW 21st Ave':[45.529,-122.695],
'3715 SE Division St':[45.505,-122.625],'505 NW 23rd Ave':[45.526,-122.699]
}
let origin=null,results=[],geoMessage=''
function miles(address){
 if(!origin)return 0
 const [a,b]=blocks[address]
 return Math.hypot((a-origin.latitude)*69,(b-origin.longitude)*48.4)
}
function locate(){
 if(origin){
  origin=null;geoMessage='';$('radius').value='';$('sort').selectedIndex=0;render();return
 }
 const fail=()=>{geoMessage='Location unavailable. Choose an area in the header.';render()}
 if(!navigator.geolocation)return fail()
 geoMessage='Finding your location…';render()
 navigator.geolocation.getCurrentPosition(({coords})=>{
  origin=coords;geoMessage='Approximate straight-line distances to Portland blocks.'
  $('sort').selectedIndex=4;render()
 },fail,{timeout:9000,maximumAge:300000})
}
function group(){
 const list=results.slice(0,5)
 if(!list.length)return
 const panel=$('detail')
 const scores=list.map(()=>0)
 let person=1,total=2,index=0,touch
 function page(body){
  panel.innerHTML='<div class="party">'+body+'</div>'
  modal.scrollTop=0
 }
 function ready(){
  page('<small>PASS THE PHONE</small><h2>Voter '+person+' of '+total+'</h2><p>Vote privately on each spot. Swipe right for yes or left to pass.</p><button class="orange" id="begin">Start voting</button>')
  $('begin').onclick=ballot
 }
 function vote(yes){
  if(yes)scores[index]++
  if(++index<list.length)return ballot()
  index=0
  if(++person<=total)return ready()
  const ranked=list.map((r,i)=>({r,n:scores[i]})).sort((a,b)=>b.n-a.n)
  const top=ranked[0].n
  page('<small>GROUP RESULTS</small><h2>'+(top===0?'No votes in favor':ranked[1]?.n===top?'It’s a tie':top===total?'Everyone agrees!':'Top choice')+'</h2>'+ranked.map(({r,n},i)=>'<button class="winner" id="pick'+i+'"><span>'+r.name+'<small>'+r.address+'</small></span><b>'+n+'/'+total+'</b></button>').join('')+'<p>Tap any place for hours and directions.</p>')
  ranked.forEach(({r},i)=>$('pick'+i).onclick=()=>{modal.close();show(r)})
 }
 function ballot(){
  const r=list[index]
  page(`<small>VOTER ${person} · PLACE ${index+1} OF ${list.length}</small><h2>${r.name}</h2><img id="swipe" src="${r.image}.jpg" alt=""><p>${r.address} · ${r.label}</p>${r.why}<p class="prices">${r.price}</p><div class="row"><button class="orange" id="pass">Pass</button><button class="orange" id="yes">Yes, please</button></div>`)
  $('pass').onclick=()=>vote(false);$('yes').onclick=()=>vote(true)
  $('swipe').ontouchstart=e=>touch=e.touches[0].clientX
  $('swipe').ontouchend=e=>{const dx=e.changedTouches[0].clientX-touch;if(Math.abs(dx)>65)vote(dx>0)}
 }
 page('<small>GROUP PICK</small><h2>Where should we eat?</h2><p>Vote on the first '+list.length+' results on this device. For a custom list, save your favorites and start from Saved.</p><label><select id="people" aria-label="People">'+[2,3,4,5,6,7,8].map(n=>'<option value="'+n+'">'+n+' people</option>').join('')+'</select></label><button class="orange" id="start">Get started →</button>')
 $('start').onclick=()=>{total=+$('people').value;ready()}
 modal.showModal()
}
