"""Details visible in the summer sunlight from the Stott. Dimensions in metres."""
from math import cos, sin, sqrt, hypot, pi
from random import Random
import json
from pathlib import Path

def tint(rgb, k):
    return tuple(v*k for v in rgb)

def frontage(quad, wall, name):
    """Build in the plane of each mapped wall. Return False for the distant silhouettes."""
    a,b,c,_=wall.tolist()
    x0,y0,z0=a
    dx,dy=b[0]-x0,b[1]-y0
    width=hypot(dx,dy)
    height=c[2]-z0
    if width<2 or height<4:return True
    if (x0-52.4)*dy-(y0+60.1)*dx>0 or min(x0,b[0])>56 or max(y0,b[1]) < -62:return True
    mx,my=x0+dx*.5,y0+dy*.5
    dist=hypot(mx-52.4,my+60.1)
    if dist>430:return False
    dx/=width;dy/=width
    book=name.startswith('Book Tower') or (-198<mx< -152 and -14<my<47 and height>42)
    apartments=-186<mx< -149 and 73<my<180 and height>65
    rng=Random(round(mx*171+my*113))
    row_count=max(1,round(height/(3.66 if book else 3.32)))
    H=height/row_count
    col_count=max(1,round(width/(3.45 if book else 3.82 if apartments else rng.choice([3.1,3.55,4.1]))))
    W=width/col_count
    def pt(u,h,d):
        return (x0+u*dx+d*dy,y0+u*dy-d*dx,z0+h)
    def panel(u,v,w,h,d,col,kind='stone'):
        quad(kind,pt(u,v,d),pt(u+w,v,d),pt(u+w,v+h,d),pt(u,v+h,d),col)
    def relief(u,v,w,h,d,col):
        panel(u,v,w,h,d,col)
        for k in (v,v+h):
            quad('stone',pt(u,k,0),pt(u+w,k,0),pt(u+w,k,d),pt(u,k,d),col)
        for k in (u,u+w):
            quad('stone',pt(k,v,0),pt(k,v,d),pt(k,v+h,d),pt(k,v+h,0),col)
    cream=(.41,.337,.244)
    brown=(.17,.106,.066)
    rail=(.038,.046,.048)
    trim=(.29,.271,.224)
    glass=(.047,.094,.117) if apartments else (.044,.065,.084)
    wall_col=(.33,.25,.15) if book else (.15,.16,.162) if apartments else rng.choice([(.245,.109,.058),(.41,.32,.228),(.173,.137,.094),(.34,.295,.23)])
    if height>11:
        panel(0,0,width,height,.017,wall_col)
    # Crowns and cornices cast actual shadows. The Book block has a
    # continuous belt above its tall, grouped office windows.
    if height>12:
        relief(-.11,height-.7,width+.22,.52,.31,trim)
        relief(-.27,height-.22,width+.54,.3,.65,cream if book else wall_col)
        relief(0,height,width,.67,.15,wall_col)
        if book:
            for v,d in [(height-H*2.1,.49),(height-1.05,.62),(height-1.38,.32),(H*2,.32)]:
                relief(-.1,v,width+.2,.19,d,cream)
            for j in range(col_count*4):
                relief((j+.25)*W/4,height-1.38,W*.114,.52,.55,trim)
    if apartments:
        for i in range(0,col_count+1,5):
            relief(i*W-.29,0,.58,height,.49,(.35,.327,.292))
    for j in range(row_count):
        y=j*H
        if apartments:
            relief(0,y,width,.18,.42,(.34,.32,.285))
        elif j%6==2 and not book:
            relief(0,y,width,.18,.3,trim)
        for i in range(col_count):
            x=i*W
            bay=i%5
            balcony=apartments and bay in (0,4) and 1<j<row_count-1
            fac=rng.uniform(.85,1.1)
            if book:
                if j==0 or j==row_count-2 or i%3==0:
                    relief(x-.22,y,.44,H,.48,tint(cream,.89))
                else:panel(x-.08,y,.16,H,.21,tint(trim,.68))
                if j<row_count-2:
                    panel(x+.23,y-.02,W-.46,H,.045,tint(trim,.38))
                    panel(x+.42,y+.018,W-.84,.65,.05,tint(brown,1.1))
                    panel(x+.51,y+.14,W-1.02,.41,.058,tint(trim,.52))
                if j==row_count-1:continue
            elif not apartments and i%3==0:
                relief(x,y,.25,H,.32,tint(wall_col,1.1))
            pad=(.164 if book else .048 if apartments else .173)*W
            sill=y+(.23 if not apartments else .107)*H
            w=W-2*pad
            h=(.647 if book else .771 if apartments else .592)*H
            if j==row_count-1:h-=.32
            u=x+pad
            frame=rail if apartments else tint(rail,.76)
            panel(u-.09,sill-.085,w+.18,h+.17,.071,frame,'iron')
            # Reflected sky, neighbouring masonry and blinds vary by stack.
            patch=sin((mx+my)*.2+i*.83+j*.11)+sin(i*.24-j*.31)
            sky=max(0.,min(1.,.45+.27*patch+.27*(j/row_count)))
            tone=tint(glass,fac*(.21+1.54*sky))
            if rng.random()<.12:tone=tint((.174,.155,.119),.5+.62*sky)
            panel(u,sill,w,h,.087,tone,'skyglass')
            if rng.random()<(.57 if book else .38):
                length=h*rng.uniform(.16,.89)
                panel(u+.04,sill+h-length,w*(.48 if rng.random()<.42 else .96),length,.096,
                      tint((.37,.327,.255),rng.uniform(.29,.92)),'skyglass')
            if dist<315:
                for k in ([.32,.69] if book else [.5]):
                    panel(u+k*w-.043,sill,.086,h,.119,frame,'iron')
                panel(u,sill+h*(.69 if book else .34),w,.092,.118,frame,'iron')
                if not apartments:relief(u-.14,sill-.18,w+.28,.132,.245,trim if book else cream)
            if balcony:
                relief(x,y+.13,W,.18,1.23,trim)
                panel(x+.03,y+.34,W-.06,.94,1.19,tint(glass,.8),'skyglass')
                panel(x,y+1.26,W,.08,1.24,rail,'iron')
                for a in (0,.5,1):panel(x+W*a-.03,y+.3,.06,.99,1.23,rail,'iron')
            if not apartments and not book and j==0 and i%3!=0:
                relief(u-.2,sill+h+.1,w+.4,.25,.96,brown)
    return True

