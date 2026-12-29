// Small, smooth lofts. Adjacent strips share normals, even across paint and glass.
import { at, norm, sub, cross, shade, lin, rnd } from './geo.js'

const auto=[2,0,9,0], matte=[2,0,0,0], empty=[0,0,0,0]
const pigment=c=>typeof c==='string'?lin(c):c
const sample=(a,i)=>a[Math.min(Math.max(i,0),a.length-1)]
const tau=2*Math.PI
function skin(G,rows,tint,material,loop=false,reverse=false){
  const n=rows[0].length, base=G.k
  for(let i=0;i<rows.length;i++){
    const row=rows[i]
    for(let j=0;j<n;j++){
      const a=sub(sample(rows,i+1)[j],sample(rows,i-1)[j])
      const b=loop?sub(row[(j+1)%n],row[(j+n-1)%n]):sub(sample(row,j+1),sample(row,j-1))
      const normal=norm(reverse?cross(b,a):cross(a,b))
      G.v(row[j],normal,pigment(typeof tint==='function'?tint(i,j):tint),material,empty)
      if(i===rows.length-1||(!loop&&j===n-1))continue
      const p=base+i*n+j,q=base+i*n+(j+1)%n
      if(reverse)G.i.push(p,q,p+n,q,q+n,p+n)
      else G.i.push(p,p+n,q,q,p+n,q+n)
    }
  }
}

