// Capitol Park • measured in the local axes of the map edges.
// All of the trim, lettering and relief below is mesh geometry, including in GLB.
import { at, shade, rnd } from './geo.js'
const stone=[0,0,7,0], brick=[0,0,1,0], metal=[0,0,0,0]
const bronze='#253436', ridge='#43514d', recess='#151d21', brass='#b69a63', lit='#fff4d9'
const glow=k=>[0,k,0,0]
const glyph={
 A:'002640 1232',B:'00063645443303 3342413000',C:'4536160501103041',D:'00062645413000',E:'46060040 0333',F:'000646 0333',
 G:'45361605011030414323',H:'0006 0333 4046',I:'0040 2026 0646',J:'0120304146',K:'0006 0346 1340',L:'060040',
 M:'0006234640',N:'00064046',O:'103041453616050110',P:'00063645443303',Q:'103041453616050110 2240',
 R:'00063645443303 1340',S:'453616050413334241301001',T:'0646 2620',U:'060110304146',V:'062046',W:'0610233046',
 X:'0640 0046',Y:'062346 2320',Z:'06460040',0:'103041453616050110',1:'152620 1030',2:'0516364544030040',
 3:'061636454433 133342413000',4:'4046 420226',5:'4606033342413000',6:'4536160501103041423303',9:'03124245361605041343 423000',
 '.':'2021','&':'4034011126453604112043'
}
function craft(G,f){
  const point=(x,y,z)=>at(f,x,y,z)
  const box=(a,b,c,d,e,h,col,mat=stone,skip='b')=>G.box(f,a,b,c,d,e,h,col,mat,skip)
  const rod=(x,y,a,b,z,r,col,m=metal,seg=5)=>G.tube(point(x,y,z),point(a,b,z),r,r,col,seg,m,false)
  function arc(x,y,rx,ry,z,r,col,start=0,end=Math.PI,n=24,m=metal){
    for(let j=0;j<n;j++){
      const t=start+(end-start)*j/n,u=t+(end-start)/n
      rod(x+rx*Math.cos(t),y+ry*Math.sin(t),x+rx*Math.cos(u),y+ry*Math.sin(u),z,r,col,m)
    }
  }
  function label(str,x,y,z,w,h,col,m=metal,weight=.071){
    const pitch=w/str.length,sw=pitch*.74
    for(let i=0;i<str.length;i++){
      const lx=x-w/2+pitch*(i+.13)
      for(const path of (glyph[str[i]]||'').split(' ')){
        for(let j=2;j<path.length;j+=2){
          const a=lx+sw*Number(path[j-2])/4,b=y+h*Number(path[j-1])/6
          const c=lx+sw*Number(path[j])/4,d=y+h*Number(path[j+1])/6
          const t=Math.atan2(d-b,c-a),r=h*weight,dx=r*Math.cos(t),dy=r*Math.sin(t)
          const p=(X,Y,s,l)=>point(X+dx*l-dy*s,Y+dy*l+dx*s,z)
          G.quad(p(a,b,-1,-.68),p(c,d,-1,.68),p(c,d,1,.68),p(a,b,1,-.68),f.n,col,m)
        }
      }
    }
  }
  return {box,point,arc,label,rod}
}

