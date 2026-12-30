import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createPark,dayOf} from '../park.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
const url=pathToFileURL('Stott.html').href
const errors=[]
async function open(page,query){
  await page.goto(url+'?review&'+query)
  await page.waitForFunction(()=>window.ready||window.failed)
  assert.equal(await page.evaluate(()=>window.failed),undefined)
}
try{
  const ctx=await browser.newContext({offline:true,timezoneId:'Asia/Tokyo',viewport:{width:1280,height:830}})
  const p=await ctx.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))})
  const read=()=>p.evaluate(()=>window.statusAt())
  const original=Date.parse('2026-08-06T16:05:36.250Z')
  await p.clock.setFixedTime(new Date(original))
  await open(p,'')
  assert.equal((await read()).mode,'live')
  assert.equal((await read()).time,original)
  assert.match(await p.locator('#stamp').textContent(),/12:05/)
  const first=(await read()).seed
  assert.ok(first.length>=20)
  await p.clock.setFixedTime(new Date('2026-08-07T03:59:59Z'))
  await p.waitForFunction(()=>window.statusAt().night===1)
  await p.clock.setFixedTime(new Date('2026-08-07T04:00:01Z'))
  await p.waitForFunction(()=>document.querySelector('#date').textContent.includes('Aug 7'))
  await p.locator('#pause').click()
  const paused=await read()
  assert.equal(paused.running,false)
  await p.clock.setFixedTime(new Date(original))
  await p.waitForTimeout(150)
  assert.deepEqual(await read(),paused)
  await p.locator('#live').click()
  assert.equal((await read()).time,original)
  await open(p,'still')
  assert.equal((await read()).seed,first)
  await open(p,'still&seed=Farwell&at=2026-08-06T16:05:36.250Z')
  assert.equal((await read()).seed,'Farwell')
  const painting=async(time,weather)=>p.evaluate(([time,weather])=>{
    window.visitAt(time,weather)
    return document.querySelector('canvas').toDataURL('image/webp',.89).slice(32)
  },[time,weather])
  const base=await painting(original,'clear')
  assert.ok(base.length>100000)
  for(const sky of ['snow','rain']){
    assert.ok(base!==await painting(original,sky))
  }
  await painting(original+15*3600000,'auto')
  assert.ok(base===await painting(original,'clear'),'Replay changed after a visit')
  const storm=await painting(original,'storm')
  assert.ok(storm!==base&&storm!==await painting(original,'snow'))
  assert.ok(storm===await painting(original,'storm'),'Changed snow patterns on replay')
  // Compare small regions of the actual painting at the default Stott lens.
  // The earlier uniform wash put the path within two brightness levels of
  // the plaza. Leave ample room for minor GPU and image-decoder differences.
  const snowAt=async(time,weather)=>{
    await p.evaluate(([t,sky])=>window.visitAt(t,sky),[time,weather])
    return p.evaluate(()=>{
      const scene=document.querySelector('canvas')
      const ctx=new OffscreenCanvas(scene.width,scene.height).getContext('2d',{willReadFrequently:true})
      ctx.drawImage(scene,0,0)
      function brightness(x,y,w,h){
        const {data}=ctx.getImageData(x,y,w,h)
        let total=0
        for(let i=0;i<data.length;i+=4)total+=.26*data[i]+.62*data[i+1]+.12*data[i+2]
        return total/(w*h)
      }
      return {
        lawn:brightness(520,856,39,28),plaza:brightness(777,934,38,36),
        path:brightness(892,966,12,12),sidewalk:brightness(1315,800,7,10),
        storefront:brightness(1332,784,8,18),road:brightness(1169,790,16,34),
        east:brightness(1344,474,21,12),west:brightness(1235,455,21,10),
        ahead:brightness(1315,406,22,14),
        roof:brightness(324,686,62,22),farwell:brightness(783,262,28,8),
        facade:brightness(770,468,30,28),brick:brightness(1778,513,10,10)
      }
    })
  }
  for(const at of ['2026-01-16T17:00:00Z','2026-01-16T22:32:02.139Z','2026-01-17T02:00:00Z']){
    const time=Date.parse(at)
    const bank=await snowAt(time,'storm'),light=await snowAt(time,'snow')
    assert.ok(bank.plaza-bank.path>35,'Footpaths washed out at '+at)
    assert.ok(bank.lawn-Math.max(bank.sidewalk,bank.storefront)>30,'Missing cleared sidewalk at '+at)
    assert.ok(bank.ahead-Math.max(bank.east,bank.west)>15,'Check both turns at Grand River at '+at)
    assert.ok(bank.ahead>light.ahead+25,'Griswold north of the crossing should stay snowy at '+at)
    assert.ok(bank.roof-bank.facade>28&&bank.farwell-bank.facade>34,'Roof edges lost at '+at)
    assert.ok(bank.lawn>bank.road+35&&bank.lawn>light.lawn+30,'Missing banked snow at '+at)
    assert.ok(bank.roof>light.roof+32&&bank.brick<light.brick+10,'Snow on brickwork at '+at)
  }
  await painting(original,'auto')
  // Reading back the snow surfaces can outlast the inactivity timeout.
  // Move the pointer as a viewer would before opening the controls.
  await p.mouse.move(412,235)
  for(const [id,kind,key] of [['quietRain','rain','2026-09-18'],['snowstorm','storm','2026-01-16']]){
    await p.locator('#book').click()
    await p.locator('#'+id).click()
    const scene=await read()
    assert.equal(scene.weather,kind)
    assert.equal(scene.seed,'Farwell')
    assert.ok(scene.running&&scene.mode==='visit')
    assert.equal(dayOf(scene.time),key)
    assert.equal(await p.evaluate(()=>soundStatus().enabled),false)
  }
  await p.locator('#live').click()
  assert.equal((await read()).weather,'auto')
  await painting(original,'auto')
  await p.locator('#book').click()
  await p.locator('#weather').selectOption('auto')
  for(const [date,last] of [['2026-03-08','1379'],['2026-11-01','1499'],['2026-08-06','1439']]){
    await p.locator('#visit').fill(date)
    assert.equal(await p.locator('#time').getAttribute('max'),last)
  }
  await p.locator('#daybook summary').click()
  await p.locator('#seed').fill('Woodward')
  await p.locator('#apply').click()
  assert.equal((await read()).seed,'Woodward')
  await p.locator('#restore').click()
  assert.equal((await read()).seed,first)
  await p.locator('#seed').fill('Farwell')
  await p.locator('#apply').click()
  await p.getByRole('button',{name:/Pigeons/}).click()
  assert.equal((await read()).phase,'Pigeons over the Farwell')
  await p.locator('#tour').click()
  await p.waitForFunction(()=>window.statusAt().mode==='tour'&&document.querySelector('#time').valueAsNumber>1)
  await p.locator('#pause').click()
  assert.equal((await read()).running,false)
  const d=createPark('Farwell').plan('2026-08-06')
  for(const age of [0,22500,45000,67500,90000]){
    await p.evaluate(age=>window.previewAt(age),age)
    const f=await read()
    assert.equal(f.time,d.start+Math.floor(age/90000*(d.end-d.start-1)))
    if(age===45000)assert.equal(f.night,0)
    if(!age||age===90000)assert.equal(f.night,1)
  }
  await p.locator('#tour').click()
  assert.equal((await read()).mode,'visit')
  await p.locator('#time').fill('728')
  assert.match(await p.locator('#stamp').textContent(),/12:08/)
  assert.equal((await read()).running,false)
  for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1360,820]]){
    await p.setViewportSize({width,height})
    for(const dialog of [false,true]){
      if(dialog)await p.locator('#book').click()
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
      if(dialog)await p.keyboard.press('Escape')
    }
  }
  await p.emulateMedia({reducedMotion:'reduce'})
  await open(p,'')
  assert.equal((await read()).running,false)
  await p.locator('#book').click()
  await p.locator('#snowstorm').click()
  assert.equal((await read()).running,false)
  assert.equal((await read()).seed,first)
  await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new Error('disabled')}}))
  await open(p,'')
  assert.ok((await read()).seed.length>=20)
  assert.match(await p.locator('#storage').textContent(),/unavailable/)
  assert.deepEqual(errors,[])
  console.log('Offline live clock, midnight, replay, weather, seed persistence and fallback, reduced motion, Daybook, tour and responsive layouts passed')
}finally{await browser.close()}
