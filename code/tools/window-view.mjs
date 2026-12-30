import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {lens} from '../look.js'
for(let i=-50;i<=50;i++)for(let j=-50;j<=50;j++)for(const zoom of [.97,1.08,1.15,1.8]){
  const v=lens(i/50,j/50,zoom),m=v.m
  assert.ok(v.zoom>=1&&v.zoom<=1.17)
  for(const x of [-1,1])for(const y of [-1,1]){
    const w=m[6]*x+m[7]*y+m[8]
    assert.ok(w>0)
    for(const row of [0,3])assert.ok(Math.abs(m[row]*x+m[row+1]*y+m[row+2])<=w+1e-12)
  }
}
console.log('40,804 lens positions and all frame corners passed')
const browser=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
const url=pathToFileURL('Stott.html').href+'?still&seed=Farwell&weather=clear&at=2026-08-06T16:00:00Z'
try{
  const p=await browser.newPage({offline:true,viewport:{width:1360,height:880},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
  const open=async()=>{
    await p.goto(url)
    await p.waitForFunction(()=>window.ready)
  }
  const view=()=>p.evaluate(()=>viewStatus())
  const sound=()=>p.evaluate(()=>soundStatus())
  const state=()=>p.evaluate(()=>statusAt())
  const image=()=>p.locator('canvas').evaluate(c=>c.toDataURL('image/jpeg',.96))
  const key=k=>p.keyboard.press(k)
  const click=id=>p.locator('#'+id).click({timeout:4000})
  const center=()=>p.waitForFunction(()=>viewStatus().zoom===1)
  const audible=()=>p.waitForFunction(()=>soundStatus().playing)
  const silent=()=>p.waitForFunction(()=>soundStatus().state==='suspended')
  await open()
  assert.equal((await sound()).state,'idle')
  const first=await image(),before=await state()
  await p.mouse.move(450,400);await p.mouse.down()
  await p.mouse.move(805,546,{steps:10});await p.mouse.up()
  await p.waitForFunction(()=>viewStatus().x<-.94&&viewStatus().y>.93)
  assert.deepEqual(await state(),before)
  assert.ok(first!==await image())
  await p.mouse.wheel(0,-675)
  await p.waitForFunction(()=>viewStatus().zoom>1.16)
  await click('center');await center()
  assert.ok(first===await image(),'Reset altered the original')
  await key('ArrowRight');await key('ArrowDown')
  await p.waitForFunction(()=>viewStatus().x>.2&&viewStatus().y<-.2)
  await key('0');await center()
  await p.locator('#time').focus()
  await key('ArrowRight')
  assert.equal((await view()).zoom,1)
  await p.mouse.click(850,460)
  assert.equal((await state()).running,true)
  await p.mouse.click(850,460)
  assert.equal((await state()).running,false)
  await click('speaker');await audible()
  await p.waitForFunction(()=>soundStatus().name==='Warm Stone')
  await click('adjust')
  assert.equal(await p.locator('#city').inputValue(),'33')
  assert.equal(await p.locator('#music').inputValue(),'30')
  await p.locator('#music').fill('0')
  await p.locator('#city').fill('64')
  await click('next')
  await p.waitForFunction(()=>soundStatus().name==='3 (jazz)')
  await p.screenshot({path:'window/sound-player.jpg',quality:92})
  await key('Escape');await key('m');await silent()
  await p.evaluate(()=>{for(let i=0;i<7;i++)document.querySelector('#speaker').click()})
  await audible()
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))})
  await silent()
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
  await audible()
  await p.reload();await p.waitForFunction(()=>window.ready)
  assert.equal((await sound()).state,'idle')
  assert.equal(await p.locator('#music').inputValue(),'0')
  assert.equal(await p.locator('#city').inputValue(),'64')
  await key('n');await key('m');await audible()
  await p.waitForFunction(()=>soundStatus().name==='After Eleven')
  await key('m');await silent()
  await p.setViewportSize({width:390,height:790})
  await p.emulateMedia({reducedMotion:'reduce'})
  const rect=await p.locator('canvas').boundingBox()
  const session=await p.context().newCDPSession(p)
  const touches=(type,xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:Math.round(rect.y+rect.height/2),id}))})
  await touches('touchStart',[155,225])
  await touches('touchMove',[105,275])
  await touches('touchEnd',[])
  await p.waitForFunction(()=>viewStatus().zoom>1.15)
  assert.equal((await state()).running,false,'Pinch toggled playback')
  await click('center');await center()
  await p.touchscreen.tap(185,Math.round(rect.y+rect.height/2))
  assert.equal((await state()).running,true)
  await click('adjust')
  await p.screenshot({path:'window/sound-phone.jpg',quality:95})
  for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1360,820]]){
    await p.setViewportSize({width,height})
    const fits=await p.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect()
      const frame=box('frame'),mix=box('mix')
      const audio=box('adjust'),zoom=box('wider')
      const separate=audio.right<=zoom.left||audio.bottom<=zoom.top
      return frame.width===innerWidth&&frame.height===innerHeight&&
        mix.y>=frame.y&&mix.left>=frame.left&&mix.right<=frame.right&&
        box('center').right<=frame.right&&separate&&box('stamp').right<=box('cue').left
    })
    assert.ok(fits,'Mixer clipped at '+width)
  }
  assert.deepEqual(errors,[])
  console.log('Drag, tap, wheel, keys, pinch, reset, audio gesture, stored levels, mute, rapid toggling, tab visibility and mixer passed')
}finally{await browser.close()}