export function foundry(G,f,l,bw,light){
  const {box:B,point:P,arc,label,rod}=craft(G,f)
  const cream='#e4dac4',pale='#cabc9e'
  for(let i=0;i<=7;i++){
    const u=i*bw
    const L=Math.max(.025,u-.49),R=Math.min(l-.025,u+.49)
    B(L,R,9.81,25.98,.295,.405,'#92634b',brick)
    for(const x of [L+.075,R-.075]) B(x-.06,x+.06,9.83,26,.402,.456,'#a77a55',brick)
    for(let j=0;j<6;j++) B(L,R,27.38+j*.315,27.485+j*.315,.3,.392,'#a27855',brick)
    if(i===0||i===7||i===3||i===4){
      const c=Math.min(l-.6,Math.max(.6,u))
      for(const side of [-1,1]) B(c+side*.408-.044,c+side*.408+.044,.8,7.3,.36,.397,pale)
      for(const [y,z] of [[.73,.56],[.85,.442],[7.08,.469],[7.28,.534],[7.65,.563]]) B(c-.565,c+.565,y,y+.085,.32,z,cream)
    }
    // Paired brackets swell outward under the cantilever.
    const axis=Math.max(.33,Math.min(l-.33,u))
    for(const x of [axis-.208,axis+.208]){
      for(let k=0;k<8;k++){
        const t=k/8,z=.91+.88*t**2
        B(x-.109,x+.109,30.15+t*1.54,30.15+(t+.125)*1.54,.68,z,cream)
      }
      B(x-.155,x+.155,31.48,31.7,.71,1.73,cream)
      B(x-.135,x+.135,30.04,30.22,.64,1.02,pale)
    }
    if(i===7)break
    const a=u+.675,b=u+bw-.675,d=b-a
    for(let k=0;k<5;k++){
      const y=[9.8,13.1,16.35,19.6,22.85][k]
      for(const [dy,h,z,col] of [[-.14,.075,.12,ridge],[.03,.045,.08,bronze],[.14,.045,.088,ridge],[.675,.07,.095,ridge],[.782,.09,.118,bronze],[.96,.055,.145,ridge],[2.406,.055,-.119,ridge],[3.02,.09,-.106,bronze]]){
        B(a,b,y+dy,y+dy+h,Math.min(-.18,z-.04),z,col,metal,'bs')
      }
      for(let j=0;j<3;j++){
        const x=a+d*(j+.5)/3
        B(x-.584,x+.584,y+.2,y+.63,-.03,.025,ridge,metal)
        B(x-.528,x+.528,y+.24,y+.59,.023,.046,bronze,metal)
        for(const off of [-.23,0,.23]){
          const c=x+off
          rod(c-.087,y+.414,c,y+.535,.066,.022,ridge)
          rod(c,y+.535,c+.087,y+.414,.066,.022,ridge)
          rod(c+.087,y+.414,c,y+.297,.066,.022,ridge)
          rod(c,y+.297,c-.087,y+.414,.066,.022,ridge)
        }
      }
      for(const j of [1,2]){
        const x=a+j*d/3
        B(x-.037,x+.037,y+1,y+3.09,-.166,-.118,ridge,metal)
        for(const dy of [1.06,2.36,2.57,2.96]) B(x-.124,x+.124,y+dy,y+dy+.072,-.225,-.082,ridge,metal)
      }
    }
    for(const x of [u+.25,u+bw-.25])B(x-.097,x+.097,9.8,9.96,.48,.7,'#242322',metal)
    // Square panels across the frieze and the underside of the soffit.
    for(let j=0;j<5;j++){
      const x=u+(j+.5)*bw/5
      B(x-.437,x+.437,30.32,31.43,.696,.753,pale)
      B(x-.39,x+.39,30.39,31.37,.752,.79,cream)
      B(x-.46,x+.46,31.656,31.705,.79,1.7,pale)
      G.tube(P(x,31.592,1.25),P(x,31.657,1.25),.194,.229,cream,12,stone)
      G.tube(P(x,32.74,2.0),P(x,32.74,2.052),.204,.188,pale,12,stone)
    }
    for(let j=0;j<14;j++){
      const x=u+(j+.5)*bw/14
      B(x-.097,x+.097,31.98,32.21,1.744,1.91,pale)
      B(x-.092,x+.092,26.65,26.81,.792,.856,pale)
      B(x-.086,x+.086,9.22,9.34,.44,.63,pale)
    }
  }
  for(const [y,z,dy] of [[9.82,.87,.08],[26.11,.51,.067],[27.04,.856,.1],[29.43,.75,.18],[29.79,.83,.11],[30.02,.88,.08],[31.78,1.92,.117],[32.18,2.024,.122],[32.368,2.05,.092],[33.15,2.078,.14]]){
    const e=y>31?1.42:.25
    B(-e,l+e,y,y+dy,z-.33,z,cream)
  }
  for(let j=0;j<19;j++){
    const u=(j+.25)*l/19
    G.tube(P(u,8.9,.5),P(u,8.9,.595),.208,.198,pale,16,stone)
    G.tube(P(u,8.9,.596),P(u,8.9,.62),.144,.14,lit,14,glow(.15+light*1.22))
  }
  // Tall sidelights and inset bronze grille above number 1249.
  const x=l/2
  B(x-2.066,x+2.066,2.42,4.38,.012,.082,bronze,metal)
  B(x-1.935,x+1.935,2.57,4.09,.08,.112,recess,metal)
  B(x-2.05,x+2.05,4.32,4.41,.073,.188,ridge,metal)
  label('THE FARWELL BLDG.',x,4.105,.194,2.68,.146,'#bda97c',metal)
  for(const dx of [-1.36,-.48,.48,1.36]){
    B(x+dx-.088,x+dx+.088,0,2.55,-.32,.159,bronze,metal)
    B(x+dx-.041,x+dx+.041,.13,2.46,.158,.174,ridge,metal)
  }
  B(x-1.5,x+1.5,2.404,2.565,-.22,.23,ridge,metal)
  label('1249',x,2.08,.08,.47,.108,lit)
  for(const y of [.93,1.12])rod(x-.33,y,x+.33,y,.21,.018,brass)
  for(const s of [-1,1])rod(x+s*.33,.87,x+s*.33,1.19,.21,.02,brass)
  for(const r of [1.35,1.47,1.58,1.76])arc(x,2.56,r,r*.76,.18,.045,ridge)
  for(let j=-5;j<=5;j++){
    const u=x+j*.203,y=2.61+Math.sqrt(1.35**2-(j*.21)**2)*.68
    rod(x+j*.14,2.6,u,y,.161,.016,'#766445')
    arc(u,y-.132,.09,.112,.183,.016,'#988059',0,Math.PI*1.86,11)
  }
  for(let j=0;j<7;j++)G.ball(P(x,3.69+j*.061,.233),[.1+j*.015,.059,.052],brass,metal,8,4)
}