// Longitudinal section through each fender. The sill actually clears the tires.
export function motorcar(G,f,o,c,seed){
  const P=(x,h,z)=>at(f,x,h,z),suv=!!o.suv
  const focus=Math.hypot(f.o[0]-10,f.o[2])<27
  const near=Math.hypot(f.o[0]-8,f.o[2])<51
  const steel='#b4bec4', rubber='#101215', tyre='#17191e', trim='#32363b', glass='#202d3b'
  const color=pigment(c),d=suv?.114:0
  const belt=.966+d, top=(suv?1.581:1.393)+rnd(seed,'roof')*.074
  const line=(a,b,r,col,m=auto)=>G.tube(P(...a),P(...b),r,r,col,near?5:4,m,false)
  const box=(a,b,h,t,z,w,col,m=auto)=>G.box(f,a,b,h,t,z,w,col,m)
  const section=(z,r,h,b=.203)=>{
    const t=h+d
    const side=[
      [r-.071,b],[r-.034,b+.027],[r-.012,b+.063],
      [r,b+(t-b)*.49],[r-.009,t-.131],[r-.031,t-.071],
      [r-.076,t-.027],[r-.155,t],[r-.314,t+.024]]
    return [...side.map(([x,y])=>P(-x,y,z)),P(0,t+.036,z),...side.reverse().map(([x,y])=>P(x,y,z))]
  }
  const stations=[[-2.337,.57,.799,.36],[-2.314,.713,.847,.304],[-2.25,.824,.898,.26],[-2.12,.89,.927,.24]]
  for(const z of [-1.406,1.397]){
    if(z>0)stations.push([-.62,.931,.979],[0,.928,.976],[.68,.93,.943])
    const h=z<0?.963:.894
    const steps=focus?14:near?9:5
    for(let j=0;j<=steps;j++){
      const a=Math.PI*(1-j/steps),w=z+.372*Math.cos(a)
      stations.push([w,.922-.014*Math.cos(2*a),h-Math.cos(a)*(z<0?-.012:.041),.345+.38*Math.sin(a)])
    }
    stations.splice(stations.length-steps-1,0,[z-.402,.908,h,.223])
    stations.push([z+.405,.903,h,.235])
  }
  stations.push([2.011,.87,.802,.257],[2.158,.815,.755,.275],[2.247,.713,.7,.296],[2.286,.568,.681,.326])
  // Interpolate between sections with a centripetal tangent. Smooth the
  // shoulder without overshooting at the closely spaced wheel arch stations.
  const raw=stations.map(s=>section(...s)),shell=[]
  const segment=i=>Math.max(.001,Math.sqrt(stations[i+1][0]-stations[i][0]))
  for(let i=0;i<raw.length;i++){
    shell.push(raw[i])
    if(!focus||i===raw.length-1)continue
    const a=sample(raw,i-1),b=raw[i],c=raw[i+1],d=sample(raw,i+2),u=segment(i)
    const v=i?segment(i-1):u,w=i+2<raw.length?segment(i+1):u
    shell.push(b.map((point,j)=>point.map((x,k)=>{
      const y=c[j][k],m=(y-x)/u
      const t0=((x-a[j][k])/v*u+m*v)/(u+v),t1=((d[j][k]-y)/w*u+m*w)/(w+u)
      return (x+y)*.5+(t0-t1)*u*.125
    })))
  }
  skin(G,shell,(i,j)=>j===0||j===18?trim:color,auto)
  for(const [a,b] of [[0,-1],[shell.length-1,1]]){
    const row=b>0?shell[a].slice().reverse():shell[a],normal=f.n.map(x=>b*x)
    for(let j=0;j<8;j++)G.quad(row[j],row[j+1],row[17-j],row[18-j],normal,color,auto)
    G.quad(row[8],row[9],row[10],row[10],normal,color,auto)
  }
  box(-.69,.69,.226,.292,-2.124,2.047,rubber,matte)
  // Four silhouettes share a common belt line. The roof falls towards
  // the rear window and the waist rises slightly aft of the door handle.
  const touring=rnd(seed,'coach')>.47
  const a=suv?-2.024:(touring?-1.869:-1.705)
  const b=suv?(touring?-1.56:-1.25):(touring?-1.09:-.835)
  const tip=suv?.214:.075
  const quarters=focus?16:10
  const total=quarters*2
  // Rounded rectangle with a gently bowed windscreen and ample corner radii.
  function ring(y,w,back,front,rx,rz,arch=0,rise=0){
    const row=[]
    const put=(x,z)=>row.push([x,z])
    const middle=(back+front)/2
    const bow=suv?.097:.13
    put(0,front+bow)
    for(const p of [.45,.8,1])put(p*(w-rx),front+bow*(1-p*p))
    const arcs=focus?3:1
    for(let j=1;j<=arcs;j++){
      const angle=j*Math.PI/(2*arcs)
      put(w-rx+rx*Math.sin(angle),front-rz+rz*Math.cos(angle))
    }
    const steps=quarters-6-2*arcs
    for(let j=1;j<=steps;j++){
      const t=j/steps
      put(w+.024*Math.sin(Math.PI*t),front-rz+(back-front+2*rz)*t)
    }
    for(let j=1;j<=arcs;j++){
      const angle=j*Math.PI/(2*arcs)
      put(w-rx+rx*Math.cos(angle),back+rz-rz*Math.sin(angle))
    }
    for(const p of [.8,.45,0])put(p*(w-rx),back-.64*bow*(1-p*p))
    return [...row,...row.slice(1,-1).reverse().map(([x,z])=>[-x,z])].map(([x,z])=>{
      const t=(z-middle)/((front-back)*.5)
      return P(x,y-arch*(.72*t*t+.36*(x/w)**2)+rise*Math.max(0,-t)**2,z)
    })
  }
  const beltRing=ring(belt+.023,.798,a+.025,.967,.161,.28,0,suv?.052:.032)
  const brow=ring(top-.04,.652,b-.054,tip+.124,.152,.208,.09)
  const seams=[ring(belt-.126,.818,a-.028,1.104,.159,.25),
    ring(belt-.018,.816,a,1.011,.159,.276,0,.02),beltRing]
  skin(G,seams,color,auto,true,true)
  const mid=ring((top+belt)*.5,.753,(a+b)*.5-.045,.63,.164,.249,.025,.006)
  const glazing=[beltRing,mid,brow]
  skin(G,glazing,glass,focus?[2,0,10,0]:auto,true,true)
  // Pick a position *on* each row to keep the pillars flush with the glass.
  function onGlass(row,j,side,offset){
    const k=Math.floor(j),t=j-k
    const p=row[k].map((q,i)=>q+(row[k+1][i]-q)*t)
    const x=(p[0]-f.o[0])*f.t[0]+(p[2]-f.o[2])*f.t[2]
    return p.map((q,i)=>q+((side-1)*x+side*offset)*f.t[i])
  }
  for(const dir of [-1,1]){
    const pillars=focus?[[4.02,4.96,color],[7.46,7.69,trim],[9.86,suv?11.16:12.13,color]]
                       :[[3.42,3.96,color],[4.71,4.85,trim],[5.88,6.67,color]]
    if(focus&&suv&&touring)pillars.push([8.97,9.07,trim])
    for(const [j0,j1,tint] of pillars){
      const positions=[j0]
      for(let j=Math.floor(j0)+1;j<j1;j++)positions.push(j)
      positions.push(j1)
      skin(G,glazing.map(row=>positions.map(v=>onGlass(row,v,dir,.01))),tint,auto,false,dir>0)
    }
  }
  const roof=[brow,ring(top-.016,.619,b,tip+.086,.15,.188,.066),
    ring(top+.002,.563,b+.042,tip+.032,.149,.173,.05),
    ring(top+.014,.419,b+.14,tip-.066,.117,.119,.034),
    ring(top+.019,.19,b+.24,tip-.162,.059,.074,.023)]
  skin(G,roof,color,auto,true,true)
  const lid=roof.at(-1)
  for(let i=0;i<quarters;i++)G.quad(lid[i],lid[i+1],lid[total-i-1],lid[(total-i)%total],[0,1,0],color,auto)
  for(let i=0;i<total;i++){
    G.tube(beltRing[i],beltRing[(i+1)%total],.01,.01,steel,4,auto,false)
    if(focus)G.tube(brow[i],brow[(i+1)%total],.015,.015,trim,4,auto,false)
  }
  if(focus){
    // Visible in the ray-traced glass, including from the reverse angle.
    const leather=touring?'#564a42':'#303238'
    box(-.762,.762,belt-.012,belt+.056,-1.52,.729,'#1b2026',matte)
    for(const s of [-1,1]){
      const cy=belt+(top-belt)*.52
      box(s*.356-.193,s*.356+.193,belt,cy-.047,-.354,-.213,leather,matte)
      G.ball(P(s*.356,cy,-.31),[.15,.105,.082],leather,matte,8,5)
    }
    box(-.59,.59,belt+.057,belt+.112,.471,.674,trim,matte)
    box(-.12,.12,top-.185,top-.119,.228,.285,rubber,matte)
  }
  for(const s of [-1,1]){
    line([s*.782,belt+.056,.692],[s*.963,belt+.09,.689],.033,trim)
    G.ball(P(s*.987,belt+.095,.684),[.114,.065,.089],color,auto,9,5)
    for(const w of [-1.046,-.201]) line([s*.915,belt-.108,w],[s*.915,belt-.108,w+.178],.016,steel)
    line([s*.924,.314,-1.035],[s*.924,.314,1.014],.018,trim)
    line([s*.929,.315,-.378],[s*.931,belt-.061,-.404],.006,trim)
    if(suv&&near){
      line([s*.502,top+.017,b+.235],[s*.502,top+.017,tip-.173],.018,steel)
      for(const w of [b+.235,tip-.173])line([s*.502,top-.049,w],[s*.502,top+.017,w],.023,trim)
    }
    for(const z of [-1.406,1.397]){
      if(!near){
        G.tube(P(s*.702,.359,z),P(s*.897,.359,z),.336,.336,tyre,12,matte)
        G.tube(P(s*.897,.359,z),P(s*.907,.359,z),.209,.182,'#979c9d',10,auto)
        continue
      }
      // Recessed liner keeps light from leaking through to the opposite wheel.
      const liner=(r,x)=>Array.from({length:15},(_,j)=>P(s*x,.345+r*Math.sin(j*Math.PI/14),z+r*Math.cos(j*Math.PI/14)))
      skin(G,[liner(.376,.607),liner(.381,.895)],rubber,matte,false,s<0)
      G.tube(P(s*.638,.384,z),P(s*.662,.384,z),.358,.36,rubber,18,matte)
      const steps=focus?24:14
      const hub=(r,x)=>Array.from({length:steps},(_,i)=>P(x*s,.359+r*Math.sin(i*tau/steps),z+r*Math.cos(i*tau/steps)))
      const tire=[[.175,.682],[.312,.686],[.337,.71],[.337,.858],[.323,.883],[.244,.901],[.219,.894]]
      skin(G,tire.map(q=>hub(...q)),tyre,matte,true,s<0)
      const disk=(x,x1,r,r1,col)=>G.tube(P(s*x,.359,z),P(s*x1,.359,z),r,r1,col,12,auto)
      disk(.708,.881,.224,.215,trim)
      skin(G,[hub(.221,.895),hub(.205,.903),hub(.188,.889)],steel,auto,true,s<0)
      disk(.884,.914,.071,.054,steel)
      const startSpokes=G.k
      const spokes=touring?10:5
      for(let i=0;i<spokes;i++){
        const a=i*tau/spokes
        const p=(t,r)=>P(.901*s,.359+r*Math.sin(t),z+r*Math.cos(t))
        for(const q of touring?[0]:[-.101,.101]){
          G.quad(p(a+q-.178,.047),p(a+q+.178,.047),p(a+q+.126,.2),p(a+q+.032,.2),f.t.map(q=>q*s),steel,auto)
        }
      }
      o.spokes?.push({start:startSpokes,end:G.k,z})
      const arch=r=>Array.from({length:13},(_,j)=>P(s*(.916-.014*Math.cos(j*tau/12)),.345+r*Math.sin(j*Math.PI/12),z+r*Math.cos(j*Math.PI/12)))
      skin(G,[arch(.359),arch(.394)],suv?trim:color,auto,false,s>0)
    }
  }
  // Tuck the grille and lamp recesses into the convex face. A turned edge
  // catches a thin highlight even after the brush filter softens the details.
  const nose=(x,h,offset=0)=>P(x,h,2.298-.034*(x/.55)**2+offset)
  const lip=.323+d*.35, chin=.539+d
  function intake(y0,y1,half,scale,r,bright){
    const row=(y,w)=>[-1,-.78,-.4,0,.4,.78,1].map(t=>nose(w*t,y,.024))
    const bands=[row(y0,half*scale-r),row(y0+r,half*scale),row(y1-r,half),row(y1,half-r)]
    skin(G,bands,rubber,auto,false,true)
    const edge=(a,b)=>G.tube(a,b,.009,.009,bright,4,auto,false)
    if(focus){
      for(const s of [0,6])for(let j=0;j<3;j++)edge(bands[j][s],bands[j+1][s])
      for(const j of [0,3])for(let i=0;i<6;i++)edge(bands[j][i],bands[j][i+1])
    }
  }
  intake(lip,chin-.076,.49,1.11,.034,trim)
  const half=suv?.453:.401
  intake(chin-.027,chin+.122,half,.84,.029,touring?steel:trim)
  for(const y of [chin+.013,chin+.069,chin+.114]){
    const w=y<chin+.04?.88*half:half-.012
    for(const s of [-1,1])G.tube(nose(0,y,.036),nose(s*w,y,.036),.008,.008,y===chin+.114?steel:'#69727b',5,auto,false)
  }
  if(focus){
    G.ball(nose(0,chin+.045,.046),[.058,.039,.039],steel,auto,9,5)
    for(const s of [-1,1]){
      const p=(x,y,w)=>P(x*s,y,w)
      G.tube(p(.032,lip-.014,2.319),p(.659,lip+.013,2.247),.011,.013,trim,5,auto,false)
      G.tube(p(.659,lip+.013,2.247),p(.77,lip+.058,2.138),.013,.009,trim,5,auto,false)
      G.tube(p(.551,chin-.105,2.295),p(.698,chin-.125,2.26),.033,.026,trim,6,auto)
      G.tube(p(.51,chin-.088,2.303),p(.702,chin-.107,2.275),.01,.007,steel,5,auto)
    }
  }
  box(-.164,.164,.431,.558,-2.351,-2.332,'#aca792')
  line([-.569,.645+d,-2.349],[.569,.645+d,-2.349],.014,steel)
  for(const s of [-1,1]){
    function lens(path,front){
      const p=(e,t,offset=0)=>P(s*e[0],e[1]+d+t*e[3],e[2]+(front?offset:-offset))
      const strip=(t0,t1,col,mat,offset=0)=>{
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i]
          const pt=[p(a,t0,offset),p(b,t0,offset),p(b,t1,offset),p(a,t1,offset)]
          if((s===1)!==front)pt.reverse()
          G.quad(...pt,norm(cross(sub(pt[1],pt[0]),sub(pt[3],pt[0]))),col,mat)
        }
      }
      strip(0,1,front?'#25303e':'#751421',auto)
      strip(.63,.835,front?'#d3e2e9':'#fb4040',o.on?[2,front?3.6:2.5,0,0]:auto,.008)
      if(!focus)return
      strip(.09,.15,front?'#9da8ba':'#b52619',auto,.007)
      if(front){
        for(const x of [.536,.619]){
          const y=.612+d,z=2.31-(x-.51)*.154
          G.tube(P(x*s,y,z),P(x*s,y,z+.012),.032,.031,steel,10,auto)
          G.tube(P(x*s,y,z+.012),P(x*s,y,z+.018),.023,.021,'#536579',o.on?10:8,o.on?[2,2,0,0]:auto)
        }
      }
    }
    lens([[.438,.592,2.319,.066],[.496,.566,2.315,.11],[.656,.573,2.29,.12],
          [.735,.602,2.258,.109],[.82,.643,2.172,.091],[.866,.721,2.017,.028]],true)
    lens([[.393,.644,-2.35,.071],[.577,.629,-2.348,.121],[.735,.625,-2.312,.13],[.846,.672,-2.244,.069]],false)
  }
}