def edge_detail(quad):
    """Trees down the street, rooftop setbacks, and small clusters of ventilation stacks."""
    rng=Random(819)
    def box(x,y,z,w,d,h,c,kind='stone'):
        p=[(x+i*w,y+j*d,z+k*h) for k in (0,1) for i,j in [(0,0),(1,0),(1,1),(0,1)]]
        quad(kind,*p[4:],c)
        for i in range(4):
            j=(i+1)%4
            quad(kind,p[i],p[j],p[j+4],p[i+4],c)
    concrete=(.32,.29,.23)
    tar=(.066,.076,.081)
    for x,y,z in [(-89,202,27.1),(-174,12,49.1),(-173,30,49.1),(-51,102,13.4),(-51,117,13.4),
                  (-49,57,24.45),(-87,51,26.25),(-91,-19,21.25),(-91,-2,26.25)]:
        w=rng.uniform(3.8,7.3);h=rng.uniform(1.6,3.85)
        box(x,y,z-.25,w,4.2,h,concrete)
        box(x-.15,y-.15,z+h-.25,w+.3,4.5,.18,tar)
        for i in range(4):
            box(x+w,y+.51,z+.31+i*.24,.05,2.45,.14,tar)
        for i in range(rng.randint(1,3)):
            box(x+.71+i*.77,y+1,z+h-.08,.46,.46,rng.uniform(.37,1.55),tar,'iron')
        box(x-2.85,y+1,z,2.9,1.35,.9,(.32,.302,.265),'iron')
    # A lighter continuation of the northbound street, beyond the
    # traffic routes. Keep the far end from stopping at a flat grey plane.
    def road(s,w):
        return (-29.07-.27*(s-88)+w,s,.039)
    quad('plain',road(183,-4.99),road(183,4.99),road(218,4.99),road(218,-4.99),(.045,.044,.051))
    for j in range(20):
        x=-28.6-1.63*j;y=87.6+6.02*j
        for delta in (-.13,.13):
            p=(x+delta,y,.052)
            quad('plain',p,(x+delta+.11,y,.052),(x+delta-1.52,y+6.02,.052),
                 (x+delta-1.63,y+6.02,.052),(.42,.264,.064))
    for i in range(5):
        x=-29.5-3.77*i;y=113+14*i
        box(x,y,0,.14,.14,7.3,tar,'iron')
        box(x-1.75,y,7.21,1.94,.16,.18,tar,'iron')
        box(x-2,y-.1,7.05,.62,.34,.17,concrete)
    for x,y,z in [(-35.8,89,4.4),(-39.2,103,5.6),(-43.1,116,5.4),(-47.0,131,4.2),(-51.1,146,5.6),(-55.1,162,6.2),(-58.26,174,5.9),
                  (-21.77,89,5.3),(-25.85,102,5.9),(-30.9,118,5.3),(-34.45,133,6.2),(-38,146,5.3),(-43,164,7.4),(-47,180,5.8),(-51,195,7.5),
                  (-105,-38,5.6),(-106,-27,5.4),(-105,-13,6.5),(-105,-3,5.3)]:
        box(x-.1,y-.1,0,.2,.2,z,(.089,.057,.036))
        spray(quad,rng,(x,y,z),z*.64,(.061,.119,.031),24,84,.244)

    for x,y,z in [(-78,16,5.5),(-77,25,6.2),(-74,31,5.4),(-59,79,5.9),(-65,70,5.2),(-84,69,7.2),(-86,80,6.8),
                  (-114,10,5.5),(-115,-3,7.7),(-119,-25,6.9),(-119,-39,6.2)]:
        box(x-.12,y-.12,0,.24,.24,z,(.069,.041,.026))
        spray(quad,rng,(x,y,z),z*.67,(.063,.12,.041),18,78,.25)
    # Dark iron tree grates follow the existing row down the broad walk.
    for x,y in json.loads(Path('data/plan.json').read_text())['trees']:
        if -31<x<-28 and -43<y<57:
            box(x-.71,y-.71,.021,1.42,1.42,.012,(.038,.037,.032),'iron')
            for j in range(8):
                box(x-.65+j*.18,y-.684,.034,.035,1.37,.012,(.12,.094,.067),'iron')

