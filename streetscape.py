"""Architectural and landscape details for the fixed Stott view, in metres."""
import math, random
import numpy as np
from math import sin,cos,pi

def skyline(quad,v,sun):
    a,b,c,d=v.astype(float)
    length=np.linalg.norm(b-a)
    height=c[2]-a[2]
    if length<2 or height<4:return
    dx,dy=(b[:2]-a[:2])/length
    if (a[0]-52)*dy-(a[1]+60)*dx>0 or min(a[0],b[0])>57 or max(a[1],b[1])< -65:return
    rng=random.Random(int(13*a[0]+37*b[1]))
    R=rng.random
    pitch=rng.choice([2.8,3.2,4.1,4.4])
    cols=max(1,round(length/pitch));rows=max(1,round(height/3.58))
    if cols*rows>4000:return
    def pt(u,y,t):
        return (a[0]+u*dx*length/cols+dy*t,a[1]+u*dy*length/cols-dx*t,a[2]+y*height/rows)
    def panel(x,y,w,h,t,col,mat='lit'):
        quad(mat,pt(x,y,t),pt(x+w,y,t),pt(x+w,y+h,t),pt(x,y+h,t),col)
    w=rng.choice([.47,.58,.73,.89]); band=w>.7
    far=math.hypot(a[0],a[1])>310
    cool=np.array(rng.choice([(.42,.57,.78),(.56,.66,.8),(.55,.6,.68)]))
    trim=np.array(rng.choice([(.16,.123,.087),(.28,.23,.19),(.09,.08,.072)]))
    panel(0,rows-.29,cols,.28,.12,trim,'stone')
    for j in range(rows):
        level=.8+.4*R()
        if band or j in (1,rows-2):
            panel(0,j,cols,.11,.105,trim,'stone')
        on=R()**2
        for i in range(cols):
            l=i+(.5-w*.5)
            lit=not sun and R()<.045+.41*on
            light=rng.choice([(1,.6,.29),(1,.75,.56),(.8,.9,1)])
            base=np.array(light)*(.14+.6*R()**3) if lit else cool*level*(.29 if sun else .056)*(.52+R()*.84)
            panel(l,j+.19,w,.63,.08,base)
            if not far:
                panel(l-.023,j+.152,w+.046,.041,.13,trim,'stone')
                if w>.53:
                    panel(i+.48,j+.19,.038,.63,.105,trim*.36,'iron')
                if lit:panel(l,j+.2,w,.23,.095,base*.36)

def crown(name,verts,col,quad):
    """A series of irregular off-centre sprays above the original branch mesh."""
    rng=random.Random(int(name.split()[1])*23)
    R=rng.random
    lo=verts.min(0);hi=verts.max(0)
    x,y,z=(lo+hi)*.5
    radius=(hi[0]-lo[0]+hi[1]-lo[1])*.25
    height=(hi[2]-lo[2])*.5
    size=.88+.32*R()
    verts[:,2]=lo[2]+(verts[:,2]-lo[2])*size
    green=rng.choice([(.105,.218,.042),(.14,.24,.038),(.055,.153,.042),(.084,.193,.05)])
    col[:,:3]*=[1.19,1.12,.96]
    for i in range(20):
        theta=i*2.399+R()*.5
        d=radius*(.28+R()*.59)
        X=x+d*cos(theta);Y=y+d*sin(theta)
        Z=z+height*(1.39-d/radius+.68*(R()-.55))*size
        rad=radius*(.19+.31*R())
        tone=.6+R()*.78
        for j in range(75):
            a=R()*2*pi; h=R()*2-1; dr=rad*(.38+R()*.65)
            r=dr*math.sqrt(1-h*h)
            u=X+r*cos(a);v=Y+r*sin(a);w=Z+h*dr
            leaf=.063+.105*R()
            dx=leaf*cos(a);dy=leaf*sin(a);dz=leaf*(2*R()-1)
            light=(.68+.38*h+.48*R())*tone
            quad('leaves',(u-dx,v-dy,w-dz),(u-.62*dy,v+.62*dx,w+.035),
                 (u+dx,v+dy,w+dz),(u+.62*dy,v-.62*dx,w-.025),tuple(t*light for t in green))