// Use the same body axis for a person on a bench and a person walking.
export function jacket(G,P,z,lean,top){
  const rows=[[0,.151,.114,-.014],[.04,.169,.131,-.012],[.134,.162,.126,0],
    [.257,.152,.116,.006],[.416,.197,.137,.021],[.508,.227,.121,.022],
    [.558,.202,.098,.022],[.596,.133,.085,.018],[.614,.063,.058,.013]]
  skin(G,rows.map(([h,w,d,b])=>Array.from({length:12},(_,i)=>{
    const t=i*tau/12
    return P(w*Math.sin(t),z+h,b+d*Math.cos(t)+lean*h/.58)
  })),top,matte,true,true)
}

export function canopy(G,o,r,h,col,n,pole,light){
  const striped=n===32
  const row=(size,alt)=>Array.from({length:n},(_,i)=>{
    const a=tau*i/n
    return [o[0]+r*size*Math.cos(a),o[1]+alt,o[2]+r*size*Math.sin(a)]
  })
  const rings=[row(.008,h),row(.18,h*.932),row(.54,h*.626),row(.82,h*.28),row(1,0)]
  // Duplicate the panel borders to keep pinstripes sharp.
  for(let i=0;i<n;i++){
    const c=shade(striped&&i%2?'#2b2836':col,striped||i%2?1:.93)
    const j=(i+1)%n
    skin(G,rings.map(a=>[a[i],a[j]]),c,[2,pole?.135*light:0,0,0],false,true)
    if(!pole)continue
    const a=rings[4][i],b=rings[4][j],drop=p=>[p[0],p[1]-.113,p[2]]
    G.quad(a,b,drop(b),drop(a),norm([a[0]-o[0],0,a[2]-o[2]]),shade(c,.79),matte)
    if(!striped||i%4===0)G.tube([o[0],o[1]-.075,o[2]],a,.017,.009,'#52463a',5,matte,false)
  }
  G.ball([o[0],o[1]+h,o[2]],.051,'#514b40',matte)
}

