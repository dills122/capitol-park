import * as T from 'three'
import { atmosphere } from './atmosphere.js'
import { screenPass } from './finishes.js'

// Cycles gives axial camera distance in metres. Test in that same space
// so branches, the monument, parked vehicles and thin poles occlude motion.
const common=`
uniform sampler2D street,sunlight;
float sunlightAt(vec2 x){return texture2D(sunlight,(x*vec2(1.,-1.)+vec2(120.,64.))/vec2(168.,144.)).r;}
uniform float night;
varying vec3 p;
varying float metres;
bool behind(){
 float z=texelFetch(street,ivec2(gl_FragCoord.xy),0).r;
 return metres>z+.11;
}
float pool(vec2 x,vec2 source,float spread){
 vec2 d=(x-source)/spread;
 return 1./(1.+dot(d,d));
}
float lights(vec2 x){
 return pool(x,vec2(22.4,1.6),4.)+pool(x,vec2(14.6,-12.6),4.)
       +pool(x,vec2(3.4,-1.),3.6)+pool(x,vec2(-4.6,-17.),3.6)
       +pool(x,vec2(11.5,14.5),4.)+pool(x,vec2(29.6,14.8),4.)
       +pool(x,vec2(26.,-2.),5.)
       +pool(x,vec2(-25.,13.),5.)+pool(x,vec2(-23.,-30.),4.)
       +pool(x,vec2(-19.,-2.),4.)+pool(x,vec2(-9.,19.),5.)
       +pool(x,vec2(-26.,-13.),4.)+pool(x,vec2(-25.,22.),4.)+pool(x,vec2(-5.,-14.),4.)+pool(x,vec2(9.,26.),5.);
}`
const vertexShader=`
attribute vec3 col;attribute vec4 aux;
varying vec3 p,n,pigment;
varying float metres;
varying vec2 surface;
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  n=transpose(mat3(viewMatrix))*normalMatrix*normal;
  pigment=col;surface=aux.yz;
  vec4 v=viewMatrix*vec4(p,1.);
  metres=-v.z;
  gl_Position=projectionMatrix*v;
}`
const fragmentShader=common+`
varying vec3 n,pigment;
varying vec2 surface;
vec3 glint(vec3 r,vec3 source){
 vec3 d=source-p;
 float a=max(dot(r,d),0.);
 vec3 error=d-r*a;
 float q=1./(1.+dot(error,error)*.52);
 return vec3(1.,.54,.22)*q*q/(1.+dot(d,d)*.011);
}
void main(){
 if(behind()) discard;
 vec3 N=normalize(n);
 vec3 V=normalize(cameraPosition-p);
 if(dot(N,V)<0.)N=-N;
 vec3 R=reflect(-V,N);
 float lit=lights(p.xz);
 vec3 sun=normalize(vec3(.64,1.25,.74));
 float up=clamp(.5+.5*N.y,0.,1.);
 float facing=max(dot(N,sun),0.);
 float warm=max(0.,dot(N,normalize(vec3(.82,.65,.4))));
 float shade=sunlightAt(p.xz);
 vec3 noon=vec3(.245,.292,.395)*(.44+up)+vec3(1.17,1.02,.81)*facing*shade;
 vec3 late=vec3(.064,.086,.151)*(.58+up)+vec3(.92,.52,.235)*lit*(.106+.51*up+.35*warm);
 vec3 c=pigment*mix(noon,late,night);
 if(surface.y>8.5){
   bool glass=surface.y>9.5;
   float fres=pow(1.-max(0.,dot(N,V)),3.);
   float skyline=smoothstep(.31,.69,R.y+.16*sin(8.*R.x+2.*R.z));
   vec3 sky=mix(vec3(.45,.59,.79),vec3(.05,.097,.202),night);
   // Clearcoat reflects the ribbon of light above the arches. Project
   // the reflected ray onto the east frontage, so the glint sweeps across
   // the roof with the car and disappears outside the windows.
   vec2 east=vec2(.885,.465);
   vec2 along=vec2(-.465,.885);
   vec2 delta=p.xz*vec2(1.,-1.)-vec2(19.59,-9.78);
   vec2 r=R.xz*vec2(1.,-1.);
   float towards=dot(r,east);
   float ray=(14.-dot(delta,east))/max(.12,towards);
   float span=dot(delta+ray*r,along);
   float height=p.y+ray*R.y;
   float sash=.5+.5*cos((span+1.)*1.18);
   float bays=(.32+.68*smoothstep(.02,.68,sash))*smoothstep(.24,.64,towards);
   float row=exp(-.052*pow(abs(height-5.3),2.))*(1.-smoothstep(21.,43.,abs(span-7.)));
   float strip=exp(-.86*pow(abs(height-4.12),2.))*(1.-smoothstep(7.,13.,abs(span-6.)));
   c*=glass?mix(.29,.135,night):mix(.73,.42,night);
   c+=vec3(1.,.505,.179)*bays*(row*.39+strip*.76)*night;
   c+=sky*(.022+.978*skyline)*(glass?.133+.32*fres:.069+.175*fres);
   vec3 spec=glint(R,vec3(22.4,5.,1.6))+glint(R,vec3(14.6,5.,-12.6))
     +glint(R,vec3(26.,3.,-2.))+glint(R,vec3(3.4,5.,-1.))+glint(R,vec3(11.5,5.,14.5));
   // Rows of reflected sky break across the windscreen with distance.
   // This stays on the clearcoat, never in the background brush field.
   float sector=smoothstep(-.45,.65,R.y);
   float skyBreak=.5+.5*sin((p.x*.8+p.z*.44)+R.z*2.);
   c+=vec3(.66,.78,.89)*sector*(.37+.63*skyBreak)*(1.-night)*(glass?.105:.039);
   c+=spec*night*(1.5+fres)
     +vec3(.87,.65,.35)*night*pow(max(0.,N.y),8.)*pow(min(1.,lit*.84),3.)*.32+vec3(1.,.84,.61)*pow(max(dot(R,sun),0.),76.)*(1.-night)*shade;
 }
 if(surface.x>0.){
   bool red=pigment.r>pigment.b*1.5;
   c+=mix(red?vec3(.54,.02,.01):vec3(.29),red?vec3(3.,.064,.008):vec3(3.2,2.15,1.26),night);
 }
 c*=.72+.28*smoothstep(.025,.57,p.y);
 c=pow(1.-exp(-max(c,0.)*1.36),vec3(.4545));
 float fog=smoothstep(60.,160.,metres);
 c=mix(c,mix(vec3(.85,.78,.73),vec3(.135,.175,.28),night),.15*fog+.029);
 c=c*vec3(1.045,.986,.933)+vec3(.01,.019,.041);
 gl_FragColor=vec4(c,1.);
}`

