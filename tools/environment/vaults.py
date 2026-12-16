"""Blender 4.5, run from repo root. Local axes in game metres, south faces +Z."""
from timber import (bpy, Vector, Path, pi, atan2, sin, cos, rng, box, beam, poly, finish,
                    barrel, crate, iron, gold, wood, oak, trim, lime, red, sage, stone)

def limb(a, b, r, s, colour, n=8):
    a, b = Vector(a), Vector(b)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    ring = [u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for i in range(n)]
    poly([p+d*k for p,k in [(a,r),(b,s)] for d in ring],
         [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)] +
         [tuple(reversed(range(n))), tuple(range(n,2*n))],colour)

def vine(path, r, c):
    for i,(a,b) in enumerate(zip(path,path[1:])):
        limb(a,b,r,r*.77,c)
        r *= .77

def crown(x,y,z,r,c):
    limb((x,y-r*.43,z),(x,y,z),r*.48,r,c)
    limb((x,y,z),(x,y+r*.57,z),r,r*.35,c)

def fungi(x,y,z,r):
    limb((x,y,z),(x+.07,y+r*1.7,z),.04,.033,'ffdc7a')
    limb((x+.07,y+r*1.5,z),(x+.07,y+r*2.1,z),r,r*.39,'ffab28')

# Root vault. A cut in the terrain falls three metres between Z +6 and -4.
bark='64402a'
earth='624532'
moss='76843a'
def floor(z):
    return max(-3,min(0,.3*(z-6)))

for side in [-1,1]:
    for i in range(19):
        z=6.5-i
        w=1.56 if z>-5 else 3
        box(side*(w+1.5),-1.4,z,3,5.4,1.04,earth)
        for j in range(4):
            crown(side*(w+.17),floor(z)+j*.8,z,.48+rng.random()*.21,rng.choice([earth,bark,'77604a']))
        if i%2==0:
            vine([(side*w,1,z),(side*(w-.3),.46,z+.2),(side*(w-.4),floor(z)+.39,z-.2),(side*(w-.74),floor(z),z+.18)],.19,wood)
            for j in range(3):
                fungi(side*(w-.67+rng.random()*.32),floor(z)-.05,z+j*.18,.12+rng.random()*.14)
    for z in [5,-4]:
        # Slit is 82 cm wide. A shoulder of roots blocks the high route.
        base=floor(z)
        box(side*1.18,-1.35,z,1.54,5,.36,bark)
        vine([(side*1.28,1,z+.4),(side*.68,base+.9,z+.24),(side*.65,base,z+.44)],.26,oak)
    for z in range(-12,7,2):
        crown(side*4.35,1,z,2.25,rng.choice([moss,'55652e','729143']))
box(0,-1.25,-12,7,5,.8,earth)
box(0,1.45,-2.5,7,1,19,earth)
for i in range(36):
    crown(rng.uniform(-3,3),1.96,rng.uniform(-11,5),1.43,rng.choice([moss,'547139','64893a']))
for z in [5,-4]:
    bottom=floor(z)+.78
    box(0,(bottom+1.1)/2,z,1,1.1-bottom,.36,bark)
    limb((-.83,bottom+.14,z+.22),(.83,bottom+.14,z+.22),.12,.14,wood)
limb((-1.7,-1.66,0),(1.7,-1.66,0),.32,.38,wood)
# Hollow veteran tree with a split bole and radial buttresses.
for i in range(12):
    a=(i+.5)*pi/6
    x,z=sin(a),cos(a)
    vine([(x,6,3+z),(x*1.9,3.3,3+z*1.9),(x*3,2,3+z*3),(x*4.6,.35,3+z*4.6),(x*6,-.23,3+z*6)],.73,bark if i%2 else wood)
    if i%2:
        vine([(0,4,3),(x*1.65,7,3+z*1.65),(x*4,9,3+z*4)],.98,bark)
        for j in range(4):
            crown(x*4+rng.uniform(-2,2),9+rng.random()*2,3+z*4+rng.uniform(-2,2),3.35,rng.choice(['43763f','699441','385f35']))
