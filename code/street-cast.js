import * as T from 'three'
import { Geo,stand } from './geo.js'
import { motorcar,portrait,jacket } from './contours.js'
import { routes,traffic,cast,vehicleState,walkerState,footfall,admitTrip } from './routes.js'
const local=(x,y,z)=>[x,y,z]
const solid=[2,0,0,0]
const down=new T.Vector3(0,-1,0)
const vector=new T.Vector3()
function mesh(g,mat,parent){
  const m=g.mesh(mat)
  parent.add(m)
  return m
}
function patch(parent,w,l,mat,order){
  const m=new T.Mesh(new T.PlaneGeometry(w,l).rotateX(-Math.PI/2),mat)
  m.renderOrder=order
  m.position.y=.002
  parent.add(m)
  return m
}
function place(root,path,state,h){
  const {sign,distance,visible}=state
  root.visible=visible
  if(!visible)return false
  const v=path.direction(distance)
  root.position.copy(path.point(distance))
  root.position.y=h
  root.rotation.y=Math.atan2(sign*v.x,sign*v.z)
  return true
}
function driver(id,mat,parent){
  const [lane,,suv,color]=traffic[id]
  const g=new Geo(),spokes=[]
  motorcar(g,stand(0,0,-Math.PI/2),{suv,on:true,spokes},color,'motor-'+id)
  // Lamp glass with a broader reflector behind the running-light strip.
  const d=suv?.114:0
  for(const side of [-1,1]){
    g.ball([side*.597,.627+d,2.308],[.094,.041,.031],'#fff3df',[2,2.3,0,0])
    g.ball([side*.578,.69+d,-2.349],[.123,.035,.024],'#ef2b16',[2,1.6,0,0])
  }
  const body=new T.Group()
  parent.add(body)
  const wheels=mesh(g,mat.ink,body).geometry
  const pos=wheels.attributes.position
  const home=pos.array.slice()
  patch(body,3.9,7.8,mat.carShade,1)
  patch(body,8,20,mat.beam,2)
  for(const side of [-1,1]){
    for(const front of [false,true]){
      const m=new T.Mesh(new T.PlaneGeometry(front?1.13:.8,front?1.02:.74),front?mat.front:mat.rear)
      m.position.set(side*.6,(front?.635:.695)+d,front?2.355:-2.386)
      m.renderOrder=3
      body.add(m)
    }
  }
  return (t,admits)=>{
    const state=vehicleState(id,t)
    state.visible=admitTrip(admits,'drive',id,state)
    if(!place(body,routes[lane],state,.012))return
    const angle=state.travel/.337, c=Math.cos(angle),s=Math.sin(angle)
    for(const {start,end,z} of spokes){
      for(let v=start;v<end;v++){
        const h=home[3*v+1]-.359, q=home[3*v+2]-z
        pos.setY(v,.359+c*h-s*q)
        pos.setZ(v,z+s*h+c*q)
      }
      pos.addUpdateRange(3*start,(end-start)*3)
    }
    pos.needsUpdate=true
  }
}
function pedestrian(id,mat,parent){
  const [lane,,,,,k,accessory]=cast[id]
  const top=cast[id][3],trousers=cast[id][4]
  const skin=['#cd8f64','#885336','#704437','#cca985','#633f32','#cd986b'][id%6]
  const hair=['#4c3023','#211e21','#251d1b','#603420','#745748'][id%5]
  const shoes=id%3===0?'#d6c7ad':'#261e1c'
  const model=new T.Group(),g=new Geo()
  model.scale.setScalar(k)
  parent.add(model)
  const long=accessory==='long'
  jacket(g,local,0,.035,top)
  portrait(g,local,1,'passer'+id,.754,.073,skin,hair,top,{long})
  if(accessory==='cap'){
    g.ball([0,.835,.065],[.113,.073,.137],'#db9444')
    g.ball([0,.816,.169],[.102,.015,.108],'#c8893b')
  }
  if(accessory==='pack'){
    const bag=id%2?'#714932':'#9d4831'
    g.ball([0,.306,-.143],[.183,.229,.114],bag)
    g.ball([0,.24,-.226],[.145,.12,.063],bag)
    for(const a of [-.126,.126])g.tube([a,.56,.1],[a,.594,-.121],.026,.018,bag)
  }
  if(accessory==='satchel'){
    g.tube([-.15,.536,.093],[.199,.088,.11],.017,.019,'#73411d')
    g.ball([.194,.068,.024],[.07,.151,.158],'#90532a')
  }
  const torso=mesh(g,mat.ink,model)
  // Put the winter silhouette on the same moving torso. Capture the
  // ordinary geometry first so the warm-weather study stays unchanged.
  const light=torso.geometry
  const wool=['#d78b35','#eddfb9','#902f2b','#ddc5a6','#2a4963','#bf4c35'][id%6]
  const hem=long?.23:.095
  jacket(g,(x,y,z)=>[x*1.19,y*(1+hem/.61)-hem,z*1.22],0,.035,top)
  g.ball([0,.602,.043],[.19,.094,.16],wool)
  if(id%2)g.tube([-.051,.6,.156],[-.108,.297,.209],.059,.045,wool)
  if(accessory!=='cap'){
    const knit=id%3===1?top:wool
    g.ball([0,.824,.056],[.127,.117,.149],knit)
    g.ball([0,.797,.063],[.136,.051,.154],knit)
  }
  const coat=g.mesh(mat.ink).geometry
  let bundled=false
  const shadow=patch(model,3.3,3.5,mat.footShade,1)
  function part(r0,r1,color,hand=false){
    const g=new Geo()
    g.tube([0,0,0],[0,-1,0],r0,r1,color,9,solid)
    g.ball([0,0,0],[r0,r0*2.32,r0],color)
    if(hand)g.ball([0,-1.07,0],[.044,.251,.041],skin)
    const ob=mesh(g,mat.ink,model)
    const ordinary=ob.geometry
    if(hand){
      g.tube([0,0,0],[0,-1,0],.073,.064,top,9,solid)
      g.ball([0,-1.07,0],[.059,.288,.058],'#393440')
    }
    const sleeve=hand?g.mesh(mat.ink).geometry:ordinary
    return (x,y,z,X,Y,Z)=>{
      if(hand)ob.geometry=bundled?sleeve:ordinary
      ob.position.set(x,y,z)
      vector.set(X-x,Y-y,Z-z)
      ob.scale.y=vector.length()
      ob.quaternion.setFromUnitVectors(down,vector.normalize())
    }
  }
  const limbs=[-1,1].map(side=>{
    const g=new Geo()
    g.ball([0,-.027,.056],[.067,.055,.145],shoes,solid,10)
    return {side,shoe:mesh(g,mat.ink,model),thigh:part(.092,.069,trousers),
      shin:part(.07,.047,trousers),sleeve:part(.073,.057,top),forearm:part(.055,.036,id%3?top:skin,true)}
  })
  return (t,admits,winter)=>{
    const state=walkerState(id,t)
    state.visible=admitTrip(admits,'walk',id,state)
    if(!place(model,routes[lane],state,lane==='shops'||lane==='arcade'?.009:.021))return
    bundled=winter>.38+.037*(id%10)
    torso.geometry=bundled?coat:light
    const dist=state.travel/k+id*.227,step=state.step/k
    const phase=dist*Math.PI/step
    const hips=.896-.029*Math.cos(phase*2-.24)
    const sway=.03*Math.sin(phase-.22)
    torso.position.set(sway,hips,0)
    torso.rotation.y=.115*Math.cos(phase)
    torso.rotation.z=.031*Math.sin(phase)
    shadow.position.x=sway
    for(const {side,shoe,thigh,shin,sleeve,forearm} of limbs){
      const foot=footfall(dist,step,side)
      const x=side*.091,fx=side*.086,ax=x+sway
      const {y,z}=foot
      // Two equal leg segments meet at the forward intersection of the
      // hip and ankle circles. Travel in metres drives the stride.
      const dy=hips-y,L=Math.hypot(dy,z)
      const bend=Math.sqrt(Math.max(.00005,.447**2-L*L*.25))/L
      const ky=(hips+y)*.5+z*bend,kz=z*.5+dy*bend
      const kx=(fx+ax)*.5
      thigh(ax,hips,0,kx,ky,kz)
      shin(kx,ky,kz,fx,y,z)
      shoe.position.set(fx,y,z)
      shoe.rotation.x=foot.pitch
      const swing=-Math.cos(foot.phase-.11)*.365
      const sx=side*.207+sway,ex=side*.249+sway,ey=hips+.525-.302*Math.cos(swing)
      const ez=.012+.302*Math.sin(swing)
      sleeve(sx,hips+.523,.018-.021*side*Math.cos(phase),ex,ey,ez)
      const reach=swing+.37+.035*Math.sin(phase)
      forearm(ex,ey,ez,side*.233+sway,ey-.257*Math.cos(reach),ez+.257*Math.sin(reach))
    }
  }
}
export function streetCast(scene,materials){
  const drivers=traffic.map((_,i)=>driver(i,materials,scene))
  const walkers=cast.map((_,i)=>pedestrian(i,materials,scene))
  return (t,admits,winter=0)=>{
    for(const move of drivers)move(t,admits)
    for(const move of walkers)move(t,admits,winter)
  }
}
