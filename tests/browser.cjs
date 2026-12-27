// Shared helpers. Uses installed Chromium. Set CHROME=/path to choose another copy, or BROWSER=webkit for Safari's engine. Run from any folder.
const path=require('path'),fs=require('fs'),http=require('http'),assert=require('assert/strict')
let pw;try{pw=require('playwright')}catch{console.error('Install Playwright for Node to run browser checks: npm i -D playwright');process.exit(2)}
const root=path.join(__dirname,'..')
exports.assert=assert;exports.root=root
exports.launch=()=>pw[process.env.BROWSER||'chromium'].launch(process.env.CHROME?{executablePath:process.env.CHROME}:{})
exports.serve=(dir,only)=>new Promise(done=>{const s=http.createServer((q,r)=>{
 const f=only||path.join(dir,path.normalize(decodeURIComponent(new URL(q.url,'http://x').pathname)).replace(/\/$/,'/index.html'))
 if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
 r.setHeader('content-type',{js:'text/javascript',html:'text/html',css:'text/css',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml'}[f.split('.').pop()]||'text/plain');r.end(fs.readFileSync(f))
}).listen(0,'127.0.0.1',()=>{s.unref();done('http://127.0.0.1:'+s.address().port+'/')})})
exports.run=async tests=>{
 const b=await exports.launch();let bad=0
 await Promise.all(Object.entries(tests).map(async([name,fn])=>{
  const c=[];const open=async(o={})=>{const x=await b.newContext(o);c.push(x);const p=await x.newPage();p.setDefaultTimeout(8000);p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));return p}
  try{await fn(open);console.log('ok   '+name)}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.stack).split('\n').slice(0,14).join('\n     '))}
  for(const x of c)await x.close()
 }));await b.close();process.exitCode=bad?1:0
}
