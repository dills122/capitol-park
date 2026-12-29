// A build-time snow relief for the locked camera. All distances are metres.
// Work in the same coordinates as the road curves and the two depth renders.
// The browser only samples coverage and shaded relief, once per light state.
import {readFileSync} from 'node:fs'
import {inflateSync,deflateSync} from 'node:zlib'
import {CatmullRomCurve3,Vector3} from 'three'
import {GR,GRAND_RIVER} from '../city.js'
import {routes} from '../routes.js'
import {stottCamera} from '../surfaces.js'

const w=1920,h=1080,N=w*h
const sat=x=>Math.max(0,Math.min(1,x))
function ramp(a,b,x){
  const t=sat((x-a)/(b-a))
  return t*t*(3-2*t)
}
function bell(x){return Math.exp(-x*x)}
function hash(x,y){
  let a=Math.imul(x,0x53a93f17)^Math.imul(y,0x67b3db15)
  a=Math.imul(a^(a>>>15),0x2c1b3c6d)
  return ((a^(a>>>12))>>>0)/4294967296-.5
}
function noise(x,y){
  const ix=Math.floor(x),iy=Math.floor(y)
  const u=ramp(0,1,x-ix),v=ramp(0,1,y-iy)
  return (1-v)*((1-u)*hash(ix,iy)+u*hash(ix+1,iy))
      +v*((1-u)*hash(ix,iy+1)+u*hash(ix+1,iy+1))
}

// Distance to the edge of each shovelled walk, the two car lanes and
// the impressions of alternating steps just off the well-used centre.
const width=1920,height=1710
function grid(){
  const empty=()=>new Float32Array(width*height).fill(9)
  const walk=empty(),wheels=empty(),steps=empty()
  function mark(field,x,z,radius,reach){
    const u=(x+134)*10,v=(z+96)*10
    const r=Math.ceil((radius+reach)*10)
    for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(height-1,v+r);j++){
      const dz=(j-v)**2
      for(let i=Math.max(0,Math.ceil(u-r));i<=Math.min(width-1,u+r);i++){
        const k=j*width+i,d=Math.sqrt(dz+(i-u)**2)*.1-radius
        if(d<field[k])field[k]=d
      }
    }
  }
  for(const [key,r] of [['north',0],['south',0],['state',0],['square',1.22],['promenade',1.45],['shops',1.23]]){
    const path=routes[key]
    for(let m=0;m<=path.length;m+=.105){
      const p=path.point(m)
      mark(r?walk:wheels,p.x,p.z,r,r?2.15:5.6)
    }
    if(!r)continue
    for(const side of [-1,1]){
      let n=0
      for(let m=1;m<path.length;m+=.635+.14*hash(n,2)){
        const a=path.point(m),d=path.direction(m)
        const offset=side*(r+.09+.25*Math.sin(m*.47+side)+.11*(n%2?1:-1))
        const x=a.x+offset*d.z,z=a.z-offset*d.x
        if(hash(n++,side)<-.25||Math.sin(m*.68+side*3)<-.19)continue
        mark(steps,x,z,.085,.22)
        mark(steps,x+.125*d.x,z+.125*d.z,.077,.22)
      }
    }
  }
  // The moving traffic turns west. The plough also rounds the other
  // corner onto Grand River, leaving the continuation of Griswold snowy.
  // The building on the right hides the rest of the bend.
  const east=new CatmullRomCurve3([
    GR[6],GR[7],[-22.85,71.4],[-22.95,74.7],[-21.23,77.9],
    ...GRAND_RIVER.slice(4,6)
  ].map(([x,north])=>new Vector3(x,0,-north)))
  const length=east.getLength()
  for(let m=0;m<length;m+=.1){
    const p=east.getPointAt(m/length),d=east.getTangentAt(m/length)
    for(const side of [-1.67,1.67])mark(wheels,p.x+side*d.z,p.z-side*d.x,0,5.6)
  }

  // Cross-paths between entrances and the central walk, on the plaza
  // side of the planting beds. Preserve small islands of untouched snow.
  function link(points,r){
    for(let k=1;k<points.length;k++){
      const [x,z]=points[k-1],[xx,zz]=points[k]
      const count=Math.ceil(Math.hypot(xx-x,zz-z)*9)
      for(let j=0;j<=count;j++)mark(walk,x+(xx-x)*j/count,z+(zz-z)*j/count,r,2.2)
    }
  }
  link([[-28,11],[-20,12],[-12,15],[-5,15],[3,17],[12,18]],.82)
  link([[-28,-6],[-20,-5],[-12,-4],[-4,-2],[4,-1]],.69)
  // Shovel the full pedestrian width, including the second row of
  // walkers, storefront approaches and the stretch past the red awnings.
  link([[-110,46],[-28,46],[12,45]],1.54)
  link([[-110,60.4],[-30.1,59.6],[-29.9,74]],1.32)
  link([[-20.6,74],[-20.6,59.6],[8,59.5]],1.32)
  link([[-31,46],[-31,9],[-31.26,-10],[-31,-62],[-34,-67]],2.46)
  for(const z of [41,29,16,4,-14,-27,-37,-53])link([[-34.6,z],[-31,z]],1.12)
  link([[33,30],[29.4,10],[24.26,0],[12.6,-22],[-6.55,-58],[-10.95,-66]],1.78)
  link([[33,10],[27.32,0],[11,-31],[5.45,-42],[-1,-54]],1.73)
  link([[13,-33],[20,-37]],1.37)
  link([[-10.95,-66],[-13.15,-73],[-6.6,-76]],1.33)
  link([[-35,-67],[-73,-66.9]],1.36)
  return {walk,wheels,steps}
}