limb((0,2,3),(0,11,3),2.23,.83,bark)
crown(0,12,3,4.6,'689743')
finish('BriarVault',0)

# Fern fans, radial fungus shelves and weathered rootlets around the mouth.
def fern(x,y,z,size):
    for i in range(9):
        a=i*2.4
        length=size*rng.uniform(.48,1.12)
        tip=Vector((sin(a),rng.uniform(.38,1.1),cos(a)))*length
        center=Vector((x,y,z))+tip*.54+Vector((0,length*.28,0))
        wing=Vector((cos(a),0,-sin(a)))*length*.125
        poly([(x,y,z),center-wing,center+Vector((0,.035,0)),center+wing,Vector((x,y,z))+tip],
             [(0,1,2),(0,2,3),(1,4,2),(2,4,3),(2,1,0),(3,2,0),(2,4,1),(3,4,2)],
             rng.choice(['7a9d3c','507a2c','a3b753']))

for side in [-1,1]:
    for i in range(18):
        x=side*rng.uniform(1.4,5)
        z=rng.uniform(7,9.4)
        crown(x,.13,z,.24+rng.random()*.42,rng.choice([stone,moss,'997556']))
        fern(x,.25,z,rng.uniform(.47,1.14))
    for i in range(10):
        x=side*(.8+i*.43)
        crown(x,1.45,7,.52+rng.random()*.56,moss)
        vine([(x,1.64,7.44),(x+.14,.99,7.55),(x-.12,.39,7.71),(x+.3,.05,8.55)],.17,bark)
        fungi(x,.15,7.76,.22)
    for i in range(14):
        x=side*rng.uniform(.91,2.8)
        z=rng.uniform(-11,-6)
        fungi(x,-3,z,rng.uniform(.1,.38))
        crown(x,-2.96,z,.26,rng.choice([moss,stone,earth]))
    for i in range(9):
        x=side*(.62+i*.28)
        vine([(x,1,-11.45),(x-.4,-.55,-11.26),(x+.17,-2.12,-11.5),(x+.36,-3,-10.4)],.22,wood)
finish('BriarFerns',0)

# Arched slatted lid, hinge origin on the back edge. Brass corners and lock.
for j in range(9):
    a=(j+.5)*pi/9
    box(0,.29*sin(a),.42+.42*cos(a),1.43,.072,.16,oak,tilt=-atan2(.29*cos(a),.42*sin(a)))
    for x in [-.51,.51]:
        box(x,.32*sin(a),.42+.45*cos(a),.112,.07,.17,iron,tilt=-atan2(.32*cos(a),.45*sin(a)))
        if j%2: box(x,.362*sin(a),.42+.49*cos(a),.055,.06,.064,gold)
for side in [-1,1]:
    for i in range(7):
        z=.06+i*.12
        h=.285*(1-((z-.42)/.43)**2)**.5
        box(side*.67,h*.5,z,.085,h,.12,wood)
box(0,-.058,.89,.17,.31,.054,gold)
box(0,-.1,.93,.075,.08,.04,trim)
finish('TreasureLid',0)

# Caravanners' canvas, seams, pennants, cart with broken spokes, strapped stores.
for s in [-1,1]:
    x=s*5
    z=s*2
    for k in [-1,1]:
        for j in range(12):
            box(x+k*1.22,1.66,z-2.75+j*.5,4.05,.075,.51,'e1bb86' if j%3 else 'c69968',-k*.91)
        for end in [-3,3]:
            beam(x,3.35,x+k*2.53,0,z+end,.13,trim)
            beam(x,3.22,x+k*3.16,0,z+end,.045,lime)
    for end in [-3,3]:
        box(x,1.74,z+end,.13,3.49,.13,wood)
    box(x,3.31,z,.17,.18,6.42,trim)
    for i in range(8):
        box(x-2.1+i*.6,.72,z-3,.61,1.45,.09,'b08b62')
    crate(x-.72,0,z+1.65,1.06)
    barrel(x+.8,0,z+1.8)
    box(x,2.56,z+3.1,.74,1.42,.055,red)
    box(x,2.55,z+3.14,.39,.39,.05,gold,pi/4)