// Pools of light lie on the road, in the car's own frame. They can never
// spill onto objects between the road and the camera.
const planeVS=`
varying vec3 p;
varying vec2 at;
varying float metres;
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  at=position.xz;
  vec4 v=viewMatrix*vec4(p,1.);
  metres=-v.z;
  gl_Position=projectionMatrix*v;
}`
const shadeFS=common+`
varying vec2 at;
uniform bool car;
uniform mat4 modelMatrix;
float oval(vec2 q){return exp(-dot(q,q));}
void main(){
 if(behind())discard;
 vec2 a=abs(at);
 float alpha;
 if(car){
   vec2 h=max(vec2(0.),a-vec2(.79,1.87));
   alpha=.67*oval(h/vec2(.31,.51))+.143*oval(h/vec2(.58,.87));
   vec2 shift=vec2(-.59,-.68);
   vec2 projected=at-vec2(dot(modelMatrix[0].xz,shift),dot(modelMatrix[2].xz,shift));
   vec2 edge=max(vec2(0.),abs(projected)-vec2(.83,1.83));
   alpha+=.45*oval(edge/vec2(.22,.41))*(1.-night)*sunlightAt(p.xz);
   alpha+=.32*oval((a-vec2(.85,1.4))/vec2(.23,.39));
 }else{
   alpha=.4*oval(a/vec2(.21,.4))+.15*oval(a/vec2(.34,.66));
   vec2 d=p.xz-(modelMatrix[3].xz);
   d=vec2(-.654*d.x-.756*d.y,.756*d.x-.654*d.y);
   alpha+=.36*oval((d-vec2(.67,0.))/vec2(.72,.178))*(1.-night)*sunlightAt(p.xz);
 }
 gl_FragColor=vec4(.068,.074,.118,min(.88,alpha));
}`
const beamFS=common+`
varying vec2 at;
void main(){
 if(behind())discard;
 float x=abs(at.x),z=at.y;
 float q=max(z-2.29,0.);
 float width=.36+.207*q;
 float off=(x-.626)/width;
 float fog=exp(-off*off-.12*q*q)*smoothstep(1.83,2.82,z);
 float core=exp(-pow(abs(x-.61)*4.,2.)-.68*q*q)*smoothstep(1.96,2.55,z);
 float tail=exp(-pow(abs(x-.635)*4.,2.)-pow(abs(z+2.43)*1.81,2.));
 // The near-side lamp has a short, tapered reflection toward the viewer.
 float wet=exp(-pow(abs(x-1.05)*1.86,2.)-pow(abs(z+2.88)*3.4,2.));
 tail+=wet*.61;
 vec3 light=vec3(1.,.775,.49)*(.55*fog+.49*core)+vec3(.38,.023,.009)*tail;
 gl_FragColor=vec4(light,night*.75);
}`
const haloVS=`
 varying vec2 at;
 varying vec3 p;
 varying float metres;
 void main(){
   p=modelMatrix[3].xyz;
   vec4 centre=viewMatrix*vec4(p,1.);
   metres=-centre.z;
   at=uv*2.-1.;
   centre.xy+=position.xy;
   gl_Position=projectionMatrix*centre;
 }`
