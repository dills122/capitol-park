import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'chrome',headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 await page.goto(pathToFileURL(resolve('Stott.html')).href+'?still')
 await page.waitForFunction(()=>window.ready||window.failed)
 assert.equal(await page.evaluate(()=>window.failed),undefined)
 for(const n of [0,.5,1,'park']){
   const r=await page.evaluate(n=>{
     const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
     const get=(x,y,w,h)=>{
       const data=new Uint8Array(w*h*4)
       gl.readPixels(x,c.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
       return new Uint32Array(data.buffer)
     }
     function changed(a,b){
       let count=0
       for(let i=0;i<a.length;i++)if(a[i]!==b[i])count++
       return count
     }
     const draw=t=>n==='park'?window.visitAt(Date.parse('2026-07-24T16:10Z')+t*1000,'clear'):window.frameAt(t,n)
     draw(0)
     const base=get(0,0,c.width,c.height)
     const lintel=get(738,333,330,95)
     const upper=get(0,0,c.width,238)
     let last=get(0,300,c.width,780),minMotion=Infinity,stillChanges=0
     for(let i=1;i<=88;i++){
       draw(i*.25)
       const next=get(0,300,c.width,780)
       minMotion=Math.min(minMotion,changed(last,next))
       stillChanges+=changed(upper,get(0,0,c.width,238))+changed(lintel,get(738,333,330,95))
       last=next
     }
     // Force the renderer through both visibility fields before replay.
     for(const w of [0,.25,.5,.75,1,.02])window.frameAt(12,w)
     draw(0)
     return {stillChanges,minMotion,replay:changed(base,get(0,0,c.width,c.height)),error:gl.getError()}
   },n)
   console.log(n==='park'?'scheduled noon':n===1?'night':n===0?'day':'mid-dissolve',r)
   assert.equal(r.stillChanges,0)
   assert.ok(r.minMotion>250)
   assert.equal(r.replay,0)
   assert.equal(r.error,0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
