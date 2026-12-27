const {chromium}=require('playwright'),assert=require('assert')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await browser.newPage({geolocation:{latitude:45.52,longitude:-122.675},permissions:['geolocation']})
 p.setDefaultTimeout(3000)
 const errors=[];p.on('pageerror',e=>errors.push(e))
 const srv=require('http').createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(require('fs').readFileSync('NoWait-Eats.html'))}).listen(0,'127.0.0.1');srv.unref();await new Promise(r=>srv.on('listening',r));await p.goto('http://127.0.0.1:'+srv.address().port)
 for(let width of [1360,768,390,320]){
 await p.setViewportSize({width,height:900});await p.screenshot({path:'scratch/'+width+'.png'})
 console.log(width,await p.locator('body').evaluate(e=>e.scrollWidth))
 }
 await p.click('#gps');await p.waitForSelector('#gps:has-text("Clear location")')
 await p.click('#group');await p.click('#start')
 for(let i=0;i<2;i++){await p.click('#begin');for(let j=0;j<5;j++)await p.click(j===0?'#yes':'#pass')}
 assert(await p.getByText('Everyone agrees!').isVisible())
 await p.click('#pick0');await p.click('#close')
 await p.click('#more');await p.selectOption('#radius','1')
 await p.click('#gps');await p.click('#all')
 await p.fill('input','cute, semi-cheap, good menu');assert.equal(await p.locator('article').count(),1)
 await p.click('.heart');await p.click('#saved');assert.equal(await p.locator('article').count(),1)
 assert.deepEqual(errors,[]);console.log('UI passed')
 }finally{await browser.close()}
})()
