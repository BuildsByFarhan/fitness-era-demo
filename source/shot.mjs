import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'
const mt={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2'}
const srv=createServer((q,r)=>{try{const p=(process.env.ROOT||'dist')+(q.url==='/'?'/index.html':q.url.split('?')[0]);r.writeHead(200,{'content-type':mt[extname(p)]||''});r.end(readFileSync(p))}catch{r.writeHead(404);r.end()}}).listen(+process.env.PORT)
const [,,w,h,out,...pts]=process.argv
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium/chrome-linux/chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}).catch(()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}))
const p=await b.newPage({viewport:{width:+w,height:+h},hasTouch:+w<800,reducedMotion:process.env.RM?'reduce':'no-preference'})
await p.addInitScript(()=>{window.__hq=true});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/error|warn/.test(m.type())&&console.log(m.type(),m.text().slice(0,300)))
if(process.env.NOGL)await p.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g.call(this,t,...a)}});await p.goto(`http://localhost:${process.env.PORT}/`);await p.waitForTimeout(3500)
console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
for(const pt of pts){
 if(pt.startsWith('#')||pt.startsWith('.')){await p.evaluate(s=>{const e=document.querySelector(s);scrollTo({top:e.getBoundingClientRect().top+scrollY-50,behavior:'instant'})},pt)}
 else if(pt.startsWith('=')){await p.fill('#name',pt.slice(1))}
 else await p.evaluate(s=>{const e=document.querySelector('.story');scrollTo({top:s/7*(e.offsetHeight-2*innerHeight),behavior:'instant'})},+pt)
 await p.waitForTimeout(2200);await p.screenshot({path:`/tmp/s/${out}-${pt.replace(/[#.=]/g,'_')}.png`})}
console.log(JSON.stringify(await p.evaluate(()=>window.__fe.room?.info)))
await b.close();srv.close()