export function sidewall(G,wall,window_,light){
  const {F:f,l}=wall
  const {box:B,label,arc}=craft(G,f)
  const c='#776052',lime='#ac9984',top=16.4
  B(0,l,0,top,-.47,0,lime,stone)
  for(let i=0;i<7;i++)B(i*l/7+.03,(i+1)*l/7-.03,1.3,top-.06,-.02,.021,shade(lime,.75+.32*rnd(i,'scar')),stone)
  B(0,l,0,1.28,-.3,.045,'#897b6c',stone)
  for(let j=0;j<4;j++){
    const y=top+3.36*j
    B(0,l,y,y+1.04,-.43,0,c,brick)
    B(0,l,y+3.19,y+3.36,-.43,0,c,brick)
    const pitch=l/11
    for(let i=0;i<11;i++){
      const x=(i+.5)*pitch
      B(x-pitch/2,x-.556,y+1.04,y+3.19,-.4,0,c,brick)
      B(x+.556,x+pitch/2,y+1.04,y+3.19,-.4,0,c,brick)
      B(x-.63,x+.63,y+.93,y+1.04,-.4,.082,'#ae9883')
      window_(f,x-.556,x+.556,y+1.04,y+3.19,{sash:.53,lights:1,deep:.24},[x-.556,y,1.12,3.36],'south'+j+'-'+i)
    }
  }
  B(0,l,29.84,32,-.4,0,c,brick)
  for(const y of [16.4,29.9,31.86])B(-.04,l+.04,y,y+.147,-.49,.14,lime)
  const x=l-1.86
  B(x-1.29,x+1.29,16.86,30.74,.12,.345,'#211f1f',metal,'')
  for(const s of [-1,1])B(x+1.26*s-.036,x+1.26*s+.036,16.9,30.71,.34,.403,'#a88155')
  label('THE',x,29.32,.414,1.28,.46,lit,glow(.17+light*.38))
  for(const [i,ch] of [...'FARWELL'].entries())label(ch,x,27.93-i*1.37,.418,1.43,1.01,lit,glow(.18+light*.52),.105)
  arc(x,17.99,.53,.53,.419,.042,lit,0,2*Math.PI)
  label('F',x,17.66,.417,.61,.65,lit)
}

