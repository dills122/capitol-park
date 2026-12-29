import {createPark} from '../park.js'
// A conservative proximity sample of the supplied June GLB. Match the
// absent actor groups in atelier.py and ignore vertices above head height.
import {inflateSync} from 'node:zlib'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {routes,traffic,cast,footfall,vehicleState,walkerState,admitTrip} from '../routes.js'
import * as T from 'three'
const b=fs.readFileSync('model/capitol-park.glb'),n=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+n))
const points=new Map()
const layout=JSON.parse(fs.readFileSync('window/placement.json','utf8'))
for(const o of g.nodes){
 if(o.mesh==null)continue
 const name=o.name.split(' - ')[0]
 if(layout.absent.includes(name))continue
 const a=g.accessors[g.meshes[o.mesh].primitives[0].attributes.POSITION],v=g.bufferViews[a.bufferView]
 if(a.min[1]>2||a.max[1]<.1)continue
 const ar=new Float32Array(b.buffer,b.byteOffset+28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*3)
 for(let i=0;i<ar.length;i+=3){
  let x=ar[i],h=ar[i+1],z=ar[i+2]
  if(layout.parked[name]){
    const [[u,v],[[a,b],[c,d]],[dx,dy]]=layout.parked[name]
    const X=x-u,Y=-z-v
    x=u+dx+X*a+Y*c
    z=-(v+dy+X*b+Y*d)
  }
  if(name==='traffic lights and hydrant'&&Math.abs(x+14.5)<.3&&Math.abs(z+59)<.3){
    x+=layout.hydrant[0]
    z-=layout.hydrant[1]
  }
  if(h<.075||h>1.82||x<-119||x>46)continue
  const key=Math.floor(x)*1000+Math.floor(z)
  if(!points.has(key))points.set(key,[])
  points.get(key).push([x,z,name])
 }
}
const cam=new T.PerspectiveCamera(49,16/9,1,400)
cam.position.set(52.4,58,60.1);cam.lookAt(-18,14.5,-6);cam.updateMatrixWorld()
const maps=['day','night'].map(name=>{
  const raw=inflateSync(fs.readFileSync('window/'+name+'-depth.bin'))
  const depth=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)
  assert.equal(depth.length,1920*1080)
  for(let i=0;i<depth.length;i++){
    if(i%1920)depth[i]+=depth[i-1]
    assert.ok(depth[i]>0 && depth[i]<=30000)
  }
  return depth
})
assert.ok(maps[0].some((z,i)=>Math.abs(z-maps[1][i])>200),'Expected distinct foregrounds')
function visible(p,blue=.5){
  const view=p.clone().applyMatrix4(cam.matrixWorldInverse)
  const screen=p.clone().project(cam)
  const u=Math.floor(960*(1+screen.x)),v=Math.floor(540*(1+screen.y))
  return u>=0&&u<1920&&v>=0&&v<1080&&maps.some((depth,i)=>
    (i===0?blue<1:blue>0)&&-view.z<=depth[v*1920+u]*.01+.13)
}
let issues=[]
for(const [id,path] of Object.entries(routes)){
 const dists={}
 const car=['north','south','state'].includes(id)
 console.log(id,path.length.toFixed(1))
 for(const distance of [0,path.length]){
  const p=path.point(distance)
  const r=car?2.66:.51
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24
    if(visible(p.clone().add(new T.Vector3(r*Math.cos(a),2,r*Math.sin(a))))){
      issues.push([id,'wrap',distance,p]);break
    }
  }
 }
 for(let i=0;i<path.length;i+=.08){
  const pos=path.point(i),{x,z}=pos,screen=pos.clone().setY(1.75).project(cam)
  if(Math.abs(screen.x)>1.01||screen.y< -1)continue
  for(const y of [-31,-20,-7.5,5.2,35,46]){
    const dx=Math.max(0,Math.abs(x+26.23)-.39),dy=Math.max(0,Math.abs(-z-y)-.81)
    if(Math.hypot(dx,dy)<.36)dists.planter={x,y:-z}
  }
  for(let a=-2;a<=2;a++)for(let k=-2;k<=2;k++)for(const [u,v,key] of points.get((Math.floor(x)+a)*1000+Math.floor(z)+k)||[]){
    const d=Math.hypot(u-x,v-z)
    if(d>(car?1.28:.38))continue
    if(!dists[key]||dists[key].d>d)dists[key]={d:+d.toFixed(3),s:+i.toFixed(1),x:+x.toFixed(1),y:-z.toFixed(1)}
  }
 }
 if(Object.keys(dists).length)issues.push([id,dists])
}