def spray(quad,rng,centre,radius,green,lobes,count,size):
    """Uneven branch tips carry sprays of leaves with a lit and a shadow side."""
    x,y,z=centre
    R=rng.random
    for i in range(lobes):
        a=i*2.4+R()*.7
        reach=sqrt(R())
        xx=x+cos(a)*reach*radius
        yy=y+sin(a)*reach*radius
        zz=z+(.85-1.15*reach**2+R()*.66)*radius
        r=radius*(.21+.29*R())
        hue=tint(green,.68+R()*.64)
        for j in range(count):
            az=R()*pi*2
            h=R()*2-1
            length=r*R()**.33
            dr=length*sqrt(1-h*h)
            u=xx+cos(az)*dr;v=yy+sin(az)*dr
            w=zz+h*length
            scale=size*(.44+R()*.87)
            slope=az+R()*1.95
            dx=cos(slope)*scale;dy=sin(slope)*scale
            dz=scale*(h*.62+R()-.48)
            c=tint(hue,(.83+.52*h)*(.75+.54*R()))
            quad('leaves',(u-dx,v-dy,w-dz),(u-.49*dy,v+.49*dx,w+.043),
                 (u+dx,v+dy,w+dz),(u+.56*dy,v-.56*dx,w-.026),c)

def soften_tree(quad, key, v, col):
    # Vary species and habit. Keep the existing tree's lower branches as
    # the core, with lateral sprays extending asymmetrically into the light.
    serial=int(key.split()[1])
    rng=Random(224+serial)
    lo,hi=v.min(axis=0),v.max(axis=0)
    x,y,z=[float(q) for q in (lo+hi)*.5]
    r=float(hi[0]-lo[0])*.5
    palette=[(.074,.149,.033),(.048,.139,.06),(.134,.197,.042),(.096,.187,.047),(.057,.127,.025)]
    green=rng.choice(palette)
    v[:,2]=lo[2]+(v[:,2]-lo[2])*rng.uniform(.93,1.19)
    col[:,:3]=col[:,:3]*.28+tuple(.51*k for k in green)
    bias=rng.uniform(-.24,.27)
    v[:,0]+=bias*(v[:,2]-z)
    spray(quad,rng,(x+bias*r,y+.2,z+.18*r),r*rng.uniform(.75,.99),green,34,95,.152)
    spray(quad,rng,(x+.55,y-.46,z+.64*r),r*.47,tint(green,1.27),12,65,.143)

def inside(p,x,y):
    hit=False
    ax,ay=p[-1]
    for bx,by in p:
        if (ay>y)!=(by>y) and x<(bx-ax)*(y-ay)/(by-ay)+ax:hit=not hit
        ax,ay=bx,by
    return hit