// The Albert, looking across Griswold from the park. Bays run north to south.
export function arcade(G,f,l,base,window_,arch,light){
  const {box:B,point:P,arc,label,rod}=craft(G,f)
  const bw=l/9,cream='#ded5c7',lip='#b4a897',frame='#171e23',silver='#baa893'
  const names=['BOYD','','CHARMINAR BIRYANI','LA LANTERNA','JUICEBOX','DESSERT OASIS','COFFEE ROASTERS','DETROIT CITY FC','']
  const letters=glow(.38+1.55*light)
  for(let i=0;i<9;i++){
    const a=i*bw,b=a+bw,x=a+bw/2,left=a+.44,right=b-.44,r=bw/2-.44
    arch(f,a,b,0,6.96,left,right,4.11,.195,cream,stone,.57)
    arc(x,4.11,r+.028,r+.028,.205,.055,lip,0,Math.PI,24,stone)
    arc(x,4.11,r-.019,r-.019,-.184,.083,frame)
    // Granite plinths, stone stringcourses and a small carved mascaron.
    for(const s of [-1,1]){
      const u=x+s*(bw/2-.22)
      B(u-.22,u+.22,.014,1.31,.18,.24,'#968c81')
      B(u-.25,u+.25,4.04,4.17,.19,.3,lip)
      B(u-.22,u+.22,6.96,base,-.7,.195,cream)
      for(let k=0;k<5;k++) B(u-.22,u+.22,7+k*.314,7.09+k*.314,.19,.222,'#88624b',brick)
      B(u-.255,u+.255,8.45,base,.15,.346,cream)
    }
    B(x-.21,x+.21,6.29,6.76,.18,.34,lip)
    G.ball(P(x,6.52,.345),[.179,.225,.147],cream,stone,9,6)
    for(const s of [-1,1]){
      G.ball(P(x+s*.079,6.525,.47),[.048,.022,.017],'#6a6050',stone,6,4)
      for(const t of [0,1,2]){
        G.ball(P(x+s*(.085+t*.043),6.69-t*.066,.409),[.077,.077,.073],lip,stone,7,4)
      }
      rod(x+s*.023,6.578,x+s*.137,6.606,.488,.024,lip,stone)
    }
    G.ball(P(x,6.47,.497),[.042,.085,.046],cream,stone,6,4)
    B(x-.059,x+.059,6.38,6.394,.42,.458,'#847563')
    const pane=(lo,hi,y,t,name,num,d,ty=1,sash=0)=>window_(f,lo,hi,y,t,
      {frame,deep:d,lights:num,sash,ty},[lo,y,hi-lo,t-y],'albert-'+i+'-'+name)
    pane(left,right,7.03,8.45,'mezzanine',4,i<2?.31:.81,1,.76)
    B(left,right,6.92,7.05,-.83,.245,lip)
    B(left,right,8.4,base,-.83,.196,cream)
    B(x-.215,x+.215,8.448,8.695,.195,.269,lip)
    // Recessed fanlight and a separate shop interior below it.
    pane(left,right,3.57,6.36,'fan',3,.326,1,.23)
    B(left,right,3.36,3.62,-.39,.045,frame,metal)
    B(left,right,2.39,3.4,-.35,-.11,'#222c2f',metal)
    B(left-.05,right+.05,2.35,2.49,-.35,.55,frame,metal,'')
    B(left-.065,right+.065,2.458,2.493,.55,.58,ridge,metal)
    pane(left,right-1.14,.155,2.4,'shop',2,.206,2)
    pane(right-1.14,right,.04,2.4,'door',1,.272,2)
    B(left,right-1.14,0,.198,-.3,-.092,frame,metal)
    B(right-1.19,right-1.1,0,2.41,-.29,.021,frame,metal)
    B(right-1.02,right-.994,.72,1.51,-.23,-.062,silver,metal)
    B(right-1.14,right,0,.054,-.31,.27,lip)
    const w=[1.52,0,3.55,3.65,2.53,3.75,3.86,3.5,0][i],h=[.36,0,.277,.34,.4,.271,.263,.235,0][i]
    if(w)label(names[i],x,2.71,.086,w,h,lit,letters,i===3?.053:.082)
    if(i===3){
      B(x-1.76,x+1.76,2.653,2.682,.054,.086,'#cf4630',glow(.56+light))
      label('PIZZERIA & BAR  EST. 1956',x,2.519,.085,3.06,.092,lit,letters)
    }
    if(i===2)label('INDIAN RESTAURANT',x,2.52,.086,2.09,.108,lit,letters)
    if(i===2||i===3||i===5||i===6){
      const u=x-.558,vinyl=glow(.4+.15*light)
      arc(u,1.42,.506,.506,-.091,.014,lit,0,Math.PI*2,28,vinyl)
      arc(u,1.42,.452,.452,-.091,.009,lit,0,Math.PI*2,28,vinyl)
      if(i<4){
        label(i===2?'CHARMINAR':'LANTERNA',u,1.35,-.077,.82,.114,lit,vinyl)
        for(const t of [-1,1])rod(u-.28,1.41+t*.158,u+.28,1.41+t*.158,-.087,.012,lit,vinyl)
      }else{
        arc(u,1.48,.26,.215,-.09,.052,lit,Math.PI,2*Math.PI,12,vinyl)
        rod(u-.3,1.49,u+.3,1.49,-.09,.017,lit,vinyl)
        rod(u-.21,1.18,u+.21,1.18,-.09,.024,lit,vinyl)
      }
    }
    if(i===5){
      G.tube(P(b,2.82,.254),P(b,2.82,.458),.54,.54,recess,24,metal)
      arc(b,2.87,.309,.244,.475,.079,lit,Math.PI,2*Math.PI,14,letters)
      rod(b-.347,2.878,b+.347,2.878,.481,.033,lit,letters)
      rod(b-.288,2.535,b+.288,2.535,.481,.021,lit,letters)
    }
  }
  for(const [y,z,dy] of [[6.875,.26,.053],[6.957,.32,.062],[8.378,.203,.041],[8.751,.373,.09]]){
    B(0,l,y,y+dy,.145,z,cream)
  }
}

