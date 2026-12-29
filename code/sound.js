import {cast,traffic,routes,vehicleState,walkerState,admitTrip} from './routes.js'
const clamp=x=>Math.max(0,Math.min(1,x))
const scores=[['stone','Warm Stone'],['eleven','After Eleven']]

// Use the same trip decisions and road curves as the renderer. At this
// height separate cars merge into the sound of a few stretches of road.
export function street(f,admits,moving,turn){
  const lanes=[0,0,0],centres=[0,0,0]
  const day=1-f.blue,open=1-f.closing
  let feet=0,crowd=0
  for(let i=0;i<cast.length;i++){
    const state=walkerState(i,f.seconds)
    if(!admitTrip(admits,'walk',i,state))continue
    const route=routes[cast[i][0]],p=route.point(state.distance)
    const distance=Math.hypot(52.4-p.x,58,60.1-p.z)
    const weight=Math.min(1,Math.min(state.distance,route.length-state.distance)/5)*90/distance
    feet+=weight
    crowd+=weight*(.684*(p.x-52.4)-.729*(p.z-60.1))/distance
  }
  for(let i=0;moving&&i<traffic.length;i++){
    const state=vehicleState(i,f.seconds)
    if(!admitTrip(admits,'drive',i,state))continue
    const [road,,suv]=traffic[i],path=routes[road],point=path.point(state.distance)
    const dx=point.x-52.4,dz=point.z-60.1
    const range=Math.hypot(dx,58,dz)
    const lateral=(.684*dx-.729*dz)/range
    const edge=clamp(Math.min(state.distance,path.length-state.distance)/13)
    const power=(edge*(suv?1.12:1)*(72/range)**1.7)**2
    const offset=clamp(.5+lateral)*2
    for(let j=0;j<3;j++){
      const weight=power*Math.max(0,1-Math.abs(offset-j))
      lanes[j]+=weight
      centres[j]+=weight*lateral
    }
  }
  const {storm=0,wind=0,gust=.5,rain,snow}=f
  return {
    tilt:-.085*turn,
    city:(.21+.24*day+.115*open)*(1-.32*snow-.16*storm),
    voices:clamp(feet/13)*open*(1-.87*Math.max(rain,snow))*.135,
    crowdPan:feet>.01?.69*crowd/feet:0,
    air:(.48+.13*f.clouds+.13*gust)*(1-.24*storm),
    breezePan:-.14+.095*wind-.055*turn,
    rain:rain*(.51+.08*gust),sill:rain*(.46+.16*gust),
    breeze:snow*(.14+.14*gust)+storm*(.40+.31*gust),
    snow,storm,
    roads:lanes.map((power,i)=>({
      gain:.225*Math.min(1.45,Math.sqrt(power))*(1+.21*rain-.36*snow-.19*storm),
      spray:rain*.13*Math.min(1.3,Math.sqrt(power)),
      pan:power>.00001?.78*centres[i]/power:0
    }))
  }
}
export async function decode(ctx,bank){
  return Object.fromEntries(await Promise.all(Object.entries(bank).map(async([id,data])=>{
    const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))
    return [id,await ctx.decodeAudioData(bytes.buffer)]
  })))
}
function loop(ctx,source,seconds){
  const overlap=Math.round(seconds*source.sampleRate)
  const length=source.length-overlap
  const out=ctx.createBuffer(source.numberOfChannels,length,source.sampleRate)
  for(let i=0;i<source.numberOfChannels;i++){
    const a=source.getChannelData(i),b=out.getChannelData(i)
    b.set(a.subarray(0,length))
    for(let j=0;j<overlap;j++){
      const angle=Math.PI*.5*j/overlap
      b[j]=a[length+j]*Math.cos(angle)+a[j]*Math.sin(angle)
    }
  }
  return out
}
export function soundscape(ctx,bank,announce=()=>{}){
  const start=ctx.currentTime
  function gain(value,out){
    const node=ctx.createGain()
    node.gain.value=value;node.connect(out)
    return node
  }
  function pan(value,out){
    const node=ctx.createStereoPanner()
    node.pan.value=value;node.connect(out)
    return node
  }
  function filter(type,hz,out){
    const node=ctx.createBiquadFilter()
    node.type=type;node.frequency.value=hz;node.Q.value=.62;node.connect(out)
    return node
  }
  function play(buffer,out,when,repeat=false,offset=0,rate=1){
    const voice=ctx.createBufferSource()
    voice.buffer=buffer;voice.loop=repeat;voice.playbackRate.value=rate
    voice.connect(out);voice.start(when,offset)
    return voice
  }
  const master=gain(0,ctx.destination),music=gain(0,master),city=gain(0,master)
  // Short, dark reflections in the room. Rain and air at the window
  // bypass the distance filtering applied to Griswold below.
  const glass=filter('lowpass',1570,city)
  const head=pan(0,glass)
  const below=filter('highpass',68,head)
  for(const [t,x] of [[.0295,-.61],[.047,.52]]){
    const bounce=ctx.createDelay(.1)
    bounce.delayTime.value=t
    glass.connect(bounce)
    bounce.connect(filter('lowpass',820,gain(.084,pan(x,city))))
  }
  // A faint, late return from across the square. Separate from the
  // shorter room reflections and progressively absorbed by snow.
  const across=ctx.createDelay(.5),returnLevel=gain(.069,pan(-.38,city))
  across.delayTime.value=.217
  glass.connect(across)
  across.connect(filter('bandpass',525,returnLevel))
  const murmur=pan(0,below),bed=gain(0,below),voices=gain(0,murmur)
  const breezePan=pan(-.13,city),air=gain(0,breezePan)
  const drift=gain(0,filter('highpass',120,breezePan))
  const rain=gain(0,filter('lowpass',2550,pan(-.11,city)))
  const sill=gain(0,filter('highpass',370,pan(.28,city)))
  play(loop(ctx,bank.city,2.8),bed,start,true)
  play(loop(ctx,bank.terrace,2.3),filter('lowpass',990,voices),start,true,3.3)
  play(loop(ctx,bank.air,3.4),air,start,true,2.4)
  const shower=loop(ctx,bank.rain,1.7)
  play(shower,rain,start,true)
  play(loop(ctx,bank.sill,2.15),sill,start,true,3.4)
  play(loop(ctx,bank.drift,3.9),drift,start,true,13.1)
  const tires=loop(ctx,bank.roll,1.4)
  const roads=[.89,.98,1.06].map((rate,i)=>{
    const stereo=pan(0,below),level=gain(0,stereo)
    play(tires,level,start,true,i*4.13,rate)
    // The wet road has a short, soft hiss behind a passing vehicle.
    const spray=gain(0,filter('bandpass',1200,stereo))
    play(shower,spray,start,true,4+i*4.67,rate*1.08)
    return {stereo,level,spray}
  })
  const train=pan(-.46,gain(.47,below))
  let railDue=start+38,index=-1,track=null,due=start
  function cue(i,t){
    if(track){
      track.volume.gain.setTargetAtTime(0,t,.14)
      track.voice.stop(t+.9)
    }
    index=i
    const [id,title]=scores[i],buffer=bank[id],volume=gain(0,music)
    volume.gain.setTargetAtTime(1,t,.6)
    track={voice:play(buffer,volume,t),volume,end:t+buffer.duration}
    due=track.end+34+Math.random()*26
    announce(title)
  }
  function sample(f,admits,moving,turn=0,t=ctx.currentTime){
    if(track&&t>=track.end){track=null;announce('Above Griswold')}
    if(t>=due)cue(index<0?Number(f.blue>=.5):1-index,t)
    const s=street(f,admits,moving,turn)
    const glide=(param,value,tau)=>param.setTargetAtTime(value,t,tau)
    glide(head.pan,s.tilt,.22)
    glide(breezePan.pan,s.breezePan,.56)
    glide(murmur.pan,s.crowdPan,1.8)
    glide(bed.gain,s.city,1.2)
    glide(air.gain,s.air,.8)
    glide(rain.gain,s.rain,1.1)
    glide(sill.gain,s.sill,.78)
    glide(drift.gain,s.breeze,.89)
    glide(voices.gain,s.voices,2.1)
    glide(returnLevel.gain,.069*(1-.7*s.snow),.7)
    glide(glass.frequency,1570-610*s.snow-290*s.storm,.9)
    for(const [i,{level,stereo,spray}] of roads.entries()){
      glide(level.gain,s.roads[i].gain,.53)
      glide(spray.gain,s.roads[i].spray,.82)
      glide(stereo.pan,s.roads[i].pan,.44)
    }
    if(t>=railDue&&moving&&f.closing<.1){
      train.pan.setValueAtTime(-.46,t)
      train.pan.linearRampToValueAtTime(.26,t+15)
      play(bank.rail,train,t)
      railDue=t+215+Math.random()*153
    }
    return s
  }
  function levels(song,street,t=ctx.currentTime){
    music.gain.setTargetAtTime(.15*clamp(song),t,.045)
    city.gain.setTargetAtTime(.115*clamp(street),t,.045)
  }
  function audible(on,t=ctx.currentTime){
    master.gain.setTargetAtTime(on?1:0,t,on?.57:.043)
  }
  return {sample,levels,audible,next:()=>cue(1-index,ctx.currentTime)}
}