def dress(quad,lamp,sun):
    rng=random.Random(1224)
    R=rng.random
    tar=(.073,.068,.066);metal=(.29,.305,.306);black=(.024,.027,.031)
    zinc=(.4,.389,.35); ash=(.185,.16,.147);clay=(.19,.084,.043)
    def xyz(x,y,z):return (ox+ux*x-uy*y,oy+uy*x+ux*y,z)
    def box(x,y,z,w,d,h,c=metal,m='iron'):
        p=[xyz(x+i*w,y+j*d,z+k*h) for k in (0,1) for i,j in [(0,0),(1,0),(1,1),(0,1)]]
        quad(m,*p[4:],c)
        if h>0:
            for i in range(4):
                j=(i+1)%4
                quad(m,p[i],p[j],p[j+4],p[i+4],c)
    def stack(x,y,z,r,h):
        for j in range(12):
            def p(i,d,H):return xyz(x+d*cos(i*pi/6),y+d*sin(i*pi/6),z+H)
            quad('iron',p(j,r,0),p(j+1,r,0),p(j+1,r,h),p(j,r,h),metal)
            quad('iron',p(j,r+.04,h),p(j+1,r+.04,h),p(j+1,r+.04,h+.12),p(j,r+.04,h+.12),ash)
    def cooler(x,y,h,l):
        box(x-.13,y-.12,h,2.3,l+.24,.24,tar)
        box(x,y,h+.24,2,l,1.1,zinc)
        box(x-.04,y-.04,h+1.34,2.08,l+.08,.065,metal)
        for f in range(int(l/1.4)):
            yy=y+.82+f*1.48
            stack(x+1,yy,h+1.405,.54,.055)
            for j in range(14):
                a=j*pi/7;b=(j+1)*pi/7
                def vent(t,r):return xyz(x+1+cos(t)*r,yy+sin(t)*r,h+1.47)
                quad('iron',vent(a,.05),vent(a,.54),vent(b,.54),vent(b,.05),black)
            for i in range(-4,5):box(x+.09*i+1,yy-.39,h+1.48,.018,.78,.019,ash)
        for a in range(6):
            box(x+1.997,y+.18,h+.35+a*.139,.027,l-.36,.081,black)
            box(x+.12,y-.01,h+.35+a*.139,1.76,.032,.081,black)
        box(x+2,y+.4,h+.24,2.7,.65,.57,metal)
        box(x+4.4,y+.4,h,.55,.65,.81,metal)
        for j in range(4):box(x+2.3+.64*j,y+.37,h+.81,.052,.71,.055,zinc)
    # Farwell, Malcomson, Bamlet, low store, 1211-13 and the Albert.
    for ox,oy,ux,uy,L,W,h in [(-64,10,1,0,30,37,31.1),(-64,-25,1,0,29,15,23.7),
                                 (-64,48,1,0,29,17,24.2),(-63,-45,1,0,28,12,5.7),
                                 (-63,-31,1,0,28,5,22.2),(17.95,21.75,.497,-.868,46,28,49.2)]:
        for j in range(1,int(W/1.6)):
            box(1,j*1.6,h+.026,L-2,.053,0,tar,'plain')
        for i in range(17):
            box(2+R()*(L-6),1+R()*(W-2.9),h+.035,1+2*R(),.35+R(),.018,rng.choice([ash,tar]),'roof')
        cooler(4,1.35,h,2.98 if W>6 else 1.55)
        if W<6:continue
        for j in range(3):
            stack(6+j*.7,W-2,h,.197,1.8+R()*.7)
        for j in range(1,6):
            box(L-4-j*.73,2,h,.36,.54,.24,ash)
            stack(L-3.82-j*.73,2.27,h+.24,.095,.23+R()*.37)
        cooler(10,W-5.71,h,3.25)
        box(10,2.5,h,.13,W-7,.26,metal)
        if h==31.1:
            # The central glazed roof catches the sky above the light court.
            box(9.7,10,h,10,15,.66,ash,'stone')
            for i in [-1,1]:
                for j in range(12):
                    y=10+j*1.25
                    def p(u,v):return xyz(14.7+u*i,v,h+2.35-.31*u)
                    quad('iron',p(0,y),p(5,y),p(5,y+1.19),p(0,y+1.19),(.13,.178,.209))
                    quad('iron',p(0,y+1.19),p(5,y+1.19),p(5,y+1.25),p(0,y+1.25),zinc)
                for y in [10,25]:quad('iron',p(0,y),p(5,y),xyz(14.7+5*i,y,h+.65),xyz(14.7,y,h+.65),ash)
            for j in range(4):box(9.7,10+j*4,h+.68,10,.06,.055,metal)
            cooler(2,19,h,5.7)
        if h==49.2:
            for i in range(3):cooler(19+i*5.5,6,h,4.3)
            box(8,2,h,.52,17,.65,metal)
            box(8,19,h,26,.52,.65,metal)
            for i in range(20):box(8+i*1.3,18.97,h+.65,.06,.58,.05,zinc)
    ox=oy=uy=0;ux=1
    # Wall coping, rainwater pipes and isolated service alley lamps.
    for x0,y0,h in [(-63.7,9.46,16.2),(-63.4,-31.98,21.9)]:
        for j in [0,7.5,21.4,28.6]:
            box(x0+j,y0-.15,0,.18,.18,h,ash)
            for k in range(2,int(h),3):box(x0+j-.03,y0-.18,k,.24,.22,.08,black)
        for k in [3.5,17,25.4]:
            box(x0+k,y0-.37,4.35,.56,.42,.19,black)
            if not sun:lamp((x0+k,y0-.7,4.25),81,.35,(1,.56,.265))
    # Different light temperatures for pools from shops and café awnings.
    if not sun:
        for x,y,power in [(-33,-40,190),(-33,-27,125),(-33,-11,100),(-33,-18,125),(-33,52,80),(-33,59,125),(-54,-46.9,115),(-39,-46.9,115)]:
            lamp((x,y,2.85),power,1.15,(1,.51,.215))
        for x,y in [(-19,2),(-23,30),(-9,-19),(9,-26),(-5,14)]:
            lamp((x,y,4.45),100,.65,(1,.56,.22))
    # Narrow stone inlay along the broad brick promenade.
    for x in [-27.95,-24.2]:
        for i in range(66):
            box(x,-38+i*1.42,.024,.136,1.39,0,(.316,.25,.18),'stone')
    for i in range(18):
        y=-40+i*5.26
        box(-29.9,y,.026,1.75,.43,0,tar)
        for j in range(12):box(-29.8+.13*j,y+.03,.029,.042,.37,0,ash)
    # Street utility covers set flush with the asphalt.
    for x,y in [(14,-2.6),(3.28,20),(-7.25,43),(-23,-54.1),(-59,-51.9)]:
        for j in range(20):
            def cover(t,r):return (x+cos(t*pi/10)*r,y+sin(t*pi/10)*r,.029)
            quad('iron',cover(j,.02),cover(j,.46),cover(j+1,.46),cover(j+1,.02),tar)
            quad('iron',cover(j,.44),cover(j,.48),cover(j+1,.48),cover(j+1,.44),black)

    # Additional masses in the haze beyond the edge of the surveyed block.
    for x,y,w,d,h in [(-40,299,44,29,54),(8,344,32,35,62),(38,367,24,25,103),(-76,379,43,41,94),(-5,421,63,39,78),(-122,419,42,34,100),(71,421,51,59,66)]:
        box(x,y,0,w,d,h,ash,'stone')
        box(x+w*.2,y+d*.3,h,w*.42,d*.42,3.5,tar,'stone')
        skyline(quad,np.array([(x,y,0),(x+w,y,0),(x+w,y,h),(x,y,h)]),sun)
    # A few slender poles and suspended signals mark the junctions.
    def signal(x,y,angle,red):
        for side in [-1,1]:
            box(x-.16,y-.14,5.15,.32,.28,1.18,(.49,.32,.06))
            for i in range(3):
                on=(i==2 if red else i==0)
                c=[(.05,2.7,1.3),(.85,.35,0),(5,.08,.008)][i] if on else black
                z=5.21+.38*i
                if angle:box(x+.16*side,y-.11,z,.046,.22,.23,c,'lit')
                else:box(x-.11,y+.16*side,z,.22,.046,.23,c,'lit')
    for x,y in [(-24,-48.1),(-24,-59.63),(-33.1,67.65),(-14.9,75.7),(-32,80.8)]:
        stack(x,y,.03,.098,6.8)
        box(x-.22,y-.15,.03,.44,.3,.8,black)
    for X,Y,U,V,a in [(-24,-48.1,-24,-59.63,1),(-33.1,67.65,-14.9,75.7,0)]:
        for i in range(14):
            def wire(t,b):return (X+t*(U-X),Y+t*(V-Y),6.85-1.66*t*(1-t)+b)
            quad('iron',wire(i/14,0),wire(i/14,.041),wire((i+1)/14,.041),wire((i+1)/14,0),black)
        for f in [.34,.67]:signal(X+(U-X)*f,Y+(V-Y)*f,a,False)
    # Thin tire wear, storm drains, patched asphalt and curb paint.
    for j in range(54):
        x=-98+1.5*j
        y=-53.55+(x/120)
        for dy in [-3.9,3.9]:
            if j%12==0:
                box(x,y+dy,.047,.49,.39,.015,black)
                for k in range(5):box(x+.09*k,y+dy,.065,.046,.39,.01,ash)
        if R()<.29:box(x,y-3.4+R()*6,.043,.18+R()*.72,.29+R()*.83,0,(.047,.047,.054),'plain')
    # Small occasional planted terraces along the edge of the brick.
    for x,y in [(-26.23,-31),(-26.23,-20),(-26.23,-7.5),(-26.23,5.2),(-26.23,35),(-26.23,46)]:
        box(x-.37,y-.79,.03,.74,1.58,.51,clay,'stone')
        box(x-.39,y-.81,.53,.78,1.62,.07,ash)
        for i in range(82):
            u=x+R()*.88-.44;v=y+R()*1.72-.86;z=.57+R()*.31
            c=rng.choice([(.11,.18,.03),(.24,.35,.04),(.027,.095,.025),(.51,.028,.012)])
            quad('leaves',(u-.12,v,z-.17),(u,v-.09,z),(u+.13,v,z+.06),(u,v+.15,z),c)

    # Two short strings above the outdoor seating, with the poles at
    # the edges of the planted strip. Keep the walking paths open.
    for y in [-3,13,31]:
        stack(-26,y,0,.046,4.47)
    for y0,y1 in [(-3,13),(13,31)]:
        for j in range(28):
            def cable(f,b):
                return (-26+.27*sin(f*pi),y0+(y1-y0)*f,4.46-2.75*f*(1-f)+b)
            quad('iron',cable(j/28,0),cable(j/28,.025),cable((j+1)/28,.025),cable((j+1)/28,0),black)
            if j%2:
                x,y,z=cable(j/28,0)
                box(x-.052,y-.052,z-.15,.104,.104,.123,(8,4.18,1.38) if not sun else zinc,'lit' if not sun else 'plain')
                if not sun and j%6==1:lamp((x+.18,y,z-.25),42,.34,(1,.51,.19))
    if not sun:
        for x,y in [(-13,-26),(-14.5,8),(-14,-40),(0,-41.8),(-4.6,17),(-12.6,32),(-20.8,47.5),(17.6,-30),(-26,-22),(-26,31)]:
            lamp((x+.7,y-.5,4.5),183,.65,(1,.68,.36))
        for x,y in [(-22.5,27.5),(-24,21),(-20.6,16.4),(-23.4,9.8),(-19.4,2.6),(-22.8,-4.6)]:
            lamp((x+.27,y,1.28),30,.33,(1,.57,.23))
        for x,y in [(-9,-7),(-15,-18),(1,-23),(7,-9),(-1,6),(-18,39)]:
            lamp((x,y,.69),43,.26,(1,.64,.325))
        for x,y in [(-52,-48),(-83,-48),(-15,-48),(-43,68),(-30,68),(-13,80)]:
            lamp((x,y,5.78),465,.49,(1,.66,.37))