// Check forward kinematics against the paving during each stance, then
// crowd and lane spacing for longer than one circuit of every route.
let nearest=[]
let minSpace=1e6,footError=0,minCars=1e6,minRoadGap=1e6
const seconds=process.argv.includes('--hour')?3600:360
for(let i=0;i<cast.length;i++){
  const step=walkerState(i,0).step
  for(const side of [-1,1]){
    for(let j=0;j<3000;j++){
      const m=j*.002
      const a=footfall(m,step,side),b=footfall(m+.002,step,side)
      if(a.y===.085&&b.y===.085)footError=Math.max(footError,Math.abs(a.z-b.z-.002))
      assert.ok(Math.abs(a.z-b.z)<.008)
    }
  }
}
assert.ok(footError<1e-8)
for(let tick=0;tick<10*seconds;tick++){
  const t=tick/10
  const at=(group,pose)=>group.flatMap(([route],id)=>{
    const state=pose(id,t)
    return state.visible?[{route,p:routes[route].point(state.distance)}]:[]
  })
  const p=at(cast,walkerState),cars=at(traffic,vehicleState)
  for(let i=0;i<p.length;i++)for(let j=0;j<i;j++){const d=p[i].p.distanceTo(p[j].p);if(d<minSpace){minSpace=d;nearest=[t,p[i].route,p[j].route,p[i].p]}}
  for(const {p:foot} of p)for(const {p:driver} of cars)minRoadGap=Math.min(minRoadGap,foot.distanceTo(driver))
  for(let i=0;i<cars.length;i++)for(let j=0;j<i;j++){
    const d=cars[i].p.distanceTo(cars[j].p)
    if(cars[i].route===cars[j].route)assert.ok(d>6.5)
    minCars=Math.min(minCars,d)
  }
}
console.log(JSON.stringify(issues))
console.log({seconds,nearest,minSpace,minCars,minRoadGap,footError})
assert.equal(issues.length,0)
assert.ok(minSpace>.6&&minCars>2.5&&minRoadGap>3.0)

// Recheck the production admission gate, particularly at a change of
// schedule and as the day rolls over. The original full cast bounds the
// minimum spacing of every admitted subset.
const park=createPark('Stott 1249')
for(const key of ['2026-03-08T06:58:00Z','2026-11-01T05:58:00Z','2026-08-07T03:59:00Z','2026-08-06T15:28:00Z',
  '2026-01-16T11:58:00Z','2026-01-17T02:58:00Z']){
  const last=new Map()
  for(let i=0;i<2600;i++){
    const {seconds}=park.sample(Date.parse(key)+100*i)
    for(const [type,group,read] of [['walk',cast,walkerState],['drive',traffic,vehicleState]]){
      for(let j=0;j<group.length;j++){
        const state=read(j,seconds)
        const id=type+j
        if(!state.visible){last.delete(id);continue}
        const admitted=admitTrip(park.admits,type,j,state)
        if(last.has(id))assert.equal(admitted,last.get(id),'flickering trip '+key+' '+id)
        last.set(id,admitted)
      }
    }
  }
}
console.log('Continuity at dispatch, DST and midnight passed')

// Sample scheduled January snowfall at the centre of each shower between
// 8 am and 10 pm. A walker can be on a trip but hidden behind the Farwell.
let samples=0,seen=0
for(const seed of ['Farwell','Griswold','Stott 1249','Detroit']){
  const town=createPark(seed)
  for(let i=1;i<=31;i++){
    const day=town.plan('2026-01-'+String(i).padStart(2,'0'))
    for(const event of day.program){
      const t=(event.start+event.end)/2
      if(event.type!=='shower'||t<=day.noon-4*3600000||t>=day.noon+10*3600000)continue
      const frame=town.sample(t)
      assert.ok(frame.snow>.99)
      samples++
      for(const [id,[key]] of cast.entries()){
        const state=walkerState(id,frame.seconds)
        if(!admitTrip(town.admits,'walk',id,state))continue
        if(visible(routes[key].point(state.distance).setY(1.23),frame.blue))seen++
      }
    }
  }
}
console.log({januaryShowers:samples,meanWalkers:seen/samples})
assert.ok(samples>50&&seen/samples>9,'Winter foot traffic fell too low')