for s in [-1,1]:
    for j in range(4):
        box(2+s*.9,1.22+.22*j,9,.09,.2,3.2,oak if j%2 else wood)
    for z in [7.65,10.35]:
        box(2+s*.95,1.37,z,.13,1.26,.13,trim)
    for i in range(18):
        a=i*pi/9
        x=2+s*1.09
        if s==1 and i in (3,4):continue
        limb((x,.83+.79*sin(a),9+.79*cos(a)),(x,.83+.79*sin(a+pi/9),9+.79*cos(a+pi/9)),.098,.098,trim)
        if i%2:limb((x,.83,9),(x,.83+.76*sin(a),9+.76*cos(a)),.05,.05,oak)
    box(2+s*.72,.56,11.94,.13,.13,3,wood,tilt=.34)
box(2,.98,9,1.87,.22,3.25,wood)
limb((.72,.83,9),(3.28,.83,9),.19,.19,iron)
barrel(2,1.09,8.1)
crate(2,1.09,9.64,1.24)
crate(-2,0,8.3,1.1)
barrel(-3.1,0,8.6)
for s in [-1,1]:
    vine([(s*2,0,-10),(s*1.55,.88,-9.9),(0,1,-10),(-s*.73,.8,-10.38)],.53,bark)
    for i in range(7):
        crown(s*rng.uniform(.3,2.1),.98,-10+rng.uniform(-.6,.2),.66,moss)
finish('LostCaravan',0)
for s in [-1,1]:
    for j in range(18):
        x=s*rng.uniform(1.3,3.65)
        z=rng.uniform(-11.6,-8.1)
        fern(x,0,z,rng.uniform(.55,1.32))
        crown(x,.1,z,rng.uniform(.12,.45),rng.choice([earth,stone,moss]))
    for i in range(8):
        vine([(s*.33,1.22,-10),(s*1.4,.86,-9.8),(s*2,.22,-9+i*.21),(s*3,0,-8+i*.32)],.175,bark)
    for i in range(9):
        fern(s*rng.uniform(2.6,6),0,rng.uniform(5.5,8),.62)
    for i in range(10):
        z=9.5-i*1.8
        for k in range(4):
            box(s*.32+.11*sin(k*1.4),.018,z+.13*cos(k*1.4)+.46*s,.1,.016,.12,'6f5135')
finish('CaravanTrack',0)
box(0,.3,0,1.09,.58,.84,lime)
for s in [-1,1]:box(.32*s,.3,0,.065,.63,.89,trim)
box(0,.3,0,1.12,.64,.052,wood)
finish('FieldParcel')
for i in range(12):
    crown(rng.uniform(-.63,.63),.25,rng.uniform(-.29,.28),.47,rng.choice([moss,earth,'956332']))
finish('LeafDrift',0)

# Split crown lookout. Deck is the model datum. Open southern flight bay.
slates=['416071','506679','5e7686','374d60']
stones=['968675','ab9e84','948c81','85786b','b9a78b']
for j in range(32):
    for i in range(22):
        a=(i+.5*(j%2))*pi/11
        r=4.4+(.22 if j%8==7 else 0)
        box(r*sin(a),-24+j*.72,r*cos(a),1.34,.71,.94,rng.choice(stones),yaw=a)
    if j%4==0:
        a=j*2.4
        vine([(5*sin(a),-1,5*cos(a)),(5.1*sin(a),-5,5.1*cos(a)),(5*sin(a),-9,5*cos(a))],.19,moss)
for i in range(24):
    a=i*pi/12
    limb((4.3*sin(a),-5,4.3*cos(a)),(7*sin(a),-1,7*cos(a)),.52,.61,stone)