const haloFS=common+`
 varying vec2 at;
 uniform bool red;
 void main(){
   if(behind())discard;
   float r=dot(at,at);
   float glow=.25*exp(-6.*r)+.57*exp(-44.*r)+.36*exp(-185.*r);
   vec3 color=red?vec3(1.,.08,.016):vec3(1.,.825,.61);
   gl_FragColor=vec4(color,glow*night);
 }`
export function materials(street,night,sunlight){
 const uniforms={street,night,sunlight:{value:sunlight}}
 const shine=red=>new T.ShaderMaterial({vertexShader:haloVS,fragmentShader:haloFS,
   uniforms:{...uniforms,red:{value:red}},depthWrite:false,transparent:true,
   blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 const ink=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide})
 function decal(fragmentShader,car,add=false){
   return new T.ShaderMaterial({vertexShader:planeVS,fragmentShader,uniforms:{...uniforms,car:{value:car}},
     side:T.DoubleSide,depthWrite:false,transparent:true,blending:add?T.CustomBlending:T.NormalBlending,
     blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
 }
 return {ink,front:shine(false),rear:shine(true),carShade:decal(shadeFS,true),footShade:decal(shadeFS,false),beam:decal(beamFS,true,true)}
}

export function compose(day,evening,layer,other,night,climate){
 // Fine, fixed pigment ridges on the cast. MSAA + a soft gather works in
 // premultiplied colour so bright lamps cannot fringe a moving silhouette.
 return screenPass(`
 uniform sampler2D day,evening,layer,other;
 uniform float night;
 varying vec2 coord;
 uniform mat3 lens;
 uniform bool turned;
 const vec2 pixel=vec2(1./1920.,1./1080.);
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
 ${atmosphere}
 vec4 sampleAt(vec2 p){
   vec4 mainCast=texture2D(layer,p);
   if(night<=0. || night>=1.)return mainCast;
   return mix(mainCast,texture2D(other,p),night);
 }
 void main(){
   vec2 uv=coord,p=gl_FragCoord.xy;
   if(turned){
     vec3 ray=lens*vec3(coord*2.-1.,1.);
     uv=ray.xy/ray.z*.5+.5;
     p=uv*vec2(1920.,1080.);
   }
   vec3 d=texture2D(day,uv).rgb,n=texture2D(evening,uv).rgb;
   vec3 street=sky.w>0.?parkLight(d,n,uv,p):mix(d,n,night);
   vec4 surface=vec4(0.);
   if(sky.w>.5&&sky.y+sky.z>.001){
     surface=ground(uv);
     street=precipitation(street,d,uv,p,surface);
   }
   float fiber=grain(floor(vec2((p.x+.42*p.y)*.21,(p.y-.42*p.x)*.55)));
   vec2 q=uv+pixel*(fiber*.52);
   vec2 a=pixel*vec2(1.24,.41),b=pixel*vec2(-.38,.98);
   vec4 c=sampleAt(q)*.39+(sampleAt(q+a)+sampleAt(q-a))*.156+(sampleAt(q+b)+sampleAt(q-b))*.149;
   c.rgb+=c.a*(.022*grain(p)+.026*fiber);
   vec3 image=street*(1.-c.a)+c.rgb;
   gl_FragColor=vec4(weather(image,p,surface),1.);
 }`,{day:{value:day},evening:{value:evening},layer:{value:layer},other:{value:other},night,...climate})
}