// Distant silhouette south of the handoff's crop, estimated beyond the map.
// Tiers and beacon echo the Greater Penobscot visible along Griswold.
export function southBackdrop(G,stand){
  const plate=(x,y,w,d,base,top,col,tier=0)=>{
    const f=stand(x,y,1.105)
    for(let i=0;i<4;i++){
      const frame=stand(x,y,1.105+Math.PI/2*i),u=i%2?d:w,v=i%2?w:d
      const p=(s,h)=>at(frame,s,h,v)
      G.quad(p(-u,base),p(u,base),p(u,top),p(-u,top),frame.n,col,[0,0,5,1],
        [[0,0,.71,top-base],[2*u,0,.71,top-base],[2*u,top-base,.71,top-base],[0,top-base,.71,top-base]])
      if(tier)for(let j=-u;j<=u;j+=4){
        G.box(frame,j-.37,j+.37,base,top+1.45,v-.52,v+.56,'#a8a69f',stone,'b')
      }
    }
    G.box(f,-w,w,top-1.1,top,-d,d,col,stone)
  }
  for(const [base,top,width,depth] of [[0,97,30,27],[97,121,24,22],[121,145,18,17],[145,161,12,12],[161,172,7,8]]){
    plate(156,-288,width,depth,base,top,'#b3b1aa',1)
  }
  G.tube([156,172,288],[156,197,288],1.21,.67,bronze,8)
  G.ball([156,197,288],2.1,'#ea3315',glow(3.8))
  for(const [x,y,w,d,h,col] of [[93,-171,19,15,66,'#c6bfae'],[66,-162,9,12,41,'#a79281'],[119,-161,14,17,52,'#807875'],[141,-192,15,21,94,'#99928a'],[48,-176,17,21,73,'#978988']]){
    plate(x,y,w,d,0,h,col)
  }
}
