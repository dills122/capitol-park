import * as T from 'three'
// Each finish works in display colour after exposure. Its output never feeds lighting.
export const finishes=[
  ['park','Park lights'],['oil','Layered oils'],['gouache','Gouache'],
  ['chalk','Soft pastel'],['after','Afterglow'],['print','Detroit print'],['raw','Unfiltered']
]
// Library Street's dry brush map. The sharp base is read once per fixed camera.
// RG stores the pull towards each brush centre, B the paint ridges and A the paper.
function makeGround(paper,W,H){
  const field=new Uint8ClampedArray(W*H*4)
  const luma=new Float32Array(W*H)
  let n=1249
  function rand(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
  for(let p=0;p<luma.length;p++){
    const i=p<<2
    luma[p]=.3*paper[i]+.6*paper[i+1]+.1*paper[i+2]
    field[i]=field[i+1]=field[i+2]=128
    field[i+3]=rand()*255
  }
  const texture=new Float32Array(W*H)
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x
    texture[i]=(luma[i]*4+luma[i-1]+luma[i+1]+luma[i-W]+luma[i+W])*.125
  }
  for(let j=0;j<W*H/21;j++){
    const x=5+Math.floor(rand()*(W-10)),y=5+Math.floor(rand()*(H-10)),p=y*W+x
    const dx=texture[p+3]-texture[p-3],dy=texture[p+W*3]-texture[p-W*3]
    const edge=Math.min(1,Math.hypot(dx,dy)/90)
    const road=y<H*.27
    let angle=edge>.24?Math.atan2(-dx,dy):road?.06:Math.floor(rand()*4)*Math.PI/4-.07
    angle+=(rand()-.5)*(.69-.39*edge)
    const vx=Math.cos(angle),vy=Math.sin(angle)
    const len=(5+rand()*11)*(1-.42*edge),r=(1.9+rand()*3.1)*(1-.34*edge)
    const tone=rand()-.5, bend=(rand()-.5)*.42, phase=rand()*6
    const a=Math.ceil(Math.abs(len*vx)+Math.abs(vy*r)+1),b=Math.ceil(Math.abs(len*vy)+Math.abs(vx*r)+1)
    for(let v=Math.max(-b,-y);v<=b&&v+y<H;v++)for(let u=Math.max(-a,-x);u<=a&&x+u<W;u++){
      const across=(v*vx-u*vy)/r,along=(u*vx+v*vy)/len
      const k=across+along*along*bend
      if(Math.abs(k)>1.08||Math.abs(along)>1.12)continue
      const i=((y+v)*W+x+u)*4
      const fibre=field[i+3]/255
      const lobe=k*k*k*k+along*along*along*along
      if(lobe>1.15+.19*(fibre-.5))continue
      const line=Math.sin(k*r*2.08+phase+.25*along)
      const opacity=.83*Math.min(1,(1.26-lobe)*2.55)*(.93+.07*line)
      const old=1-opacity
      field[i]=field[i]*old+(128-u*7.6)*opacity
      field[i+1]=field[i+1]*old+(128-v*7.6)*opacity
      field[i+2]=field[i+2]*old+(128+tone*135+line*31+29*k)*opacity
    }
  }
  return new Uint8Array(field.buffer)
}


