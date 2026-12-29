// The two painted canvases stay fixed. A low-frequency field delays the
// illumination of different blocks without reshuffling any brush marks.
export const atmosphere=`
 uniform vec4 sun,season,sky;
 uniform float elapsed;
 float hash(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float blocks(vec2 p){
   vec2 i=floor(p),f=smoothstep(vec2(.25),vec2(.75),fract(p));
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
              mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
 }
 vec3 parkLight(vec3 dayInk,vec3 nightInk,vec2 uv,vec2 p){
   float dawn=sun.x, gold=sun.y, closing=sun.z;
   float fall=season.x, frost=season.y;
   float rain=sky.y, snow=sky.z, grey=sky.x;
   float height=smoothstep(.16,1.,uv.y);
   float room=blocks((p+vec2(.0,.17)*abs(p.x-920.))/vec2(63.,31.)+sun.w);
   float glow=smoothstep(.13,.47,nightInk.r-.42*nightInk.b)*smoothstep(.16,.55,nightInk.g);
   // Lamps come up before the buildings go dark. Some rooms keep a
   // late light. The Farwell cornice and plaza lamps stay lit all night.
   float upper=smoothstep(.45,.69,uv.y);
   float shop=1.-smoothstep(.045,.13,abs(uv.y-.47));
   float lamps=smoothstep(.08+.38*room,.69+.29*room,night);
   float dim=closing*(.5*upper+.29*shop)*smoothstep(.38,.78,room);
   vec3 dark=nightInk*(1.-dim*glow);
   vec3 paint=mix(dayInk,dark,mix(night,lamps,glow));
   float leaf=smoothstep(.012,.078,dayInk.g-dayInk.r)
             *smoothstep(.018,.12,dayInk.g-dayInk.b)*(1.-night);
   paint+=leaf*(fall*vec3(.223,.002,-.023)+frost*vec3(.083,-.018,.037));
   paint=mix(paint,paint*vec3(.961,.99,1.042)+vec3(.008,.01,.016),frost*(1.-night));
   float haze=height*height;
   // Cool shadows, warm stone at sundown, a softer rose morning in the east.
   float lit=smoothstep(.12,.72,dayInk.r)*(1.-.55*night);
   float west=1.-.58*uv.x;
   paint+=gold*(vec3(.168,.062,-.022)*lit*(.56+west)+vec3(.089,.023,.04)*haze*west);
   paint+=dawn*(vec3(.109,.025,.022)*lit+vec3(.101,.027,.052)*haze*(.29+uv.x));
   paint+=vec3(.013,-.019,-.006)*(gold+dawn)*(1.-lit);
   float wet=rain+snow;
   float gloom=grey*.1+wet*.097;
   paint=mix(paint,paint*vec3(.84,.91,.991)+vec3(.029,.035,.041)*height,grey*.46+wet*.45);
   paint*=1.-gloom*(1.-.87*night);
   paint+=vec3(.042,.044,.05)*haze*wet;

   return paint;
 }
 uniform sampler2D daySurface,nightSurface,snowField;
 uniform vec2 wind;
 vec4 surfaceAt(vec2 u){
   vec4 a=texture2D(daySurface,u),b=texture2D(nightSurface,u);
   return mix(a,b,night);
 }
 vec4 ground(vec2 u){
   // Break the precise depth edge into the neighbouring paint.
   vec2 r=vec2(1.65,1.1)*pixel;
   return .36*surfaceAt(u)+.16*(surfaceAt(u+r)+surfaceAt(u-r)
            +surfaceAt(u+vec2(-r.x,r.y))+surfaceAt(u+vec2(r.x,-r.y)));
 }
 vec3 reflected(vec2 u,vec2 p){
   // Stretch the bright band of windows and lamps towards the viewer.
   // The small facets in each puddle stay still as the light changes.
   float broken=blocks(p/vec2(14.,3.5));
   vec2 base=u+pixel*vec2(6.*(broken-.5),broken*4.);
   vec3 shine=vec3(0.);
   for(int i=1;i<=7;i++){
     float t=float(i);
     vec3 light=texture2D(evening,base+pixel*vec2(0.,t*(2.+.59*t))).rgb;
     shine+=max(light-vec3(.238,.218,.235),vec3(0.))*(1.-.073*t);
   }
   return shine*(.084+.158*broken);
 }
 vec3 precipitation(vec3 ink,vec3 original,vec2 u,vec2 p,vec4 surface){
   float rain=sky.y,snow=sky.z,storm=season.z,farther=surface.b;
   float grainy=blocks(p/vec2(16.,9.));
   float softness=smoothstep(.05,.82,farther);
   if(rain>.001){
     float wet=surface.g*rain;
     ink*=1.-wet*.135;
     ink+=wet*mix(vec3(.034,.054,.081)*(.44+grainy),vec3(.021,.030,.043),night);
     ink+=wet*night*reflected(u,p);
     vec3 mist=mix(vec3(.60,.655,.73),vec3(.208,.29,.386),night);
     ink=mix(ink,mist,rain*(.025+.39*softness*softness));
   }
   if(snow>.001){
     float banked=blocks(p/vec2(43.,24.));
     float value=dot(original,vec3(.29,.59,.12));
     float leaf=surface.a;
     float crest=smoothstep(.12,.50,value);
     float load=surface.r*(.76+.18*banked+.09*grainy);
     load=mix(load,load*(.49+1.17*crest)+.15*grainy,leaf);
     // Retain the cast shadows in the snow, and the amber pools of the
     // original lamps at night. Bright windows stay warm behind the veil.
     float lamp=smoothstep(.06,.34,ink.r-ink.b*.64);
     vec3 ice=mix(vec3(.67,.747,.83),vec3(.96,.953,.92),smoothstep(.11,.76,value));
     vec3 dusk=vec3(.336,.435,.56)+ink*.34+vec3(.21,.12,.03)*lamp;
     vec3 powder=mix(ice,dusk,night);
     // Keep the original dusting on the leaves and planted beds.
     // Solid snow is lit independently from the masonry beneath it.
     float beds=(1.-smoothstep(.26,.46,surface.g))*smoothstep(.08,.38,surface.r)
                *(1.-smoothstep(.28,.45,u.y))*smoothstep(.045,.10,farther);
     float plant=max(leaf,beds);
     float amount=load*(.36*snow+.62*storm);
     vec3 frost=snow*vec3(.118,.143,.165)*(1.-.77*night)*(.38+.62*smoothstep(.19,.59,original.r));
     vec3 dust=mix(ink+frost,powder,clamp(amount*(1.-.44*lamp*night),0.,.97));
     vec2 r=pixel*vec2(.94,.85);
     vec4 field=.32*texture2D(snowField,u)+.17*(texture2D(snowField,u+r)+texture2D(snowField,u-r)
          +texture2D(snowField,u+vec2(r.x,-r.y))+texture2D(snowField,u+vec2(-r.x,r.y)));
     vec2 layer=mix(field.rg,field.ba,night);
     float sunlit=smoothstep(.14,.67,value);
     float relief=(layer.y-.53)*smoothstep(.03,.67,layer.x);
     float broken=.023*(grainy-.5)+.031*(banked-.5);
     vec3 shade=mix(vec3(.655,.737,.817),vec3(.856,.894,.932),sunlit)+broken;
     shade+=vec3(.49,.422,.32)*relief;
     // Warm windows and lamp pools tint the blue shadows on the plaza.
     vec3 amber=vec3(.35,.229,.107)*lamp;
     vec3 blue=vec3(.27,.365,.49)+ink*.53+amber+broken;
     blue+=vec3(.377,.39,.41)*relief;
     vec3 fresh=mix(shade,blue,night);
     float onGround=smoothstep(.39,.62,surface.g);
     // Bare wet paving picks up cool skylight and the low pools of shop light.
     float bare=onGround*storm*(1.-layer.x);
     ink*=1.-.14*bare;
     ink+=bare*(vec3(.026,.039,.054)*(.73+.38*grainy)+night*lamp*vec3(.07,.038,.012));
     float coating=layer.x*(.31*snow+.69*storm);
     vec3 pavement=mix(ink,fresh,coating);
     // Preserve fine roof ledges, vehicles and vegetation between paths.
     ink=mix(pavement,dust,plant*(1.-smoothstep(.12,.62,layer.x)));
     ink=mix(ink,vec3(dot(ink,vec3(.26,.60,.14)))*vec3(.93,.98,1.04),.28*storm*(1.-lamp)*leaf);
     float drift=blocks((p+vec2(-24.*wind.x,11.*wind.x))/vec2(218.,109.));
     vec3 skyTint=mix(vec3(.802,.85,.914),vec3(.38,.479,.598),night);
     float veil=.057*snow+storm*(.23+.16*wind.y+.10*drift);
     ink=mix(ink,skyTint,veil*(.039+.96*softness*softness)*(1.-lamp*.46*night));
   }
   return ink;
 }
 // The grid travels with a depth layer. A 64-cell repeat, integer or
 // half-integer rates and periodic drift close at the 128 s clock wrap.
 float fall(vec2 p,float size,float speed,float tilt,float radius,float stretch,float side){
   p.x+=p.y*tilt;
   p.x-=wind.x*side;
   vec2 tile=p/size+vec2(0.,elapsed*speed);
   vec2 k=mod(floor(tile),64.);
   float r=hash(k),s=hash(k+52.);
   vec2 a=fract(tile)-.5;
   a.x-=.65*(r-.5);a.y-=.56*(s-.5);
   a.x+=min(side*.012,.066)*sin(elapsed*.58904862+r*37.+s*7.);
   a.y*=stretch;
   float d=length(a)*size;
   return (1.-smoothstep(.11*radius,radius*(.72+.36*r),d))*(.23+.77*s);
 }
 vec3 weather(vec3 paint,vec2 p,vec4 surface){
   if(sky.w<.5||sky.y+sky.z<.001)return paint;
   float snow=sky.z,storm=season.z;
   if(sky.y>.001){
     // Staggered speeds and soft tails keep the rain a continuous wash.
     float rain=.105*fall(p,40.,8.5,.146,1.12,.154,2.)
               +.118*fall(p+14.,73.,7.,.15,1.67,.10,4.)
               +.063*fall(p,156.,5.,.159,2.92,.096,5.);
     paint=mix(paint,vec3(.724,.806,.883),rain*sky.y*(1.-night*.26));
   }
   if(snow>.001){
     float air=.45+.55*surface.b;
     float fine=fall(p,21.,1.,.39,1.36,.89,4.)*air;
     float middle=fall(p,37.,1.5,.34,1.8,.9,10.);
     float close=fall(p+27.,71.,1.,.26,2.95,.96,16.);
     float nearGlass=fall(p,149.,1.,.29,5.95,1.,24.);
     float flecks=(.18*snow+.42*storm)*fine+(.34*snow+.42*storm)*middle
                 +(.27*snow+.37*storm)*close+(.08*snow+.22*storm)*nearGlass;
     paint=mix(paint,vec3(.931,.952,.998),min(.87,flecks)*(.89+.1*wind.y));
   }
   return paint;
 }
`
