// Turn the viewing ray at the optical centre of the original 49° lens.
// The depth test and painting stay in the original camera. A single mapping
// then covers the buildings, moving figures, shadows, lights and weather.
const bound=n=>Math.max(-1,Math.min(1,n))
const fy=Math.tan(49*Math.PI/360),fx=fy*16/9
export function lens(x,y,zoom){
  x=bound(x);y=bound(y)
  const a=x*.060,b=y*.033
  const c=Math.cos(a),s=Math.sin(a),p=Math.cos(b),q=Math.sin(b)
  const m=[c,-s*q*fy/fx,s*p/fx,0,p,q/fy,-s*fx,-c*q*fy,c*p]
  // Solve -w <= u,v <= w at all four corners for the smallest crop.
  let minimum=1
  for(const i of [0,3])for(const k of [-1,1]){
    minimum=Math.max(minimum,(Math.abs(k*m[i]-m[6])+Math.abs(k*m[i+1]-m[7]))/(m[8]-k*m[i+2]))
  }
  zoom=Math.min(1.17,Math.max(minimum,zoom))
  m[2]*=zoom;m[5]*=zoom;m[8]*=zoom
  return {x,y,zoom,m}
}

export function look(canvas,reduced,tap){
  const $=id=>document.getElementById(id)
  let target=lens(0,0,1),current=target
  const pointers=new Map()
  let start,last,drag=false,across=.53,down=.5
  function set(x,y,zoom){
    target=lens(x,y,zoom)
    $('closer').disabled=target.zoom>=1.17
    $('wider').disabled=target.zoom===1
    $('center').disabled=target.zoom===1&&across===.53&&down===.5
    $('magnification').textContent=Math.round(target.zoom*100)+'%'
  }
  function zoomBy(delta){
    const {x,y,zoom}=target
    const next=Math.max(1,zoom+delta)
    // Unwind the turn as needed on the way back to the uncropped painting.
    const min=lens(x,y,1).zoom
    const share=next<min?(next-1)/(min-1):1
    set(x*share,y*share,next)
  }
  function move(dx,dy){set(target.x+dx,target.y+dy,target.zoom)}
  function crop(x,y){
    across=Math.min(1,Math.max(0,x))
    down=Math.min(1,Math.max(0,y))
    canvas.style.setProperty('--across',across*100+'%')
    canvas.style.setProperty('--down',down*100+'%')
    $('center').disabled=target.zoom===1&&across===.53&&down===.5
  }
  function reset(){crop(.53,.5);set(0,0,1)}
  function step(ms){
    if(target===current)return false
    const d=['x','y','zoom'].map(k=>target[k]-current[k])
    const blend=1-Math.exp(-Math.min(65,ms)/(drag?58:110))
    if(reduced.matches||Math.max(...d.map(Math.abs))<.00035)current=target
    else current=lens(current.x+d[0]*blend,current.y+d[1]*blend,current.zoom+d[2]*blend)
    return true
  }
  function gesture(){
    const [a,b=a]=pointers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
    start=last=gesture()
    drag=pointers.size>1
  }
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return
    pointers.set(e.pointerId,e)
    const now=gesture()
    if(!drag&&Math.hypot(now.x-start.x,now.y-start.y)<5)return
    drag=true
    const w=Math.min(canvas.clientWidth,canvas.clientHeight*16/9)
    const dx=(last.x-now.x)/w,dy=(now.y-last.y)/(w*9/16)
    // On tall and panoramic screens, traverse the cropped streets first.
    // The bounded lens still handles the other axis and pinch magnification.
    const fill=$('fit').getAttribute('aria-pressed')!=='true'
    const extraX=canvas.clientHeight*16/9-canvas.clientWidth
    const extraY=canvas.clientWidth*9/16-canvas.clientHeight
    if(fill&&extraX>canvas.clientWidth*.18){
      crop(across+(last.x-now.x)/extraX,down)
      move(0,dy*6)
    }else if(fill&&extraY>canvas.clientHeight*.18){
      crop(across,down+(last.y-now.y)/extraY)
      move(dx*7,0)
    }else move(dx*7,dy*6)
    if(pointers.size===2)zoomBy((now.d-last.d)*.002)
    last=now
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId))return
    if(pointers.size){last=gesture();return}
    if(!drag&&e.type==='pointerup')tap()
    drag=false
  }
  canvas.addEventListener('wheel',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    zoomBy(-bound(e.deltaY*(e.deltaMode?30:1)/100)*.036)
  },{passive:false})
  const keys={ArrowLeft:()=>move(-.25,0),ArrowRight:()=>move(.25,0),ArrowUp:()=>move(0,.25),
    ArrowDown:()=>move(0,-.25),'+':()=>zoomBy(.04),'-':()=>zoomBy(-.04),'0':reset}
  keys['=']=keys['+']
  $('closer').onclick=keys['+']
  $('wider').onclick=keys['-']
  $('center').onclick=reset
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('dialog,input,select,textarea')||$('daybook').open)return
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
  })
  reset()
  current=target
  return {step,get view(){return current},
    get listeningWindow(){
      const fit=$('fit').getAttribute('aria-pressed')==='true'
      const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight)*9/16
      const w=fit?1:Math.min(1,ratio),h=fit?1:Math.min(1,1/ratio)
      return {m:current.m,x:across*(1-w),y:down*(1-h),w,h}
    },
    get listeningDirection(){
      const extra=$('fit').getAttribute('aria-pressed')==='true'?0:Math.max(0,1-canvas.clientWidth/(canvas.clientHeight*16/9))
      return bound(current.x+(across-.5)*3.2*extra)
    },jump(x,y,z){set(x,y,z);current=target}}
}