const shader=`
precision highp float;
varying vec2 coord;
uniform sampler2D scene,ground,oil;
uniform vec2 size;
uniform float chalkShare,strength,night;
uniform int style;
vec3 paint(vec2 p){return texture(scene,p/size).rgb;}
vec4 board(vec2 p){return texture(ground,p/size);}
float lum(vec3 c){return dot(c,vec3(.273,.609,.118));}
vec3 vivid(vec3 c,float s){return mix(vec3(lum(c)),c,s);}
float fibers(vec2 p){return board(p).a-.5;}
float pigment(vec2 p){return board(p).b-.5;}
float hot(vec3 c){return smoothstep(.06,.38,c.r-c.b)*smoothstep(.26,.84,c.r);}
vec3 four(vec2 p,float r){
 vec2 v=vec2(r,.41*r);
 return .25*(paint(p+v)+paint(p-v)+paint(p+vec2(v.y,-v.x))+paint(p+vec2(-v.y,v.x)));
}
vec3 halo(vec2 p){
 vec3 glow=vec3(0.);
 vec2 a=vec2(1.,0.);
 for(int i=0;i<14;i++){
   float r=2.8+float(i)*1.18;
   vec3 c=paint(p+a*r);
   glow+=c*(hot(c)*.9+smoothstep(.61,1.,lum(c))*.24);
   a=mat2(-.73737,.67549,-.67549,-.73737)*a;
 }
 return glow/14.;
}
vec3 keepEdge(vec3 origin,vec3 mark,float limit){
 vec3 d=mark-origin;
 return origin+d*inversesqrt(1.+dot(d,d)/(limit*limit));
}
vec3 finish(vec2 p,vec3 base) {
 vec4 f=board(p);
 float grain=f.a-.5,bristle=f.b-.5;
 float tooth=fibers(p*vec2(.67,.8));
 vec2 path=(f.rg-vec2(.502))*33.55;
 // A fine pass at changes of local contrast protects signage in every view.
 float people=.18+.82*smoothstep(.029,.165,abs(lum(base)-lum(four(p,2.6))));
 float vig=smoothstep(.23,.75,length((p/size-.5)*vec2(1.,.87)));
 vec2 shake=vec2(grain, tooth);
 float b=lum(base);
 vec3 near=four(p,1.72);
 vec3 middle=four(p,4.4);
 vec3 wide=four(p,8.8);
 float local=lum(near);
 float grad=lum(near-middle);
 float warm=hot(near);
 vec3 c=base;
 vec3 bloom=halo(p);
 if(chalkShare<1.){
    // Opaque broken colour. Paint further across large planes, less at street level.
    vec2 centre=p+path*(.78-.22*people)+shake*.65;
    vec3 stroke=.62*paint(centre)+.38*four(centre,1.54);
    vec3 chunk=keepEdge(near,stroke,.39-.12*people);
    vec3 coat=mix(near,chunk,.88);
    vec3 drag=paint(p+path*.27);
    c=mix(coat,mix(drag,base,.32),.25+.18*people);
    c=vec3(.026,.035,.039)+c*vec3(1.04,.986,.877);
    c=vivid(c,1.25);
    float y=lum(c);
    c+=mix(vec3(-.032,.012,.021),vec3(.068,.017,.001),smoothstep(.13,.85,y));
    c+=vec3(.045,.037,.021)*warm+vec3(1.,.65,.41)*grad*.24;
    float ridge=pigment(p+vec2(0.,1.3))-bristle;
    c+=(bristle*.228+grain*.031+ridge*.096)*(.44+.87*y);
    c+=bloom*vec3(.21,.18,.12);
    c-=vig*.033;
 }
 if(chalkShare>0.){
    vec3 under=c;
    // Soft chalk catches the tooth of the paper. Lamplight blooms into the blue.
    vec3 fog=mix(middle,wide,.54);
    vec3 chalk=mix(near,paint(p+path*.53+shake*1.37),.57);
    c=mix(mix(chalk,fog,.36),base,.26+.14*people);
    float y=lum(c);
    vec3 shadow=vec3(.10,.124,.253);
    vec3 lavender=vec3(.545,.523,.723);
    vec3 light=vec3(1.,.836,.722);
    vec3 sky=mix(mix(shadow,lavender,smoothstep(.07,.6,y)),light,smoothstep(.45,.9,y));
    c=mix(vivid(c,1.32),sky,.43);
    c+=bloom*vec3(.62,.32,.18)+warm*vec3(.163,.080,-.012);
    float chalkDust=grain*.097+tooth*.073+bristle*.133;
    vec2 diagonal=vec2(.66*p.x+.55*p.y,.78*p.y-.92*p.x)*.72+vec2(5.,330.);
    float scuff=fibers(fract(diagonal/size)*size);
    c+=vec3(.95,.89,1.)*(chalkDust+.064*scuff)*(.68+.69*y);
    c+=vec3(.093,.051,.049)*smoothstep(.09,.25,b-local);
    c+=vec3(.095,.04,.035)*smoothstep(.14,.56,y)*(1.-vig);
    c-=vig*vec3(.065,.054,.037);
    c=mix(clamp(under,0.,1.),clamp(c,0.,1.),chalkShare);
 }
 return clamp(c,0.,1.);
}

vec3 printCut(vec2 p,vec3 src){
  vec4 mark=board(p);
  vec2 delta=(mark.rg-.502)*6.8;
  vec3 sampleColor=.30*src+.70*four(p+delta,1.4);
  float b=lum(sampleColor);
  float edge=max(abs(lum(four(p,3.4))-b),abs(lum(four(p,1.75))-lum(src)));
  float ink=smoothstep(.044,.17,edge);
  float tooth=mark.a-.5;
  float screen=sin(dot(p,vec2(.819,1.18)))*cos(dot(p,vec2(1.18,-.819)));
  float value=b+.041*screen+.044*tooth+.071*(mark.b-.5);
  float red=smoothstep(-.057,.158,sampleColor.r-sampleColor.b);
  vec3 navy=vec3(.038,.106,.155);
  vec3 halfTone=mix(vec3(.18,.373,.451),vec3(.782,.298,.159),red);
  vec3 light=mix(vec3(.64,.755,.716),vec3(1.,.734,.351),red);
  vec3 c=mix(navy,halfTone,smoothstep(.07,.36,value));
  c=mix(c,light,smoothstep(.39,.675,value));
  c=mix(c,vec3(1.,.917,.747),smoothstep(.695,.87,value));
  c=mix(c,sampleColor,.24);
  c=mix(c,navy,ink*(1.-smoothstep(.35,.74,b))*.72);
  return c+.086*tooth+.11*(mark.b-.5);
}
void main(){
  vec2 p=coord*size;
  vec3 src=paint(p);
  vec3 c;
  if(style==5)c=printCut(p,src);
  else if(style==1)c=texture2D(oil,coord).rgb;
  else if(style==0){
    // Broken strokes in the broad planes, crisp arches and silhouettes, and
    // soft chalk in the lit windows. Blend in pigment space, before grain.
    vec3 body=finish(p,src);
    vec3 lay=texture2D(oil,coord).rgb;
    float fine=smoothstep(.025,.179,abs(lum(src)-lum(four(p,2.12))));
    float hotEdge=smoothstep(.59,.96,lum(src));
    vec3 base=mix(body,lay,.56-.235*fine);
    vec3 shift=base+vec3(-.008,.012,.041)*(1.-smoothstep(.1,.56,lum(base)));
    c=mix(shift,src,.038+fine*.20+hotEdge*.15);
    c+=vec3(.069,.026,-.008)*hot(c);
    c+=vec3(.12,.072,.028)*halo(p)*night;
    if(night==0.){
      // Dry, short marks where the eye catches a window rail, a petal
      // or the bright side of a curb. Keep the surrounding paint intact.
      vec2 at=p/size;
      float focus=1.-smoothstep(.24,.6,length((at-vec2(.514,.433))*vec2(1.1,.89)));
      float air=smoothstep(.75,.98,at.y);
      vec3 tip=mix(src,four(p,.86),.28);
      vec3 mid=four(p,2.9);
      vec3 ground=mix(four(p,5.8),four(p,9.1),.45);
      float stroke=lum(tip-mid);
      float contour=lum(mix(tip,mid,.53)-ground);
      float relief=smoothstep(.016,.128,abs(stroke)+.48*abs(contour));
      float pressure=(.61+.39*focus)*(1.-air*.47);
      c=mix(c,tip,(.068+.346*relief)*pressure);
      c+=vec3(.98,.995,1.)*pressure*(.048*tanh(stroke*3.25)+.042*tanh(contour*3.4));
    }
  }else c=finish(p,src);
  gl_FragColor=vec4(mix(src,clamp(c,0.,1.),strength),1.);
}
`
export function screenPass(fragmentShader,uniforms){
  const mat=new T.ShaderMaterial({uniforms,fragmentShader,
    vertexShader:'varying vec2 coord;void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
    depthTest:false,depthWrite:false,blending:T.NoBlending})
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  pass.frustumCulled=false
  return pass
}
export function paper(gl,W,H,P){
  const target=()=>new T.WebGLRenderTarget(W,H,{depthBuffer:false})
  const base=target(), oil=target(),camera=new T.Camera()
  const u={scene:{value:base.texture},oil:{value:oil.texture},ground:{value:null},size:{value:new T.Vector2(W,H)},
    chalkShare:{value:0},style:{value:0},night:{value:0},strength:{value:1}}
  const pass=screenPass(shader,u)
  let registration,hasOil=false
  return {
    base,
    register(id){
      if(registration!==id){
        u.ground.value?.dispose()
        u.ground.value=null
        registration=id
      }
      hasOil=false
    },
    draw(style,amount,night,view){
      const index=finishes.findIndex(k=>k[0]===style)
      if(index<0||index>5)throw Error('Unknown paint style '+style)
      if(!u.ground.value){
        const image=new Uint8Array(W*H*4)
        gl.readRenderTargetPixels(base,0,0,W,H,image)
        const tex=new T.DataTexture(makeGround(image,W,H),W,H)
        tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true
        u.ground.value=tex
      }
      if(index<=1&&!hasOil){
        P.finish='layered'
        P.u.uNight.value=night
        P.draw(view,oil,0)
        hasOil=true
      }
      u.style.value=index
      u.night.value=night
      u.strength.value=amount
      u.chalkShare.value=style==='chalk'?1:style==='gouache'?0:
        style==='park'?.14+.32*night:.18+.42*night
      gl.setRenderTarget(null)
      gl.render(pass,camera)
    }
  }
}
