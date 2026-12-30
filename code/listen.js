import {parkSoundState,decode} from './sound.js'
import {createAdaptive,openSoundBank,listeningPanel} from './detroit.js'


export function listen(scene,reveal){
  const $=id=>document.getElementById(id)
  const btn=$('speaker')
  const key='capitol-park.stott.mix.v1'
  let saved={}
  try{
    const data=JSON.parse(localStorage.getItem(key))
    if(data&&typeof data==='object'&&!Array.isArray(data))saved=data
  }catch{}
  // A previous music edit also saved the old City default.
  if(!saved.version&&saved.city===33)delete saved.city
  let ctx,loading,graph,enabled=false,playing=false,failed=false
  let name='',timer,stop,revision=0
  function display(){
    const label=enabled?'Mute sound':'Enable sound'
    btn.setAttribute('aria-label',label)
    btn.setAttribute('aria-pressed',String(enabled))
    btn.title=label+' (M)'
    $('next').disabled=!playing
    $('song').textContent=failed?'Audio unavailable':!enabled?'Sound off':name||'Tuning in…'
  }
  function levels(){
    const values={}
    for(const id of ['music','city']){
      const pct=values[id]=$(id).valueAsNumber
      $(id).style.setProperty('--level',pct+'%')
      $(id).setAttribute('aria-valuetext',pct+'%')
      $(id+'Pct').value=pct+'%'
    }
    graph?.levels(values.music/100,values.city/100)
  }
  for(const id of ['music','city']){
    if(Number.isInteger(saved[id])&&saved[id]>=0&&saved[id]<=100)$(id).value=saved[id]
    $(id).oninput=()=>{
      saved[id]=$(id).valueAsNumber
      levels()
      try{localStorage.setItem(key,JSON.stringify({...saved,version:2}))}catch{}
    }
  }
  const details=listeningPanel($,()=>graph,'capitol-park.adaptive.v1')
  function tick(){
    if(!enabled||document.hidden)return
    const frame=scene()
    if(!frame.frame)return
    const state=parkSoundState(frame,details.follow())
    graph.update(state);details.report(state)
  }
  async function sync(){
    const generation=++revision
    clearTimeout(stop);clearInterval(timer)
    playing=false
    display()
    if(!enabled||document.hidden){
      graph?.audible(false)
      if(ctx)stop=setTimeout(()=>ctx.suspend().catch(()=>{}),260)
      return
    }
    try{
      ctx??=new AudioContext({latencyHint:'playback',sampleRate:32000})
      const resume=ctx.resume()
      loading??=openSoundBank(ctx,JSON.parse($('recordings').textContent),decode)
      const [bank]=await Promise.all([loading,resume])
      if(generation!==revision)return
      graph??=createAdaptive(ctx,bank,title=>{name=title;display()})
      details.show()
      levels()
      tick()
      graph.audible(true)
      playing=true;reveal()
      timer=setInterval(tick,125)
    }catch(err){
      console.warn(err)
      if(generation!==revision)return
      enabled=false;failed=true;loading=null
      ctx?.suspend().catch(()=>{})
      overlay.panel(true)
    }
    display()
  }
  btn.onclick=()=>{enabled=!enabled;failed=false;sync()}
  $('next').onclick=()=>graph?.next()
  addEventListener('keydown',e=>{
    if(!e.target.matches('select')&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!$('daybook').open&&e.key.toLowerCase()==='m')btn.click()
  })
  document.addEventListener('visibilitychange',sync)
  addEventListener('pagehide',()=>{enabled=false;sync()})
  levels();display()
  return ()=>({enabled,playing,state:ctx?.state||'idle',name,sound:graph?.status()})
}
