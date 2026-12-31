import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// The same smoke test runs on the standalone file, the Pages artifact and
// the public site. An isolated context leaves the viewer's settings alone.
const target=process.argv[2]||'Stott.html'
const web=/^https?:\/\//.test(target)
const url=web?new URL(target):pathToFileURL(target)
url.search='?still&seed=Farwell&at=2026-01-16T17:00:00Z&weather=clear'
const browser=await chromium.launch({channel:'chrome',
  args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader']})
try{
  const page=await browser.newPage({offline:!web,viewport:{width:1360,height:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
  page.on('requestfailed',r=>errors.push(r.url().slice(0,140)))
  const res=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000})
  if(web)assert.equal(res.status(),200)
  await page.waitForFunction(()=>window.ready||window.failed,null,{timeout:60000})
  assert.equal(await page.evaluate(()=>window.failed),undefined)
  const status=()=>page.evaluate(()=>window.statusAt())
  assert.equal((await status()).seed,'Farwell')
  assert.equal(await page.evaluate(()=>window.soundStatus().state),'idle')
  assert.equal(await page.locator('#city').inputValue(),'20')
  assert.equal(await page.locator('#music').inputValue(),'30')
  // Catch an empty WebGL surface, including failures after the UI loads.
  const frame=()=>page.locator('canvas').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2')
    const image=canvas.toDataURL('image/jpeg',.85)
    if(gl.getError()!==gl.NO_ERROR||image.length<50000)throw Error('Missing or incomplete frame')
    return image
  })
  const clear=await frame()
  for(const [id,weather] of [['snowstorm','storm'],['quietRain','rain']]){
    await page.locator('#book').click()
    await page.locator('#'+id).click()
    assert.equal((await status()).weather,weather)
    assert.ok((await frame())!==clear,weather+' did not render')
  }
  // The snow and rain screenshots can outlast the overlay on software
  // WebGL. Focus and activate the real buttons even after the bar fades.
  await page.locator('#speaker').press('Enter')
  await page.waitForFunction(()=>window.soundStatus().playing)
  await page.locator('#speaker').press('Enter')
  await page.waitForFunction(()=>window.soundStatus().state==='suspended')
  await page.locator('#live').press('Enter')
  const live=await status()
  assert.equal(live.mode,'live')
  assert.equal(live.weather,'clear')
  await page.waitForFunction(t=>window.statusAt().time>t,live.time)
  await page.setViewportSize({width:390,height:790})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('Page passed:',target,'· WebGL, snowstorm, rain, sound, live clock and phone layout')
}finally{
  await browser.close()
}
