import {createPark} from '../park.js'
import {DEFAULT_STREET_VOLUME} from '../kit/page/sound/adaptive.js'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

// The film and the sound render use identical poses. Times are milliseconds
// for the tour, UTC instants for the real-time rainy evening.
function pose(t,rain){
  const points=rain?[[0,0,0,1],[2,0,0,1],[10,.86,-.75,1.16],[19,-.63,.2,1.13],[25,0,0,1]]:
    [[0,0,0,1],[2,0,0,1],[10,-.97,.73,1.16],[17,-.42,-.94,1.13],[27,1,-.51,1.17],[34,0,0,1]]
  const index=points.findIndex(p=>p[0]>t)
  if(index<0)return [0,0,1]
  const a=points[index-1],b=points[index],u=(1-Math.cos(Math.PI*(t-a[0])/(b[0]-a[0])))/2
  return [1,2,3].map(i=>a[i]+u*(b[i]-a[i]))
}
const film=process.argv.includes('--film')
const dates=createPark('Farwell')
const rainAt=dates.plan('2026-09-18').sunset+35*60000
const stormAt=dates.plan('2026-01-16').sunset+8*60000
const b=await chromium.launch({channel:'chrome',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
try{
  const p=await b.newPage({offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL('Stott.html').href+'?still&seed=Farwell&weather=clear&at=2026-08-06T16:00:00Z')
  await p.waitForFunction(()=>window.ready)
  const lib=await build({stdin:{contents:`export * from './code/sound.js';export * from './code/park.js'`,resolveDir:process.cwd()},alias:{three:resolve('code/vendor/three/build/three.module.js')},bundle:true,write:false,format:'iife',globalName:'studio'})
  await p.addScriptTag({content:lib.outputFiles[0].text+'\nwindow.pose='+pose.toString()})
  await p.evaluate(()=>{
    const park=studio.createPark('Farwell')
    const noon=park.plan('2026-08-06').noon
    let roadEnergy=0
    for(let second=0;second<86400;second+=31){
      const frame=park.sample(noon+second*1000,'clear')
      const stopped=studio.street(frame,park.admits,false,0)
      if(stopped.roads.some(r=>r.gain!==0))throw Error('Paused engines')
      const left=studio.street(frame,park.admits,true,-1)
      const right=studio.street(frame,park.admits,true,1)
      if(left.tilt<=right.tilt||left.city!==right.city)throw Error('Head turn')
      for(const road of left.roads){
        if(!(road.gain>=0&&road.gain<.45&&Math.abs(road.pan)<=1))throw Error('Road level')
        roadEnergy+=road.gain
      }
    }
    if(!(roadEnergy>0))throw Error('No traffic')
    const at=(time,sky)=>studio.street(park.sample(time,sky),park.admits,true,0)
    if(at(noon,'rain').rain<=0||at(noon,'snow').rain!==0||
       at(noon,'clear').city<=at(noon+15*3600000,'clear').city)throw Error('Weather or night mix')
  })
  async function run(kind,song,city,duration,name){
    const rain=kind!=='tour',origin=kind==='storm'?stormAt:rainAt
    const result=await p.evaluate(async({rain,kind,song,city,duration,origin,film})=>{
      const rate=film?44100:32000,ctx=new OfflineAudioContext(2,duration*rate,rate)
      const bank=await studio.decode(ctx,JSON.parse(document.querySelector('#recordings').textContent))
      const park=studio.createPark('Farwell'),tour=park.preview(park.plan('2026-08-06'))
      const titles=[],mix=studio.soundscape(ctx,bank,n=>titles.push(n))
      mix.levels(song,city);mix.audible(true)
      let maxRoad=0
      for(let i=0;i<duration*8;i++){
        const t=i/8
        const frame=rain?park.sample(origin+t*1000,kind):tour.frame(54000+t*1000,'clear')
        const scene=mix.sample(frame,rain?park.admits:tour.admits,true,window.pose(t,rain)[0],t,window.pose(t,rain)[2])
        maxRoad=Math.max(maxRoad,...scene.roads.map(r=>r.gain))
        if(kind==='storm'&&!(scene.sill===0&&scene.rain===0&&scene.breeze>.52))throw Error('Snow mix')
        if(kind==='rain'&&!(scene.sill>.45&&scene.breeze===0))throw Error('Rain mix')
        if(!(Number.isFinite(maxRoad)&&scene.roads.every(r=>Math.abs(r.pan)<1)))throw Error('Invalid acoustic position')
      }
      mix.audible(false,duration-.35)
      const buffer=await ctx.startRendering()
      const samples=new Float32Array(buffer.length*2)
      let peak=0,sum=0,diff=0
      for(let i=0;i<2;i++){
        const data=buffer.getChannelData(i)
        for(let j=0;j<data.length;j++){
          samples[2*j+i]=data[j];peak=Math.max(peak,Math.abs(data[j]));sum+=data[j]*data[j]
          if(i)diff+=Math.abs(data[j]-samples[2*j])
        }
      }
      if(film){
        const bytes=new Uint8Array(samples.buffer)
        window.audioPart=offset=>btoa(String.fromCharCode(...bytes.subarray(offset,offset+49152)))
      }
      return {titles,peak,rms:Math.sqrt(sum/samples.length),diff,maxRoad,bytes:samples.byteLength}
    },{rain,kind,song,city,duration,origin,film})
    console.log(name,result)
    assert.equal(result.titles[0],kind==='rain'?'Wetlands':kind==='storm'?'Still Life':'Warm Stone')
    assert.ok(result.peak<.88&&result.maxRoad>0)
    if(song||city)assert.ok(result.diff>0&&result.rms>.0001)
    else assert.equal(result.peak,0)
    if(!film)return
    const audio=[]
    for(let i=0;i<result.bytes;i+=49152)audio.push(Buffer.from(await p.evaluate(i=>window.audioPart(i),i),'base64'))
    const raw='window/'+name+'.f32'
    writeFileSync(raw,Buffer.concat(audio))
    const fps=24
    const encoder=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-','-f','f32le','-ac','2','-ar','44100','-i',raw,'-c:a','aac','-b:a','192k','-af','afade=t=out:st='+(duration-1.5)+':d=1.5','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','16','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart','window/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']})
    const closed=once(encoder,'close')
    for(let i=0;i<fps*duration;i++){
      const jpg=await p.evaluate(({t,rain,origin,kind})=>{
        if(rain)window.visitAt(origin+t*1000,kind)
        else window.previewAt(54000+t*1000)
        window.lookAt(...window.pose(t,rain))
        return document.querySelector('canvas').toDataURL('image/jpeg',.974).split(',')[1]
      },{t:i/fps,rain,origin,kind})
      if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain')
      if(i%192===0)console.log(name,i/fps)
    }
    encoder.stdin.end()
    assert.equal((await closed)[0],0)
  }
  if(film){
    if(!process.argv.includes('--snow-only'))await run('rain',.30,DEFAULT_STREET_VOLUME,30,'Quiet-Rain')
    await run('storm',0,DEFAULT_STREET_VOLUME,30,'Snowstorm')
  }else{
    await run('tour',0,0,3,'Silent')
    await run('tour',1,0,8,'Music')
    await run('rain',0,1,15,'City')
    await run('storm',0,1,42,'Winter wind')
    await run('rain',1,1,90,'Both at maximum under steady rain')
  }
  assert.deepEqual(errors,[])
}finally{await b.close()}
