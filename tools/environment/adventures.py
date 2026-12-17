"""Companion meshes for the civil Solarium, caravan and Sedge hardware."""
from timber import (Path, bpy, pi, sin, cos, box, beam, finish, gold, lime,
                    red, oak, trim, iron, wood, stone, rng, sage)

# A jammed, iron-strapped door with a low central crawl opening.
for s in [-1, 1]:
    for i in range(7):
        box(s*(i+.5)*.25, 1.65, 0, .245, 3.3, .29, wood)
    for y in [.24, 1.46, 2.97]:
        box(0, y, s*.17, 3.5, .13, .08, iron)
        for i in range(-4, 5):
            box(i*.39,y,s*.23,.066,.066,.07,gold)
    beam(s*1.59,.28,0,1.5,.19,.14,oak)
finish('FloodDoor',0)
for s in [-1,1]:
    for j in range(9):
        for i in range(6):
            box(5.65*s,.32+j*.64,i*1.49-3.8,.7,.637,1.48,rng.choice([stone,'968571','766d61']))
    box(s*1.34,.32,3.69,1.06,.64,1.54,stone)
    box(s*1.34,.32,5,1.06,.64,1.21,stone)
    for i in range(9):
        box(s*rng.uniform(1.21,1.62),.82,5.05+rng.uniform(-.48,.45),.61,.62,.74,stone,.41*i)
    box(s*1.36,1.6,5,.35,2.18,1.44,trim)
box(0,2.7,5,3,.47,1.37,stone)
box(0,4.52,-.1,11.42,.46,8.1,'554938')
box(0,2.55,-4.27,5.3,5.2,.74,stone)
finish('TempleCollapse',0)

# Field signs, wrap and journal.
box(0,.51,0,.91,1.02,.61,red)
for w,h in [(.5,.12),(.12,.5)]:
    box(0,.53,.32,w,h,.04,lime)
box(0,1.05,0,1,.1,.7,trim)
finish('FieldAid')
box(0,0,0,.42,.04,.85,red)
box(0,-.32,.42,.42,.66,.05,red)
for j in range(6):
    box(j*.07-.17,-.7,.42,.04,.2,.035,gold)
finish('Scarf')
for s in [-1,1]:
    box(0,.13+s*.109,0,.84,.046,.6,red)
    box(.27*s,.13,0,.043,.29,.64,gold)
box(0,.13,0,.79,.18,.56,lime)
box(0,.17,.31,.76,.29,.05,red)
box(0,.32,0,.19,.06,.19,gold,pi/4)
finish('SummitLog')
for i in range(12):
    a=i*pi/6
    box(.18*cos(a),.26+.18*sin(a),0,.13,.051,.059,gold,a+pi/2)
box(.46,.26,0,.61,.067,.06,gold)
for x in [.55,.72]:
    box(x,.18,0,.076,.18,.07,gold)
finish('BrassKey',0)
for s in [-1,1]:
    for i in range(6):
        box(.84*s,.49,6.1+i*.83,.62,1,.81,wood)
    for z in [6.1,8.8,10.45]:
        beam(s*.72,.79,s*1.63,.03,z,.27,trim)
for j in range(12):
    box(0,.82,5.8+j*.43,2.47,.18,.423,oak,.027*sin(j))
    box(rng.uniform(-.63,.63),1.17,5.8+j*.43,.83,.49,.74,stone,.46*j)
finish('BrokenSled',0)
for s in [-1,1]:
    box(.94*s,-.22,-8, .24,.36,16,trim)
    for i in range(8):
        box(s*1.72,.48,-1-2*i,.136,1.04,.136,wood)
    box(1.72*s,.94,-8,.136,.15,15.94,oak)
for i in range(40):
    box(0,-.072,-.2-i*.4,3.68,.144,.398,oak if i%3 else wood)
    for s in [-1,1]:
        box(s*.94,.01,-.2-i*.4,.05,.02,.06,iron)
finish('RidgeSpan',0)
for i in range(12):
    a=i*pi/6
    box(.32*sin(a),.32*cos(a),0,.18,.088,.13,gold,-a)
    if i%2==0:box(0,0,0,.076,.7,.09,iron,-a)
box(0,.31,.1,.094,.65,.098,gold)
box(0,.64,.18,.18,.14,.28,red)
finish('CrankWheel',0)
for s in [-1,1]:
    box(0,1.8,0,.13,3.62,.13,wood)
    for i in range(6):
        box(0,3.51-i*.18,0,1.37,.18,.08,red if i%2 else lime)
    box(s*1.2,.59,0,.1,1.18,.1,wood)
finish('SurveySignal',0)
bpy.ops.export_scene.gltf(filepath=str(Path('public/environment/adventures.glb').resolve()),
    export_format='GLB', export_vertex_color='ACTIVE', export_yup=True,export_animations=False)