function ground(x,z,paths,broad,small,crust){
  const u=Math.round((x+134)*10),v=Math.round((z+96)*10)
  if(u<0||v<0||u>=width||v>=height)return [.83,.50,.14]
  const i=v*width+u
  const {walk,wheels,steps}=paths
  const rim=.23*small+.09*crust
  const lane=wheels[i]+.14*small
  const road=ramp(3.55,2.34,lane)
  const edge=walk[i]+rim+.20*broad
  const swept=ramp(.24,-.19,edge)
  const toe=ramp(.099,-.032,steps[i])
  const ridge=bell((edge-.29)/.33)*(.78+.35*small)
  const berm=bell((lane-3.55+rim)/.66)
  const tread=bell((lane-.78)/.34)
  // The last pass leaves small broken windrows between parked cars and
  // the east sidewalk. Let them peter out before the corner crossing.
  const curb=x>14.44+.526*z?ramp(-66,-57,z)*ramp(16,10,z)
      *bell((lane-4.41+.27*small+.13*crust)/.36)*sat(.68+broad+.48*small):0
  // Salt-darkened slush on travelled pavement, brushed thin on the walks.
  // Piled rims remain brighter and cast a shallow shadow on the cut side.
  const thaw=sat(.36+.44*broad+.37*small+.19*crust)
  // A little salt and slush at the blade edge, bare paving in the middle.
  const cleared=swept*(.84+.15*thaw-.19*bell((edge+.18)/.22))
  const wet=sat(Math.max(road*(.61+.26*tread+.21*thaw),cleared)+toe*.16*(1-swept))
  const cover=sat(.992-.98*wet+.047*crust+.04*ridge+.66*curb)
  const pack=Math.max(swept,.96*road)
  const thickness=(.149+.05*broad+.023*small)*(1-pack)+.015
             +.18*ridge+.218*berm+.13*curb+.018*crust-.019*toe-.018*tread
  const light=.58+.145*broad+.067*small+.035*crust-.19*pack
             +.10*ridge-.1*toe-.105*bell((edge+.17)/.17)
  return [cover,light,thickness]
}

function geometry(file,camera){
  const bytes=inflateSync(readFileSync(file))
  if(bytes.length!==N*2)throw Error('Incorrect depth size')
  const cm=new Int16Array(bytes.buffer,bytes.byteOffset,N)
  const z=new Float32Array(N),elevation=new Float32Array(N)
  const a=camera.matrixWorld.elements
  const scale=2*Math.tan(camera.fov*Math.PI/360)/h
  for(let y=0,i=0;y<h;y++){
    let depth=0
    const up=a[5]*(y+.5-h/2)*scale-a[9]
    for(let x=0;x<w;x++,i++){
      depth+=cm[i]
      z[i]=depth*.01
      elevation[i]=camera.position.y+up*z[i]
    }
  }
  return {a,scale,z,elevation}
}

// Search the near field for upstands and the empty space beyond a roof.
// A leeward bank forms against the upstand, with a narrow contact shadow.
// Exposed lips stay highlighted and the wind scours around taller housings.
function roof(i,step,elevation,broad,small,crust){
  const y=elevation[i]
  let wall=4,lip=4,shade=0
  const directions=[1,-1,w,-w]
  for(let k=0;k<4;k++){
    const stride=directions[k]
    const spacing=step*(k>1?1.62:1)
    for(let s=1;s*spacing<3.2;s+=Math.max(1,Math.floor(s*.38))){
      if(k<2&&(i%w<s||i%w>=w-s))break
      const j=i+stride*s
      if(j<0||j>=N)break
      const dy=elevation[j]-y,d=s*spacing
      if(dy>.13){
        if(dy<4.3){
          wall=Math.min(wall,d)
          shade=Math.max(shade,(k===1||k===2?.39:.19)*sat(dy/(d+.06))*Math.exp(-1.72*d))
        }
        break
      }
      if(dy<-.18){lip=Math.min(lip,d);break}
    }
  }
  const drift=bell((wall-.46-.34*small)/(.64+.35*broad))
  const crest=bell((lip-.21)/.27)
  const scour=bell((wall-.18)/.28)
  const streak=noise(i%w*.044,Math.floor(i/w)*.38)
  return [
    sat(.98-.30*scour-.18*ramp(.08,.55,-broad-small*.25)+.035*crust),
    .62+.19*broad+.079*small+.042*crust+.048*streak+crest*.14+drift*.046-shade,
    .165+.103*broad+.03*small+.013*crust+.18*drift+.052*crest-.068*scour
  ]
}