// At painting distance a tipped head and a varied hair silhouette survive
// long after the features disappear. Keep the gestures stable by table.
export function portrait(G,P,k,id,h,w,skinColor,hair,top,o){
  const tau=Math.PI*2,r=t=>rnd(id,t)
  const yaw=o.still?0:(r(10)-.5)*(o.sit?.62:.28)
  const tilt=o.still?0:(r(11)-.36)*.26
  function Q(x,y,z){
    const dy=y*Math.cos(tilt)-z*Math.sin(tilt),dz=z*Math.cos(tilt)+y*Math.sin(tilt)
    return P(x*Math.cos(yaw)+dz*Math.sin(yaw),h+dy,w+dz*Math.cos(yaw)-x*Math.sin(yaw))
  }
  function oval(p,a,b,c,t,n=8){
    G.ball(p,[a*k,b*k,c*k],t,matte,n,5)
  }
  for(const s of [-1,1]){
    oval(P(s*.201,h-.23,w-.026),.067,.069,.073,top)
    oval(Q(s*.086,-.012,0),.015,.023,.018,skinColor,6)
  }
  G.tube(P(0,h-.192,w-.031),Q(0,-.062,0),.054*k,.048*k,skinColor,8)
  const profile=[[-.112,.043,.044,.034],[-.087,.067,.061,.025],
    [-.046,.083,.086,.008],[0,.09,.103,0],[.059,.082,.091,-.005],
    [.103,.063,.062,-.013],[.119,.016,.024,-.012]]
  skin(G,profile.map(([y,x,z,b])=>Array.from({length:12},(_,i)=>
    Q(x*Math.sin(i*tau/12),y,z*Math.cos(i*tau/12)+b))),skinColor,matte,true,true)
  oval(Q(0,-.022,.097),.012,.021,.014,skinColor,6)
  // Scalloped hairline with a part and volume towards the back.
  const wave=r(13),full=o.long?.012:wave*.008
  const cap=Array.from({length:7},(_,i)=>Array.from({length:16},(_,j)=>{
    const a=j*tau/16
    const edge=1.84-.79*Math.cos(a)+.115*Math.sin(a*3+wave*5)+.07*Math.cos(a*5)
    const t=.014+(1-i/6)*edge
    const m=Math.sin(t)*(1+.042*Math.cos(a*7+wave*5))
    return Q((.101+full)*Math.sin(a)*m,.006+(.131+full)*Math.cos(t),(.125+full)*Math.cos(a)*m-.007)
  }))
  skin(G,cap,hair,matte,true,true)
  if(o.long&&!o.hat){
    if(wave<.33)oval(Q(0,.075,-.116),.071,.079,.067,hair)
    else for(const d of [-1,1])oval(Q(d*.051,-.085,-.086),.065,.152,.066,hair)
  }
  if(!o.hat&&wave>.67)oval(Q(.021,.092,.035),.082,.055,.071,hair)
  if(!o.still&&o.sit){
    for(const s of [-1,1]){
      oval(Q(s*.036,-.003,.093),.012,.004,.006,shade(skinColor,.38),6)
      if(wave>.65){
        const lens=Q(s*.04,-.006,.097)
        oval(lens,.032,.02,.004,'#484444',10)
        G.tube(lens,Q(s*.092,.004,.002),.002*k,.002*k,'#38322c',4)
      }
    }
    oval(Q(0,-.062,.088),.017,.003,.004,shade(skinColor,.61),6)
  }
}

