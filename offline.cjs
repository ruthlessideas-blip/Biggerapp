const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs')
const files=new Set(['index.html','sw.js','data.js','manifest.webmanifest','icon-192.png','icon-512.png','register.js','burger.svg',...Array.from({length:17},(_,i)=>i+'.jpg')])
const server=require('http').createServer((req,res)=>{
 const name=req.url.slice(1)||'index.html'
 if(!files.has(name)){res.writeHead(404);res.end();return}
 res.setHeader('content-type',{'js':'text/javascript','html':'text/html','webmanifest':'application/manifest+json','png':'image/png','jpg':'image/jpeg','svg':'image/svg+xml'}[name.split('.').pop()])
 res.end(fs.readFileSync(name))
}).listen(0,'127.0.0.1')
server.unref()
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await browser.newPage({permissions:[],viewport:{width:390,height:820}})
 await p.goto('http://127.0.0.1:'+server.address().port)
 await p.click('#gps');await p.getByText(/Location unavailable/).waitFor({timeout:5000})
 await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,{},{timeout:5000})
 await p.reload()
 await p.context().setOffline(true)
 await p.reload()
 assert.equal(await p.locator('article').count(),8)
 await p.click('#all');assert.equal(await p.locator('article').count(),36)
 await p.fill('input','ramen under $19')
 await p.locator('article img').first().scrollIntoViewIfNeeded()
 await p.waitForFunction(()=>document.querySelector('article img').naturalWidth>0,{},{timeout:3000})
 console.log('Denied GPS, offline reload, search and photo passed')
 }finally{await browser.close()}
})()