// Snow settles into a low bank beside curbs, planters and parked cars.
// Only count nearby objects, never a high canopy or the nearer tower.
function shelter(i,step,elevation){
  let occlusion=0
  for(const stride of [1,-1,w,-w]){
    const spacing=step*(Math.abs(stride)===w?1.46:1)
    for(let s=1;s*spacing<1.12;s+=2){
      const j=i+stride*s
      if(j<0||j>=N||Math.abs(i%w-j%w)>s)break
      const dy=elevation[j]-elevation[i]
      if(dy<.12||dy>2.3)continue
      occlusion+=ramp(1.12,0,s*spacing)*ramp(.09,.35,dy)
      break
    }
  }
  return sat(occlusion*.76)
}

function bake(file,paths,output,channel){
  const camera=stottCamera()
  const {a,scale,z,elevation}=geometry(file,camera)
  const cover=new Float32Array(N),light=new Float32Array(N),relief=new Float32Array(N)
  for(let i=0;i<N;i++){
    const y=elevation[i],floor=y<.26
    if(!floor&&y<5)continue
    // Test both axes. A vertical wall, the face of a mechanical unit,
    // or an occlusion boundary must not become a sheet of white.
    const step=z[i]*scale
    if(!floor){
      if(z[i]>289||step<=0)continue
      // The depth plates are quantised to centimetres. Test over at least
      // 3 cm so the nearest brick wall still has a measurable slope.
      const r=Math.ceil(.03/step),row=r*w
      const x=i%w
      if(i<row||i>=N-row||x<r||x>=w-r)continue
      const dy=Math.min(Math.abs(elevation[i+row]-y),Math.abs(elevation[i-row]-y))
      const dx=Math.min(Math.abs(elevation[i+r]-y),Math.abs(elevation[i-r]-y))
      const tolerance=.17*r*step+.008
      if(dy>.078||dx>.078)continue
      // Snow buries thin roof seams. Bridge a shallow joint only if
      // the rest of the roof continues at the same height on both sides.
      if(dx>=tolerance&&Math.abs(elevation[i+r]-elevation[i-r])>=tolerance)continue
      if(dy>=tolerance&&Math.abs(elevation[i+row]-elevation[i-row])>=tolerance)continue
    }
    const u=(i%w+.5-w*.5)*scale,v=(Math.floor(i/w)+.5-h*.5)*scale
    const x=camera.position.x+z[i]*(a[0]*u+a[4]*v-a[8])
    const south=camera.position.z+z[i]*(a[2]*u+a[6]*v-a[10])
    const along=x+.37*south,across=south-.37*x
    const broad=noise(along*.16,across*.48),small=noise(along*1.19,across*1.7)
    const crust=noise(along*3.8,across*4.9)
    const field=floor?ground(x,south,paths,broad,small,crust):roof(i,step,elevation,broad,small,crust)
    const bank=floor?shelter(i,step,elevation):0
    cover[i]=sat(field[0]+.08*bank)
    light[i]=field[1]-.26*bank
    relief[i]=field[2]+.12*bank
  }
  // Shade the slopes in grazing light. Don't take a derivative across
  // a silhouette or let a wall/branch borrow snow from behind it.
  for(let i=0;i<N;i++){
    if(!cover[i])continue
    const s=z[i]*scale,r=Math.max(1,Math.round(.145/s))
    const height=j=>cover[j]&&Math.abs(elevation[j]-elevation[i])<.16
        &&Math.abs(j%w-i%w)<=r?relief[j]:relief[i]
    const tilt=(height(i+r)-height(i-r)+.48*(height(i-w*r)-height(i+w*r)))/(2*r*s)
    const value=sat(light[i]+.41*Math.tanh(1.9*tilt))
    output[4*i+channel]=Math.round(cover[i]*63)*4
    output[4*i+channel+1]=Math.round(value*63)*4
  }
}
export function bakeSnow(){
  const data=new Uint8Array(N*4),paths=grid()
  bake('window/day-depth.bin',paths,data,0)
  bake('window/night-depth.bin',paths,data,2)
  return deflateSync(data)
}
