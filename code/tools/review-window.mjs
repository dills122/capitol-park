import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const b=await chromium.launch({channel:'chrome',headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
const tour=process.argv.includes('--tour')
const errors=[]
const p=await b.newPage({viewport:{width:1536,height:924}})
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,350))})
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1250));errors.push(m.text().slice(0,110))}})
async function frame(t,n){
  const jpg=await p.evaluate(([t,n])=>{
    if(n==='tour')window.previewAt(t*1000)
    else window.frameAt(t,n)
    return document.querySelector('canvas').toDataURL('image/jpeg',.974).split(',')[1]
  },[t,n])
  return Buffer.from(jpg,'base64')
}
try{
  const url=pathToFileURL(resolve('Stott.html')).href
  await p.goto(url+'?still&seed=Farwell&at=2026-08-06T16:00:00Z')
  await p.waitForFunction(()=>window.ready||window.failed)
  assert.equal(await p.evaluate(()=>window.failed),undefined)
  const W=1920,H=1080
  if(!process.argv.includes('--film')){
    await p.screenshot({path:'window/player.jpg',quality:94})
    for(const n of [0,1]){
      for(const t of [0,1.75,3,5,7.25,10,13,16,20,26]){
        writeFileSync('window/'+(n?'dark':'sun')+'-'+t+'.jpg',await frame(t,n))
        if(errors.length)throw Error('Render failed')
      }
      console.log('Rendered',n)
    }
    await p.keyboard.press('d')
    assert.equal(await p.evaluate(()=>window.statusAt().night),0)
    await p.keyboard.press('n')
    assert.equal(await p.evaluate(()=>window.statusAt().night),1)
    await p.locator('#time').fill('241')
    assert.match(await p.locator('#stamp').evaluate(e=>e.value),/4:01/)
    await p.locator('#pause').click()
    await p.waitForFunction(()=>window.statusAt().time>Date.parse('2026-08-06T08:01:00Z')+200)
    await p.locator('#pause').click()
    await p.setViewportSize({width:390,height:820})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    console.log('Controls OK')
  }else{
    const fps=tour?24:30,duration=tour?90:22
    for(const n of (tour?['tour']:process.argv.includes('--day')?[0]:[0,1])){
      const file='window/'+(tour?'Capitol-Park-Day-Cycle':n?'Stott-Night':'Stott-Day')+'.mp4'
      const encoder=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-','-an','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','15','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']})
      const closed=once(encoder,'close')
      for(let i=0;i<fps*duration;i++){
        const png=await frame(i/fps,n)
        if(!encoder.stdin.write(png))await once(encoder.stdin,'drain')
        if(i%150===0)console.log(file,i)
      }
      encoder.stdin.end()
      assert.equal((await closed)[0],0)
    }
  }
  assert.deepEqual(errors,[])
}finally{await b.close()}
