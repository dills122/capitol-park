import {audition} from './detroit.js'
import {surfaces,stottCamera} from './surfaces.js'
import {look} from './look.js'
import {listen} from './listen.js'
import {openSeed} from 'ordinary-hours'
import {createPark,timeLabel,dateLabel,dayOf,previewLength,sameHour} from './park.js'
import * as T from 'three'
import {materials,compose} from './street-light.js'
import {flock} from './flock.js'
import {streetCast} from './street-cast.js'
const $=id=>document.getElementById(id)
const w=1920,h=1080
async function unpack(data){
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Response(stream).arrayBuffer()
}
async function depthField(data){
  const cm=new Int16Array(await unpack(data))
  if(cm.length!==w*h)throw Error('Depth plate dimensions changed')
  const metres=new Float32Array(cm.length)
  let d=0
  for(let i=0;i<cm.length;i++){
    d=i%w?d+cm[i]:cm[i]
    metres[i]=d*.01
  }
  const z=new T.DataTexture(metres,w,h,T.RedFormat,T.FloatType)
  z.needsUpdate=true
  return z
}
async function painting(){
  const gl=new T.WebGLRenderer({canvas:$('street'),preserveDrawingBuffer:true,antialias:false})
  gl.setSize(w,h,false)
  gl.outputColorSpace=T.LinearSRGBColorSpace
  const data=JSON.parse($('plates').textContent)
  const load=new T.TextureLoader()
  const [day,evening,dayDepth,nightDepth]=await Promise.all([
    load.loadAsync(data.day),load.loadAsync(data.night),depthField(data.dayDepth),depthField(data.depth)
  ])
  const camera=stottCamera()
  const snowBytes=new Uint8Array(await unpack(data.snow))
  if(snowBytes.length!==w*h*4)throw Error('Snow field dimensions changed')
  const drift=new T.DataTexture(snowBytes,w,h)
  drift.magFilter=drift.minFilter=T.LinearFilter
  drift.needsUpdate=true
  const world=new T.Scene(),night={value:0}
  const rays=Uint8Array.from(atob(data.sunlight),c=>c.charCodeAt(0))
  if(rays.length!==336*288)throw Error('Sunlight grid dimensions changed')
  const sunlight=new T.DataTexture(rays,336,288,T.RedFormat,T.UnsignedByteType)
  sunlight.magFilter=sunlight.minFilter=T.LinearFilter
  sunlight.needsUpdate=true
  const street={value:dayDepth}
  const mat=materials(street,night,sunlight)
  const pose=streetCast(world,mat),birds=flock(world,mat.ink)
  const cast=new T.WebGLRenderTarget(w,h,{samples:4})
  // The garden and street trees have a different silhouette in the two plates.
  // During a dissolve only, draw the same pose against both depth fields.
  // Mixing visibility keeps walkers from jumping through changing branches.
  const second=new T.WebGLRenderTarget(w,h,{samples:4})
  const climate={lens:{value:new T.Matrix3()},turned:{value:false},sun:{value:new T.Vector4()},sky:{value:new T.Vector4()},season:{value:new T.Vector4()},elapsed:{value:0}}
  climate.daySurface={value:surfaces(dayDepth,camera)}
  climate.snowField={value:drift}
  climate.nightSurface={value:surfaces(nightDepth,camera)}
  climate.wind={value:new T.Vector2()}
  const final=compose(day,evening,cast.texture,second.texture,night,climate)
  const flat=new T.Camera()
  gl.setClearColor(0,0)
  return function show(time,light,frame,admits,view){
    climate.turned.value=!!view&&view.zoom!==1
    if(climate.turned.value)climate.lens.value.set(...view.m)
    night.value=light
    if(frame){
      climate.sun.value.set(frame.dawn,frame.gold,frame.closing,frame.rooms)
      climate.sky.value.set(frame.clouds,frame.rain,frame.snow,1)
      climate.season.value.set(frame.autumn,frame.winter,frame.storm,0)
      climate.wind.value.set(frame.wind,frame.gust)
      climate.elapsed.value=(time%128+128)%128
    }else climate.sky.value.set(0,0,0,0)
    pose(time,admits,frame?.winter)
    birds(frame?.flight)
    street.value=light===1?nightDepth:dayDepth
    gl.setRenderTarget(cast)
    gl.render(world,camera)
    if(light>0 && light<1){
      street.value=nightDepth
      gl.setRenderTarget(second)
      gl.render(world,camera)
    }
    gl.setRenderTarget(null)
    gl.render(final,flat)
  }
}
async function open(){
  const params=new URLSearchParams(location.search)
  const [draw,saved]=await Promise.all([painting(),openSeed('capitol-park.stott.v1')])
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let seed=params.get('seed')?.trim().slice(0,64)||saved.seed
  let park=createPark(seed),weather=params.get('weather')||'auto'
  if(!['auto','clear','rain','snow','storm'].includes(weather))weather='auto'
  let time=Date.now(),mode='live',running=!reduced.matches&&!params.has('still')
  let frame,preview,last=performance.now(),idle,dirty=true,minute='',dayKey='',previousPhase=''
  const dialog=$('daybook')
  const slider=$('time')
  let waking=false
  const head=look($('street'),reduced,()=>{if(!waking)toggle()})
  const audioStatus=listen(()=>({frame,admits:mode==='tour'?preview.admits:park.admits,
    moving:running&&!dialog.open,turn:head.listeningDirection,zoom:head.view.zoom,viewport:head.listeningWindow}),reveal)
  const reviewed=params.has('still')||params.has('review')
  const valid=key=>key>=$('visit').min&&key<=$('visit').max
  const request=params.get('at')
  if(request&&/(Z|[+-]\d\d:\d\d)$/.test(request)&&Number.isFinite(Date.parse(request))&&valid(dayOf(Date.parse(request)))){
    time=Date.parse(request);mode='visit'
  }
  if(params.has('night')||params.has('day')){
    time=park.sample(time).day.noon+(params.has('night')?11:0)*3600000
    mode='visit'
  }
  function controls(){
    $('pause').setAttribute('aria-label',running?'Pause':'Play')
    $('toggle').setAttribute('d',running?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2l13 8-13 8z')
    $('live').setAttribute('aria-pressed',mode==='live'&&running)
    const tour=mode==='tour'
    $('tour').setAttribute('aria-pressed',tour)
    $('tour').querySelector('span').textContent=tour?'Stay here':'Watch a day'
    $('tour').setAttribute('aria-label',tour?'Stay here':'Watch a day')
    $('tour').title=tour?'Stay at this Detroit time':'Watch a day in 90 seconds'
    $('place').textContent=tour?'A day · Detroit':'Detroit, MI'
    dirty=true
    last=performance.now()
  }
  function update(){
    const {day,title,sky}=frame
    if(dayKey!==day.key){
      dayKey=day.key
      slider.max=(day.end-day.start)/60000-1
      $('date').textContent=dateLabel.format(day.noon)
      const track=slider.parentElement.style
      track.setProperty('--from',100*(day.sunrise-day.start)/(day.end-day.start)+'%')
      track.setProperty('--to',100*(day.sunset-day.start)/(day.end-day.start)+'%')
    }
    const mark=Math.floor(time/60000)
    if(minute!==mark){
      minute=mark
      const label=timeLabel.format(time)
      $('stamp').value=label
      slider.value=Math.floor((time-day.start)/60000)
      slider.setAttribute('aria-valuetext',label+' Detroit')
    }
    const phase=frame.storm>.46?'Snowstorm':weather==='rain'?'Quiet rain':sky==='Rain'?'Passing rain':sky==='Snow'?'Snow over the park':title
    if(phase!==previousPhase)$('phase').textContent=previousPhase=phase
    dirty=false
  }
  function render(){
    const tour=mode==='tour'
    frame=tour?preview.frame(preview.age,weather):park.sample(time,weather)
    if(tour)time=frame.t
    draw(frame.seconds,frame.blue,frame,tour?preview.admits:park.admits,head.view)
    update()
  }
  function visit(t,play=running){
    time=t;mode='visit';running=play
    controls();render()
  }
  function live(){
    if(sceneWeather!==null){weather=sceneWeather;sceneWeather=null}
    mode='live';time=Date.now();running=true
    controls();render()
  }
  function watch(age=0,play=true){
    const day=park.plan(frame.day.key)
    preview=park.preview(day)
    preview.age=age
    mode='tour';running=play
    controls();advance(0);render()
  }
  function advance(dt){
    if(mode==='live')time=Date.now()
    else if(mode==='tour'){
      preview.age=Math.min(previewLength,preview.age+dt)
      if(preview.age===previewLength&&running){running=false;controls()}
    }else time+=dt
  }
  function toggle(){
    if(mode==='tour'&&preview.age===previewLength)return watch()
    if(mode==='live')mode='visit'
    running=!running
    controls()
  }
  function tick(now){
    requestAnimationFrame(tick)
    if(document.hidden||dialog.open)return
    const dt=now-last
    if(dt<1000/32&&!dirty)return
    const turning=head.step(Math.max(0,dt))
    if(!running&&!dirty&&!turning)return
    last=now
    if(running)advance(Math.max(0,dt))
    render()
  }
  function showBook(){
    $('weather').value=weather
    $('seed').value=seed
    $('visit').value=frame.day.key
    list(frame.day)
    dialog.showModal()
  }
  function list(day){
    $('moments').replaceChildren(...day.moments.map(m=>{
      const button=document.createElement('button'),label=document.createElement('time')
      label.textContent=timeLabel.format(m.time)
      label.dateTime=new Date(m.time).toISOString()
      const shower=m.type==='shower'?park.sample(m.time):null
      button.append(shower?.storm>.46?'Snowstorm':shower?.snow>.3?'A flurry over the park':m.title,label)
      button.onclick=()=>{visit(m.time,running||!reduced.matches);dialog.close()}
      return button
    }))
  }
  function useSeed(next){
    if(!next)return
    park=createPark(next)
    seed=next
    $('seed').value=seed
    if(mode==='tour')watch(preview.age,running)
    else render()
    list(frame.day)
  }
  $('storage').textContent=(saved.mode==='persistent'?'Your original seed stays in this browser.':'Storage unavailable. This seed lasts for this page.')+' A custom seed only changes this visit.'
  $('restore').textContent=saved.mode==='persistent'?'My saved seed':'Original seed'
  $('restore').onclick=()=>useSeed(saved.seed)
  $('seedForm').onsubmit=e=>{e.preventDefault();useSeed($('seed').value.trim())}
  $('visit').onchange=()=>{
    const key=$('visit').value
    if(!$('visit').validity.valid||!valid(key))return
    const day=park.plan(key)
    visit(sameHour(time,day),running)
    list(day)
  }
  let sceneWeather=null
  audition($,(md,sec,sky,event)=>{
    if(event==='live'){weather='auto';sceneWeather=null;live();return}
    sceneWeather??=weather;weather=sky
    const date='2027-'+String(Math.floor(md/100)).padStart(2,'0')+'-'+String(md%100).padStart(2,'0')
    const day=park.plan(date)
    const t=event==='birds'?day.moments.find(m=>m.type==='flight').time-7600:day.noon+(sec-43200)*1000
    visit(t,true)
  })
  function scene(kind){
    sceneWeather??=weather
    weather=kind
    const year=frame.day.key.slice(0,4)
    const day=park.plan(year+(kind==='rain'?'-09-18':'-01-16'))
    const minutes=kind==='rain'?35:8
    visit(day.sunset+minutes*60000,!reduced.matches)
    dialog.close()
  }
  $('quietRain').onclick=()=>scene('rain')
  $('snowstorm').onclick=()=>scene('storm')
  $('weather').onchange=()=>{sceneWeather=null;weather=$('weather').value;render()}
  $('book').onclick=$('cue').onclick=showBook
  $('close').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{last=performance.now();dirty=true;reveal()})
  $('live').onclick=live
  $('tour').onclick=()=>mode==='tour'?visit(time):watch()
  $('pause').onclick=toggle
  slider.oninput=()=>visit(frame.day.start+slider.valueAsNumber*60000,false)
  $('fit').onclick=()=>{
    const fitted=document.querySelector('main').classList.toggle('fit')
    $('fit').setAttribute('aria-pressed',String(fitted))
    $('fit').title=fitted?'Fill window (F)':'Show whole painting (F)'
  }
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{reveal()}
  }
  document.addEventListener('fullscreenchange',reveal)
  if(!document.fullscreenEnabled)$('full').hidden=true
  addEventListener('keydown',e=>{
    if(e.target.matches('select')||dialog.open||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
    if(e.code==='Space'&&!e.target.matches('button,input')){e.preventDefault();toggle()}
    if(e.key.toLowerCase()==='f')$('fit').click()
    if(e.key.toLowerCase()==='l')live()
    if(e.key.toLowerCase()==='n')visit(frame.day.noon+11*3600000)
    if(e.key.toLowerCase()==='d')visit(frame.day.noon)
  })
  function reveal(){
    document.body.classList.remove('idle')
    clearTimeout(idle)
    idle=setTimeout(()=>{
      if(dialog.open||!$('mix').hidden||document.querySelector('button:active,input:active'))return
      if(document.activeElement?.matches('button:focus-visible,input:focus-visible,select:focus-visible'))return
      document.body.classList.add('idle')
    },3400)
  }
  // A first tap on the unframed picture wakes the controls without stopping time.
  addEventListener('pointerdown',e=>{
    if(e.isPrimary)waking=document.body.classList.contains('idle')
    reveal()
  },true)
  addEventListener('wheel',reveal,{passive:true})
  addEventListener('pointermove',reveal)
  addEventListener('pointerup',reveal)
  addEventListener('focusin',reveal)
  addEventListener('keydown',reveal)
  function resume(){last=performance.now();dirty=true}
  document.addEventListener('visibilitychange',resume)
  addEventListener('pageshow',resume)
  reduced.addEventListener('change',()=>{if(reduced.matches&&running)toggle()})
  if(reviewed){
    // Keep the original fixed-light studies for direct visual regression tests.
    window.frameAt=(seconds,n=0)=>{running=false;dirty=false;draw(seconds,n)}
    window.visitAt=(ms,sky='auto')=>{weather=sky;visit(ms,false)}
    window.previewAt=age=>watch(age,false)
    window.soundStatus=audioStatus
    window.lookAt=(x,y,z)=>{head.jump(x,y,z);render()}
    window.viewStatus=()=>head.view
    window.statusAt=()=>({time,mode,running,seed,weather,night:frame.blue,phase:frame.title})
  }
  controls();render()
  if(params.has('tour'))watch(0,running)
  reveal()
  $('load').hidden=true
  window.ready=true
  requestAnimationFrame(tick)
}
open().catch(e=>{window.failed=e.message;$('load').textContent='The painting could not start. '+e.message;console.error(e)})