def planting(quad):
    rng=Random(36)
    R=rng.random
    def pointcloud(p,per_metre):
        x,y=zip(*p);ox,oy=min(x),min(y)
        w=max(x)-ox;d=max(y)-oy
        for _ in range(round(w*d*per_metre)):
            a,b=ox+w*R(),oy+d*R()
            if inside(p,a,b):yield a,b
    beds=json.loads(Path('data/plan.json').read_text())['areas']
    for area in beds:
        p=area['pts']
        if area['kind']!='garden' or not all(-28<x<21 and -39<y<53 for x,y in p):continue
        # Groundcover in clumps, with seed heads rising over the darker understory.
        for x,y in pointcloud(p,10.8):
            if not all(inside(p,x+dx,y+dy) for dx,dy in [(0,.22),(.22,0),(-.22,0),(0,-.22)]):continue
            field=sin(.83*x+1.47*y)+.71*sin(2*x-.43*y)+.39*cos(y*3)
            sunpatch=.85+.21*sin(x*1.33-y)
            meadow=field<-.27
            purple=field>.78
            height=(.49+.49*R() if meadow else .27+.29*R())
            tone=(.211,.24,.063) if meadow else (.048,.119,.045) if purple else (.107,.169,.027)
            leaves=tint(tone,sunpatch*(.74+.51*R()))
            for k in range(15):
                a=k*2.4+R()*.5
                length=.09+.32*R()
                h=height*(1.16-length*1.18)*(.67+.63*R())
                dx=cos(a)*length;dy=sin(a)*length
                r=(.061 if meadow else .21)*(.69+.65*R())
                mx=x+.5*dx;my=y+.5*dy
                quad('leaves',(x-.035*dy,y+.035*dx,.388),(mx-r*dy,my+r*dx,.45+.87*h),
                     (x+dx,y+dy,.394+h),(mx+r*dy,my-r*dx,.424+.7*h),tint(leaves,.64+.71*R()))
            if R()<.47:
                # Drift of coneflowers, gold rudbeckia, lavender and straw-coloured sedges.
                tone=(.54,.216,.494) if purple else (.68,.478,.175) if meadow else (.88,.283,.056)
                if R()<.18:tone=(.94,.826,.57)
                for k in range(6):
                    dx=(R()-.5)*.41;dy=(R()-.5)*.41
                    a=x+dx;b=y+dy;c=.44+height*(.93+.31*R())
                    quad('leaves',(x-.011,y,.43),(x+.011,y,.43),(a+.009,b,c),(a-.009,b,c),(.163,.169,.05))
                    if meadow or purple:
                        quad('leaves',(a,b,c-.03),(a+.049,b+.02,c+.08),
                            (a+.049,b,c+.172),(a-.036,b-.034,c+.066),tint(tone,.73+.39*R()))
                    else:
                        size=.054+.034*R()
                        quad('leaves',(a-size,b,c-.024),(a,b-size,c),(a+size,b,c-.034),(a,b+size,c+.024),tone)
        for x,y in pointcloud(p,.34):
            if all(inside(p,x+dx,y+dy) for dx,dy in [(0,.72),(.72,0),(-.72,0),(0,-.72)]):
                spray(quad,rng,(x,y,.78),.53,(.064,.15,.048),6,34,.119)
    # A very low sward on the western lawn. The smooth base under the blades
    # provides coverage at distance and keeps the pedestrian foot plane intact.
    lawn=[(-23,-38),(-10,-38),(-8,-32),(-13,-28),(-23,-28)]
    for x,y in pointcloud(lawn,48):
        color=tint((.091,.158,.049),.72+R()*.42+.24*cos(y*.89+x*.95))
        quad('leaves',(x-.088,y-.026,.025),(x+.061,y-.029,.026),
             (x+.072,y+.052,.055+R()*.048),(x-.049,y+.069,.081),color)

def apartment_trim(quad,v,name):
    """Fine cast stone sills and brick reveals on the two nearer apartment blocks."""
    if not name.startswith(('Louis Kamper Apts','Washington Blvd. Apts')):return
    x,y,z=map(float,v[0])
    dx,dy=float(v[1,0]-x),float(v[1,1]-y)
    W=hypot(dx,dy)
    if W<.25 or z<4 or z>64:return
    H=float(v[2,2]-z);dx/=W;dy/=W
    if (52-x)*dy-(-60-y)*dx<0:return
    def p(s,t,b):return x+s*dx+dy*b,y+s*dy-dx*b,z+t
    def strip(l,r,b,t,d,c):
        quad('stone',p(l,b,d),p(r,b,d),p(r,t,d),p(l,t,d),c)
        quad('stone',p(l,t,.01),p(r,t,.01),p(r,t,d),p(l,t,d),c)
        for s in (l,r):quad('stone',p(s,b,.01),p(s,b,d),p(s,t,d),p(s,t,.01),c)
    high=name.startswith('Louis')
    stone=(.409,.357,.262) if high else (.29,.231,.168)
    brick=(.28,.199,.132) if high else (.135,.077,.039)
    strip(-.14,W+.14,-.143,.02,.57,stone)
    strip(-.08,W+.08,H-.01,H+.17,.45,brick)
    if high:
        strip(-.3,-.105,-.95,H+.34,.53,stone)
        strip(.14,W-.14,-.73,-.38,.426,brick)
    else:
        strip(-.265,-.12,-.94,H+.47,.48,brick)
        if 20<z<23 or 39<z<42:strip(-.5,W+.5,-.45,-.23,.68,stone)
