// A single arc over the light court, banking south along the park. Metres
// in the same camera, light and depth field as the rest of the cast.
import * as T from 'three'
import {Geo} from './geo.js'

const path=new T.CatmullRomCurve3([
  [-84,76,-38],[-60,51,-27],[-38,40,-20],[-17,33,-19],[-4,28,-10],
  [2,25,5],[1,22,23],[-5,22,42],[-25,25,70]
].map(p=>new T.Vector3(...p)))
path.arcLengthDivisions=720
function pigeon(i,mat,scene){
  const bird=new T.Group()
  scene.add(bird)
  const pale=i===2||i===7
  const feather=pale?'#e9e2cf':'#88949f'
  const tip=pale?'#a2a29d':'#343642'
  const body=new Geo()
  body.ball([0,0,0],[.069,.073,.169],feather)
  body.ball([0,.037,.123],[.052,.068,.078],pale?feather:'#48535e')
  body.ball([0,.068,.173],.042,pale?feather:'#474453')
  body.tube([0,.064,.209],[0,.054,.24],.012,.003,'#7b5852',5)
  body.quad([-.036,0,-.08],[-.075,.008,-.226],[.075,.008,-.226],[.036,0,-.08],[0,1,0],tip)
  bird.add(body.mesh(mat))
  const wings=[-1,1].map(side=>{
    const root=new T.Group()
    root.position.set(side*.037,.026,.044)
    const arm=new Geo(),hand=new Geo()
    arm.quad([0,0,.052],[side*.142,0,.077],[side*.163,0,-.089],[0,0,-.139],[0,1,0],feather)
    hand.quad([0,0,.077],[side*.118,0,.041],[side*.11,0,-.075],[0,0,-.089],[0,1,0],feather)
    for(let j=0;j<5;j++){
      const x=side*(.208-.012*j),z=-.008-.024*j
      hand.quad([side*.078,0,.05-.025*j],[x,0,z],[x-.013*side,0,z-.025],[side*.078,0,.018-.025*j],[0,1,0],tip)
    }
    const primaries=hand.mesh(mat)
    primaries.position.x=side*.143
    root.add(arm.mesh(mat),primaries)
    bird.add(root)
    return {side,root,primaries}
  })
  return flight=>{
    bird.visible=!!flight&&i<flight.count
    if(!bird.visible)return
    const age=flight.age-.113*i
    const u=Math.min(1,Math.max(0,age/15))
    const point=path.getPointAt(u),tangent=path.getTangentAt(u)
    const bank= Math.exp(-((u-.56)**2)/.016)
    const gap=(i%2?-1:1)*(.8+.42*i)+.49*Math.sin(age+i)
    point.x+=gap*tangent.z
    point.z-=gap*tangent.x
    point.y+=1.25*Math.sin(i*1.84)+.72*Math.sin(.72*age+flight.turn+i)
    bird.position.copy(point)
    bird.lookAt(point.add(tangent))
    bird.rotateZ(-.47*bank+.12*Math.sin(age+i))
    const phase=age*(31+.39*i)+i*3+flight.turn*6
    const flap=T.MathUtils.smoothstep(Math.cos(age*1.91+i*.6),-.62,.43)*(1-.84*bank)
    for(const {side,root,primaries} of wings){
      root.rotation.z=side*(.16+.88*flap*Math.sin(phase))
      primaries.rotation.z=side*(-.09+.43*flap*Math.sin(phase-.88))
      primaries.rotation.y=side*(.13+.32*flap*Math.max(0,Math.cos(phase)))
    }
  }
}
export function flock(scene,mat){
  const birds=Array.from({length:9},(_,i)=>pigeon(i,mat,scene))
  return flight=>{for(const update of birds)update(flight)}
}