limb((0,-1.54,0),(0,0,0),6.97,7.55,stone,32)
for i in range(24):
    a=i*pi/12
    box(7.34*sin(a),-.57,7.34*cos(a),1.96,.62,.54,rng.choice(stones),yaw=a)
for i in range(-6,7):
    for j in range(-6,7):
        if i*i+j*j<=41:box(i*1.08,.022,j*1.08,1.07,.044,1.07,rng.choice(stones))
for s in [-1,1]:
    for z in [-4,0,4]:
        x=s*5
        box(x,4,z,.5,8,.5,trim)
        for y in [.5,1,7.1,7.55]:
            box(x,y,z,.75,.26,.75,iron if y==1 else oak)
        beam(x,5.2,x-s*2.5,7.65,z,.32,wood)
        if z==4:
            box(x,4.56,z+.54,.55,.81,.49,'ffba42')
            for y in [4.1,5]:box(x,y,z+.54,.72,.14,.68,iron)
    for j in range(10):
        for i in range(8):
            box(s*5,j*.76+.38,-3.5+i,.83,.75,.99,rng.choice(stones))
    for row in range(11):
        for col in range(14):
            box(s*(row+.5)*.57,11.9-row*.41,-5.3+col*.81,.85,.14,.84,rng.choice(slates),-s*.62)
    for z in [-5.4,4.9]:
        beam(0,12,s*6.35,7.41,z,.39,oak)
        box(0,7.68,z,12,.39,.44,trim)
    for z in [-3,0,3]:
        box(s*4.43,4,z,.1,4,1.5,red)
        box(s*4.35,4,z,.08,.82,.82,gold,tilt=.785)
    box(s*2.97,1.66,-2.7,4,3.32,.42,stone)
for j in range(11):
    for i in range(10):
        box(i-4.5,j*.73+.37,-5,.99,.72,.88,rng.choice(stones))
for i in range(12):
    a=pi*i/6
    box(2.5*sin(a),.054,1+2.5*cos(a),1.32,.018,.16,gold,yaw=a)
box(-2,.42,.4,1.18,.84,.95,wood)
for s in [-1,1]:
    box(-2+s*.42,.52,.4,.15,1.03,1,iron)
    limb((-2+s*.45,1,.4),(-2+s*.61,1,.4),.26,.26,gold)
# Arch surrounds, weathered courses and chain guides.
for side in [-1,1]:
    for j in range(6):
        box(side*1.34,.3+j*.55,-2.41,.58,.53,.36,rng.choice(stones))
    for j in range(8):
        box(side*3.19,.21+j*.414,-2.47,2.84,.398,.19,rng.choice(stones))
    for i in range(12):
        box(side*1.14,3.29+.36*i,-2.57,.09,.29,.11,iron)
    for a in range(4):
        x=side*(2.8+.54*a)
        vine([(x,7.74,4.99),(x+.18,7,5.15),(x,6.2,5.23)],.093,moss)
        for j in range(6):
            crown(x+.14*sin(j*2),7.58-j*.27,5.17,.285,moss)
    for z in [-4,0,4]:
        box(0,7.71,z,10,.38,.33,wood)
        beam(0,11.26,side*4.95,7.65,z,.33,trim)
    for y in [4.23,4.86]:
        box(side*5,y,4.55,.57,.05,.55,trim)
    for j in [-1,1]:
        box(side*5+j*.26,4.56,4.79,.045,.87,.04,iron)
barrel(3.93,.06,-1.6)
crate(3.24,.06,-1.74,.81)
finish('CloudBastion',0)
for i in range(7):box(-.9+i*.3,1.61,0,.095,3.22,.14,iron)
for y in [.28,1.5,3.1]:
    box(0,y,0,2,.13,.18,gold)
finish('Portcullis')
bpy.ops.export_scene.gltf(filepath=str(Path("public/environment/secrets.glb").resolve()),
    export_format="GLB", export_vertex_color="ACTIVE",export_yup=True,export_animations=False)
