const fs=require('fs'),assert=require('assert')
const code=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
const el=()=>({value:'',classList:{toggle(){}},setAttribute(){},options:[{}],add(){},append(){},querySelector:el,selectedIndex:0})
const els={},document={querySelector:el,querySelectorAll:()=>[],getElementById:k=>els[k]??=el(),createElement:el},localStorage={},Option=function(){},setInterval=()=>{}
eval(fs.readFileSync('data.js','utf8')+code+`
assert.equal($('count').textContent,'(8)');q.value='cute, semi-cheap, good menu, non-chain';render();assert.equal($('count').textContent,'(1)');$('all').onclick();assert.equal($('count').textContent,'(36)')
q.value='cozy under $19';render();assert.equal($('count').textContent,'(3)')
q.value='ramen under $19';render();assert.equal($('count').textContent,'(1)')
$('all').onclick()
for(let r of data){
assert([1,7].includes(r.hours.split(' ').length))
assert(!r.phone||r.phone.length===10)
for(let d=0;d<7;d++)for(let h=0;h<24;h+=.5)assert(status(r,d,h).label)
}
let test=(name,d,h)=>status(data.find(r=>r.name===name),d,h).open
assert(test('Voodoo Doughnut',0,2.5))
assert(!test('Voodoo Doughnut',0,3))
assert(!test('Screen Door',5,15))
assert(test('Screen Door',5,16.5))
assert(!test('Pambiche',1,12))
$('late').onclick();assert.equal($('count').textContent,'(3)')
$('all').onclick();$('day').value='0';$('when').value='0';$('when').onchange();assert.equal($('count').textContent,'(5)')
$('day').value='';$('day').onchange();$('all').onclick()
prefs.notes[data[0].address]={t:Date.now(),n:0};$('wait').value='0';render();assert.equal($('count').textContent,'(1)')
prefs.notes[data[0].address].t-=1800001;render();assert.equal($('count').textContent,'(0)')
console.log('passed',data.length*336,data.filter(r=>r.reserve).length,data.filter(r=>r.pickup).length,data.filter(r=>r.phone).length)
`)