export function windowBox(G,f,len,h,S){
  if(!S.leaf)return
  const point=(x,y,w)=>at(f,x,y,w),seed=f.o.join(','),r=(i,q)=>rnd(seed,i,q)
  const rain=[2,0,4,0]
  for(let i=0;i<len*33;i++){
    const u=.085+r(i,3)*(len-.17),side=r(i,4)<.5?1:-1
    const up=h-.17+r(i,2)*.15+.057*Math.sin(u*5)
    const trail=i%4===0,fall=trail?.21+r(i,8)*.34:.07+r(i,9)*.13
    const green=trail?'#93b13e':S.shrub
    for(let j=0;j<7;j++){
      const v=j/6,dx=.044*Math.sin(j*3.9+i),x=u+dx
      const y=up-fall*v+.048*Math.sin(i+v*4)
      const z=side*(.115+.192*Math.sin(v*1.84)+r(i,j)*.082)
      const k=.021+r(j,i)*.021
      const p=(a,b)=>point(x+a+dx*b*10,y+b,z+side*a*.38)
      G.quad(p(0,.048),p(k,0),p(dx,-.057),p(-k,-.009),
        norm([side*f.n[0]+dx,.58,side*f.n[2]]),shade(green,.63+r(i,j+24)*1.69),rain)
    }
    if(S.flower&&i%2===0){
      const col=S.flower[Math.floor(r(Math.floor(u*3),8)*S.flower.length)]
      for(let t=0;t<4;t++){
        const a=t*2.41+i,x=u+.058*Math.sin(a),y=up+.146+.045*Math.cos(a),z=side*(.15+.096*Math.cos(a))
        const p=(a,b)=>point(x+a,y+b,z+b*.3)
        G.quad(p(-.031,0),p(-.006,-.03),p(.029,0),p(.003,.031),norm([f.n[0]*side,.76,f.n[2]*side]),shade(col,.85+r(i,t)*.85),matte)
      }
    }
  }
}
