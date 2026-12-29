// Distances in metres. The northern turn is hidden behind the Bamlet.
// Sidewalks leave the frame on State or pass behind a building before recycling.
import * as T from 'three'
import {cast,regularCount} from './walkers.js'
import { GR } from './city.js'
export {cast}
const here=([x,y])=>new T.Vector3(x,0,-y)
const points=[[38,-66],...GR.slice(0,-1),[-23.9,72.4],[-26.4,75.1],[-30.4,75.95],[-39.2,75],[-68,74.7]].map(here)
const way=new T.CatmullRomCurve3(points)
way.arcLengthDivisions=300*(points.length-1)
const zero=way.getLengths()[6*300]
const length=way.getLength()
function frame(s,w){
  const u=(s+zero)/length
  const p=way.getPointAt(u), d=way.getTangentAt(u)
  p.x+=w*d.z
  p.z-=w*d.x
  return p
}
function route(points){
  const curve=new T.CatmullRomCurve3(points)
  curve.arcLengthDivisions=3000
  const length=curve.getLength()
  return {length,point:m=>curve.getPointAt(Math.max(0,Math.min(1,m/length))),
    direction:m=>curve.getTangentAt(Math.max(0,Math.min(1,m/length)))}
}
function ribbon(w,start,end){
  return Array.from({length:end-start+1},(_,i)=>{
    const s=i+start
    return frame(s,typeof w==='number'?w:w(s))
  })
}
function shops(w){
  const detour=s=>-.19*Math.exp(-((s+7.3)**2)/8)+.21*Math.exp(-((s+26)**2)/8)
  return route([...ribbon(s=>w+detour(s),-30,38),
    ...[[7.55+(-7-w),29.5],[8+(-7-w)*.82,31.34-(-7-w)*.71],[11,33.41-(-7-w)*1.18],[15,35.71-(-7-w)*1.18]].map(here)])
}
const square=[
  [17,-33],[13.5,-28],[8,-24],[4,-20],[1,-14],[-3,-9],[-6,-3],
  [-9,5],[-10.4,12],[-12.6,17.3],[-16.2,21.4],[-18.9,25.5],[-20.8,29.1],
  [-23.9,32.3],[-24,35.5],[-22.9,42],[-21.6,44.6],[-20.2,44.5],[-17.3,41.9]
]
const promenade=[
  [10,-45.1],[-12,-45.5],[-22,-45.8],[-26,-44],[-27.95,-39.5],
  [-28,-29],[-28,-17],[-27.83,-3],[-27.94,13],[-28,26],[-27.93,40],
  [-28.35,52],[-29,62],[-30.2,66.9],[-34,68],[-51,68.2]]
export const routes={
  north:route(ribbon(-1.66,-39,130)),south:route(ribbon(1.69,-39,130)),
  state:route([[8,-51.48],[-35,-51.86],[-79,-52.22],[-105,-52.54],[-110.5,-54],[-113,-59],[-113,-83]].map(here)),
  shops:shops(-7.05),arcade:shops(-7.71),
  square:route([...square.map(here),...ribbon(s=>6.94-.21*Math.exp(-((s+8)**2)/9),-31,55).reverse()]),
  promenade:route(promenade.map(here)),
  stroll:route(promenade.map(([x,y],i)=>here([x+(i>2&&i<14?.71:0),y+(i<4?.79:i>12?.86:0)])))
}
const mod=(a,b)=>a-b*Math.floor(a/b)
export const traffic=[
  ['north',44,0,'#a4b7c0'],['north',12,1,'#842721'],['north',115,0,'#293d56'],
  ['north',158,1,'#ece7d9'],['north',205,0,'#415856'],
  ['south',78,0,'#923e29'],['south',27,1,'#c3b7a6'],['south',137,0,'#536283'],
  ['south',163,1,'#37383d'],['south',201,0,'#f2efdc'],
  ['state',39,0,'#6d807e'],['state',101,1,'#2f3a4a'],['state',190,0,'#e2d9cc']
]
export function vehicleState(id,t){
  const [lane,offset]=traffic[id],sign=lane==='south'?-1:1
  const velocity=lane==='north'?5.44:lane==='state'?6.42:5.13
  const a=t*velocity+1.3*Math.sin(t*.58+sign)-1.3*Math.sin(sign)
  // Spend extra time in each turn. Use distance after easing to spin
  // the wheels so their speed still matches the road.
  const span=lane==='north'?238:lane==='south'?225:233
  const u=mod(offset+sign*a,span)
  // Assign one dispatch time to this entire pass, including its hidden
  // approach. Southbound cars enter at the far end of the same ribbon.
  const entry=(a-sign*u+(sign<0?-routes[lane].length-12:0))/velocity
  const v=Math.min(1,Math.max(0,(u-(lane==='state'?106:118))/37))
  const distance=u-12*v*v*(3-2*v)
  return {distance,entry,sign,travel:sign*distance,visible:distance<routes[lane].length}
}
export function footfall(travel,step,side){
  // Hold the ankle fixed on the pavement for 55% of the gait. Then
  // swing to the next heel strike with zero speed at both endpoints.
  const cycle=2*step,u=mod(travel/cycle+(side>0?.5:0),1)
  const swing=Math.max(0,(u-.55)/.45)
  const lift=Math.sin(Math.PI*swing)
  return {z:cycle*(.275-u+swing*swing*(3-2*swing)),y:.085+lift*lift*(.139-.071*swing),
    pitch:.36*Math.sin(swing*2*Math.PI)*lift,phase:2*Math.PI*u}
}
export function walkerState(id,t){
  const [lane,offset,speed,,,k]=cast[id],path=routes[lane]
  const phase=id===1?0:id===13?8:id===21?20:id
  const travel=Math.abs(speed)*t+.34*(Math.sin(.41*t+phase)-Math.sin(phase))
  const distance=mod(offset+Math.sign(speed)*travel,path.length+8)
  const entry=(travel-Math.sign(speed)*distance+(speed<0?-path.length:0))/Math.abs(speed)
  return {distance,entry,sign:Math.sign(speed),travel,visible:distance<path.length,
    step:(.553+Math.abs(speed)*.083+.023*Math.sin(id*7))*k}
}

// Partners draw once at the lead walker's departure, even if the two
// actors straddle a dispatch or local midnight.
const partners={1:0,13:8,21:20}
export function admitTrip(admits,type,id,state){
  if(!state.visible)return false
  // The unseasoned lighting study uses the original cast.
  if(!admits)return type==='drive'||id<regularCount
  if(type==='drive')return admits(type,id,state.entry)
  const lead=partners[id]??id
  return admits(type,lead,state.entry+(cast[id][1]-cast[lead][1])/cast[id][2])
}
