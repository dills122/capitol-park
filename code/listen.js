import {parkSoundState,decode} from './sound.js'
import {createAdaptive,openSoundBank,listeningPanel} from './detroit.js'


export function listen(scene,reveal){
  const $=id=>document.getElementById(id)
  const btn=$('speaker'),adjust=$('adjust'),mix=$('mix')
  const key='capitol-park.stott.mix.v1'
  let saved
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  let ctx,loading,graph,enabled=false,playing=false,failed=false
  let name='',timer,stop,revision=0
  function panel(show){
    mix.hidden=!show
    adjust.setAttribute('aria-expanded',String(show))
  }
  function display(){
    const label=enabled?'Mute sound':'Enable sound'
    btn.setAttribute('aria-label',label)
    btn.setAttribute('aria-pressed',String(enabled))
    btn.title=label+' (M)'
    $('waves').setAttribute('d',enabled?'M16 8q4 4 0 8m2-11q7 7 0 14':'m16 10 5 5m0-5-5 5')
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
    return values
  }
  for(const [id,initial] of [['music',30],['city',33]]){
    $(id).value=Number.isInteger(saved?.[id])?saved[id]:initial
    $(id).oninput=()=>{
      const values=levels()
      try{localStorage.setItem(key,JSON.stringify(values))}catch{}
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
      panel(true)
    }
    display()
  }
  btn.onclick=()=>{enabled=!enabled;failed=false;sync()}
  adjust.onclick=()=>panel(mix.hidden)
  $('next').onclick=()=>graph?.next()
  addEventListener('pointerdown',e=>{if(!$('audio').contains(e.target))panel(false)})
  $('audio').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('audio').contains(e.relatedTarget))panel(false)})
  addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!mix.hidden){panel(false);adjust.focus()}
    if(!e.target.matches('select')&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!$('daybook').open&&e.key.toLowerCase()==='m')btn.click()
  })
  document.addEventListener('visibilitychange',sync)
  addEventListener('pagehide',()=>{enabled=false;sync()})
  levels();display()
  return ()=>({enabled,playing,state:ctx?.state||'idle',name,sound:graph?.status()})
}
