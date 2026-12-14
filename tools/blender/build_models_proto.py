"""
Builds the prototype character and prop models headless:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python prototypes/blender/build_models.py

Every rig is a tree of named empties (joints) with bevelled / subdivided mesh
children, so three.js can animate joints procedurally by node name. Materials
are named M_<Role>; each prototype swaps them for its own shading model.
Characters face -Y in Blender, which the glTF exporter turns into +Z.
"""
import math
import os
import bpy

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
os.makedirs(OUT, exist_ok=True)

PALETTE = {
    'M_Steel': (0.62, 0.66, 0.72, 1), 'M_Brass': (0.86, 0.62, 0.26, 1), 'M_Cloth': (0.62, 0.12, 0.12, 1),
    'M_Dark': (0.08, 0.08, 0.1, 1), 'M_Skin': (0.92, 0.72, 0.58, 1), 'M_Glow': (1.0, 0.75, 0.3, 1),
    'M_Leather': (0.36, 0.22, 0.12, 1), 'M_Cloak': (0.18, 0.2, 0.32, 1), 'M_Bone': (0.9, 0.86, 0.76, 1),
    'M_Shade': (0.1, 0.08, 0.14, 1), 'M_Stone': (0.55, 0.5, 0.46, 1), 'M_Moss': (0.32, 0.42, 0.22, 1),
    'M_Ember': (1.0, 0.45, 0.12, 1), 'M_Wood': (0.4, 0.27, 0.16, 1), 'M_Gold': (0.95, 0.75, 0.3, 1),
}


def reset():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            block.remove(item)


def mat(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = PALETTE[name]
        metal = name in ('M_Steel', 'M_Brass', 'M_Gold')
        bsdf.inputs['Metallic'].default_value = 0.8 if metal else 0.0
        bsdf.inputs['Roughness'].default_value = 0.35 if metal else 0.75
        if name in ('M_Glow', 'M_Ember'):
            for key in ('Emission Color', 'Emission'):
                if key in bsdf.inputs:
                    bsdf.inputs[key].default_value = PALETTE[name]
            bsdf.inputs['Emission Strength'].default_value = 3.0
    return m


def joint(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.empty_display_size = 0.1
    e.parent = parent
    e.location = loc
    return e


def part(name, kind, size, loc=(0, 0, 0), rot=(0, 0, 0), material='M_Steel', parent=None,
         bevel=0.0, subsurf=0, smooth=True, verts=16):
    """kind: cube | cyl | cone | sphere | torus. size = (x, y, z) dimensions."""
    if kind == 'cube':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=0.5, depth=1)
    elif kind == 'cone':
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0.0, depth=1)
    elif kind == 'frustum':
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0.32, depth=1)
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=verts, ring_count=max(6, verts // 2), radius=0.5)
    elif kind == 'torus':
        bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.12, major_segments=verts, minor_segments=8)
    o = bpy.context.active_object
    o.name = name
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    o.location = loc
    o.data.materials.append(mat(material))
    if bevel > 0:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    if subsurf:
        s = o.modifiers.new('sub', 'SUBSURF')
        s.levels = subsurf
        s.render_levels = subsurf
    if smooth:
        bpy.ops.object.shade_smooth()
        if hasattr(bpy.ops.object, 'shade_auto_smooth'):
            try:
                bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
            except Exception:
                pass
    o.parent = parent
    return o


def export(filename):
    path = os.path.join(OUT, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True)
    print('EXPORTED', path, os.path.getsize(path))


# ---------------------------------------------------------------- humanoid base
def humanoid(prefix_mats, height=1.0, bulk=1.0):
    """Shared joint layout: Root > Hips > (Torso > Neck > Head, ArmL, ArmR), LegL, LegR.
    Returns dict of joints. Proportions are chibi-heroic (big head, broad shoulders)."""
    h = height
    J = {}
    J['Root'] = joint('Root')
    J['Hips'] = joint('Hips', (0, 0, 0.78 * h), J['Root'])
    J['Torso'] = joint('Torso', (0, 0, 0.12 * h), J['Hips'])
    J['Head'] = joint('Head', (0, 0, 0.62 * h), J['Torso'])
    J['ArmL'] = joint('ArmL', (0.36 * bulk, 0, 0.48 * h), J['Torso'])
    J['ArmR'] = joint('ArmR', (-0.36 * bulk, 0, 0.48 * h), J['Torso'])
    J['HandL'] = joint('HandL', (0.04, -0.02, -0.5 * h), J['ArmL'])
    J['HandR'] = joint('HandR', (-0.04, -0.02, -0.5 * h), J['ArmR'])
    J['LegL'] = joint('LegL', (0.15 * bulk, 0, -0.02), J['Hips'])
    J['LegR'] = joint('LegR', (-0.15 * bulk, 0, -0.02), J['Hips'])
    return J


# ---------------------------------------------------------------- A: brass duelist hero
def build_duel_hero():
    reset()
    J = humanoid(None)
    # torso: breastplate + tabard
    part('Chest', 'cube', (0.62, 0.42, 0.56), (0, 0, 0.26), material='M_Steel', parent=J['Torso'], bevel=0.06, subsurf=1)
    part('ChestRidge', 'cube', (0.06, 0.08, 0.46), (0, -0.21, 0.27), material='M_Brass', parent=J['Torso'], bevel=0.02)
    part('Belt', 'cyl', (0.6, 0.44, 0.1), (0, 0, -0.02), material='M_Leather', parent=J['Torso'])
    part('Buckle', 'cube', (0.12, 0.05, 0.09), (0, -0.23, -0.02), material='M_Brass', parent=J['Torso'], bevel=0.015)
    part('Tabard', 'cube', (0.36, 0.06, 0.5), (0, -0.2, -0.24), material='M_Cloth', parent=J['Torso'], bevel=0.02)
    part('TabardBack', 'cube', (0.42, 0.06, 0.56), (0, 0.2, -0.24), material='M_Cloth', parent=J['Torso'], bevel=0.02)
    part('Gorget', 'cyl', (0.34, 0.34, 0.1), (0, 0, 0.56), material='M_Brass', parent=J['Torso'])
    # pauldrons
    for side, x in (('L', 0.36), ('R', -0.36)):
        part('Pauldron' + side, 'sphere', (0.34, 0.36, 0.26), (x, 0, 0.5), material='M_Brass', parent=J['Torso'], subsurf=0, verts=20)
        part('PauldronRim' + side, 'torus', (0.34, 0.36, 0.08), (x, 0, 0.44), material='M_Steel', parent=J['Torso'])
    # head: rounded great-helm with visor slit + plume
    part('Helm', 'sphere', (0.5, 0.52, 0.56), (0, 0, 0.18), material='M_Steel', parent=J['Head'], verts=24)
    part('HelmBand', 'torus', (0.52, 0.54, 0.1), (0, 0, 0.12), material='M_Brass', parent=J['Head'], verts=24)
    part('Visor', 'cube', (0.3, 0.06, 0.05), (0, -0.25, 0.2), material='M_Glow', parent=J['Head'], bevel=0.01)
    part('HelmCrest', 'cube', (0.05, 0.42, 0.2), (0, 0.02, 0.44), material='M_Brass', parent=J['Head'], bevel=0.02)
    part('Plume', 'cone', (0.16, 0.5, 0.5), (0, 0.22, 0.52), rot=(-60, 0, 0), material='M_Cloth', parent=J['Head'], subsurf=1)
    # arms
    for side, sgn in (('L', 1), ('R', -1)):
        arm = J['Arm' + side]
        part('UpperArm' + side, 'cyl', (0.16, 0.16, 0.3), (0, 0, -0.14), material='M_Dark', parent=arm)
        part('Vambrace' + side, 'frustum', (0.2, 0.2, 0.26), (0, 0, -0.36), rot=(180, 0, 0), material='M_Steel', parent=arm, bevel=0.01)
        part('Gauntlet' + side, 'sphere', (0.18, 0.18, 0.16), (0.04 * sgn, -0.02, -0.5), material='M_Steel', parent=arm, verts=12)
    # legs
    for side in ('L', 'R'):
        leg = J['Leg' + side]
        part('Thigh' + side, 'cyl', (0.2, 0.2, 0.34), (0, 0, -0.17), material='M_Dark', parent=leg)
        part('Greave' + side, 'frustum', (0.22, 0.24, 0.32), (0, 0, -0.46), rot=(180, 0, 0), material='M_Steel', parent=leg, bevel=0.01)
        part('Boot' + side, 'cube', (0.2, 0.3, 0.12), (0, -0.04, -0.7), material='M_Leather', parent=leg, bevel=0.04)
    # weapons: longsword in right hand (blade points along -Y = forward when arm lowered, we point it up/forward)
    sword = joint('Sword', (0, 0, 0), J['HandR'])
    part('Grip', 'cyl', (0.05, 0.05, 0.22), (0, 0, 0), material='M_Leather', parent=sword)
    part('Guard', 'cube', (0.34, 0.06, 0.05), (0, 0, 0.12), material='M_Brass', parent=sword, bevel=0.015)
    part('Pommel', 'sphere', (0.08, 0.08, 0.08), (0, 0, -0.13), material='M_Brass', parent=sword, verts=10)
    part('Blade', 'cube', (0.09, 0.02, 1.0), (0, 0, 0.64), material='M_Steel', parent=sword, bevel=0.008)
    part('BladeTip', 'cone', (0.09, 0.02, 0.14), (0, 0, 1.2), material='M_Steel', parent=sword, verts=4)
    part('Fuller', 'cube', (0.025, 0.026, 0.8), (0, 0, 0.58), material='M_Glow', parent=sword)
    # left: brass parrying buckler with clock face
    buckler = joint('Buckler', (0.04, -0.08, 0), J['HandL'])
    part('BucklerDisc', 'cyl', (0.48, 0.48, 0.06), (0, 0, 0), rot=(90, 0, 0), material='M_Brass', parent=buckler, bevel=0.015, verts=24)
    part('BucklerRim', 'torus', (0.5, 0.5, 0.08), (0, 0, 0), rot=(90, 0, 0), material='M_Steel', parent=buckler, verts=24)
    part('BucklerFace', 'cyl', (0.3, 0.3, 0.02), (0, -0.04, 0), rot=(90, 0, 0), material='M_Glow', parent=buckler, verts=24)
    part('BucklerHand', 'cube', (0.02, 0.04, 0.12), (0, -0.06, 0.04), material='M_Dark', parent=buckler)
    export('duel_hero.glb')


# ---------------------------------------------------------------- A: clockwork automaton
def build_automaton():
    reset()
    J = humanoid(None, bulk=1.1)
    part('Barrel', 'cyl', (0.66, 0.5, 0.62), (0, 0, 0.26), material='M_Brass', parent=J['Torso'], bevel=0.03, verts=20)
    part('BarrelBandTop', 'torus', (0.7, 0.54, 0.08), (0, 0, 0.54), material='M_Steel', parent=J['Torso'], verts=20)
    part('BarrelBandBot', 'torus', (0.7, 0.54, 0.08), (0, 0, 0.0), material='M_Steel', parent=J['Torso'], verts=20)
    gear = joint('ChestGear', (0, -0.26, 0.28), J['Torso'])
    part('Gear', 'cyl', (0.34, 0.34, 0.05), (0, 0, 0), rot=(90, 0, 0), material='M_Steel', parent=gear, verts=12, smooth=False)
    for i in range(8):
        a = i * math.pi / 4
        part('Tooth%d' % i, 'cube', (0.07, 0.05, 0.08), (math.cos(a) * 0.19, 0, math.sin(a) * 0.19), rot=(0, -math.degrees(a), 0), material='M_Steel', parent=gear, smooth=False)
    part('GearHub', 'cyl', (0.1, 0.1, 0.08), (0, -0.02, 0), rot=(90, 0, 0), material='M_Glow', parent=gear, verts=10)
    part('Key', 'cube', (0.06, 0.06, 0.3), (0, 0.34, 0.34), rot=(90, 0, 0), material='M_Brass', parent=J['Torso'])
    part('KeyBow', 'torus', (0.3, 0.3, 0.3), (0, 0.5, 0.34), rot=(0, 90, 0), material='M_Brass', parent=J['Torso'])
    # head: dome with cyclops eye
    part('Dome', 'sphere', (0.46, 0.46, 0.4), (0, 0, 0.14), material='M_Steel', parent=J['Head'], verts=20)
    part('Eye', 'sphere', (0.16, 0.12, 0.16), (0, -0.2, 0.14), material='M_Glow', parent=J['Head'], verts=12)
    part('EyeRim', 'torus', (0.22, 0.22, 0.22), (0, -0.19, 0.14), rot=(90, 0, 0), material='M_Brass', parent=J['Head'])
    part('Antenna', 'cyl', (0.03, 0.03, 0.2), (0, 0, 0.42), material='M_Brass', parent=J['Head'])
    part('AntennaBall', 'sphere', (0.08, 0.08, 0.08), (0, 0, 0.53), material='M_Glow', parent=J['Head'], verts=10)
    for side in ('L', 'R'):
        arm = J['Arm' + side]
        part('Shoulder' + side, 'sphere', (0.22, 0.22, 0.22), (0, 0, 0), material='M_Steel', parent=arm, verts=12)
        part('Piston' + side, 'cyl', (0.1, 0.1, 0.42), (0, 0, -0.24), material='M_Dark', parent=arm)
        part('Claw' + side, 'cube', (0.16, 0.16, 0.14), (0, 0, -0.5), material='M_Brass', parent=arm, bevel=0.03)
        leg = J['Leg' + side]
        part('LegPiston' + side, 'cyl', (0.14, 0.14, 0.5), (0, 0, -0.26), material='M_Dark', parent=leg)
        part('Foot' + side, 'cube', (0.22, 0.3, 0.1), (0, -0.04, -0.72), material='M_Brass', parent=leg, bevel=0.03)
    blade = joint('Sword', (0, 0, 0), J['HandR'])
    part('SabreGrip', 'cyl', (0.05, 0.05, 0.18), (0, 0, 0), material='M_Dark', parent=blade)
    part('SabreBlade', 'cube', (0.11, 0.02, 0.85), (0.03, 0, 0.5), rot=(0, -4, 0), material='M_Steel', parent=blade, bevel=0.006)
    part('SabreGuard', 'torus', (0.18, 0.18, 0.12), (0, 0, 0.08), rot=(90, 0, 0), material='M_Brass', parent=blade)
    export('duel_automaton.glb')


# ---------------------------------------------------------------- C: ember wanderer
def build_ember_hero():
    reset()
    J = humanoid(None, bulk=0.9)
    # cloak body: flared cone, hood, scarf, mask
    part('Cloak', 'frustum', (0.78, 0.66, 0.9), (0, 0.04, -0.06), rot=(180, 0, 0), material='M_Cloak', parent=J['Torso'], subsurf=1, verts=20)
    part('Chest', 'cube', (0.5, 0.36, 0.48), (0, 0, 0.3), material='M_Leather', parent=J['Torso'], bevel=0.08, subsurf=1)
    part('Sash', 'torus', (0.56, 0.42, 0.12), (0, 0, 0.06), material='M_Ember', parent=J['Torso'], verts=20)
    part('Scarf', 'torus', (0.44, 0.44, 0.16), (0, 0, 0.56), material='M_Ember', parent=J['Torso'], verts=20)
    part('ScarfTail', 'cube', (0.14, 0.04, 0.5), (0.1, 0.26, 0.36), rot=(20, 0, -10), material='M_Ember', parent=J['Torso'], bevel=0.02)
    part('Hood', 'sphere', (0.56, 0.6, 0.6), (0, 0.04, 0.2), material='M_Cloak', parent=J['Head'], verts=24)
    part('HoodTip', 'cone', (0.3, 0.3, 0.36), (0, 0.24, 0.36), rot=(-55, 0, 0), material='M_Cloak', parent=J['Head'], subsurf=1)
    part('Mask', 'sphere', (0.38, 0.2, 0.42), (0, -0.2, 0.16), material='M_Bone', parent=J['Head'], verts=20)
    part('EyeL', 'sphere', (0.08, 0.04, 0.05), (0.08, -0.29, 0.2), material='M_Ember', parent=J['Head'], verts=8)
    part('EyeR', 'sphere', (0.08, 0.04, 0.05), (-0.08, -0.29, 0.2), material='M_Ember', parent=J['Head'], verts=8)
    for side in ('L', 'R'):
        arm = J['Arm' + side]
        part('Sleeve' + side, 'frustum', (0.22, 0.22, 0.4), (0, 0, -0.2), rot=(180, 0, 0), material='M_Cloak', parent=arm)
        part('Wrap' + side, 'cyl', (0.15, 0.15, 0.14), (0, 0, -0.44), material='M_Bone', parent=arm)
        leg = J['Leg' + side]
        part('Pant' + side, 'frustum', (0.22, 0.22, 0.5), (0, 0, -0.28), rot=(180, 0, 0), material='M_Leather', parent=leg)
        part('Boot' + side, 'cube', (0.18, 0.28, 0.16), (0, -0.04, -0.68), material='M_Dark', parent=leg, bevel=0.05)
    # three weapon aspects, all present; the game toggles visibility
    sw = joint('W_Sword', (0, 0, 0), J['HandR'])
    part('SwGrip', 'cyl', (0.05, 0.05, 0.2), (0, 0, 0), material='M_Wood', parent=sw)
    part('SwGuard', 'cube', (0.24, 0.07, 0.06), (0, 0, 0.11), material='M_Gold', parent=sw, bevel=0.02)
    part('SwBlade', 'cube', (0.12, 0.025, 0.9), (0, 0, 0.58), material='M_Steel', parent=sw, bevel=0.01)
    part('SwEdge', 'cube', (0.03, 0.03, 0.8), (0.05, 0, 0.56), material='M_Ember', parent=sw)
    part('SwTip', 'cone', (0.12, 0.025, 0.16), (0, 0, 1.1), material='M_Steel', parent=sw, verts=4)
    sp = joint('W_Spear', (0, 0, 0), J['HandR'])
    part('SpShaft', 'cyl', (0.05, 0.05, 1.9), (0, 0, 0.35), material='M_Wood', parent=sp)
    part('SpHead', 'cone', (0.14, 0.05, 0.4), (0, 0, 1.48), material='M_Steel', parent=sp, verts=4)
    part('SpTassel', 'cone', (0.12, 0.12, 0.24), (0, 0, 1.18), rot=(180, 0, 0), material='M_Ember', parent=sp)
    part('SpRing', 'torus', (0.1, 0.1, 0.06), (0, 0, 1.26), material='M_Gold', parent=sp)
    for side in ('L', 'R'):
        g = joint('W_Gauntlet' + side, (0, 0, 0), J['Hand' + side])
        part('GtFist' + side, 'sphere', (0.3, 0.3, 0.28), (0, -0.02, -0.04), material='M_Stone', parent=g, verts=12, smooth=False)
        part('GtRune' + side, 'cube', (0.14, 0.04, 0.14), (0, -0.16, -0.04), material='M_Ember', parent=g, bevel=0.02)
        part('GtCuff' + side, 'cyl', (0.22, 0.22, 0.12), (0, 0, 0.12), material='M_Gold', parent=g)
    export('ember_hero.glb')


# ---------------------------------------------------------------- C: shade enemies
def build_ember_shade():
    reset()
    J = humanoid(None, height=0.9, bulk=1.2)
    J['Hips'].location = (0, 0, 0.66)
    part('Body', 'sphere', (0.8, 0.62, 0.74), (0, 0.06, 0.26), rot=(18, 0, 0), material='M_Shade', parent=J['Torso'], subsurf=1, verts=16)
    part('Spine1', 'cone', (0.12, 0.12, 0.3), (0, 0.32, 0.46), rot=(-40, 0, 0), material='M_Bone', parent=J['Torso'])
    part('Spine2', 'cone', (0.1, 0.1, 0.24), (0, 0.36, 0.24), rot=(-60, 0, 0), material='M_Bone', parent=J['Torso'])
    part('Core', 'sphere', (0.2, 0.1, 0.2), (0, -0.28, 0.26), material='M_Ember', parent=J['Torso'], verts=10)
    part('Skull', 'sphere', (0.42, 0.4, 0.36), (0, -0.08, 0.06), material='M_Bone', parent=J['Head'], verts=16)
    part('Jaw', 'cube', (0.3, 0.2, 0.1), (0, -0.16, -0.1), material='M_Bone', parent=J['Head'], bevel=0.03)
    part('EyeL', 'sphere', (0.09, 0.04, 0.07), (0.1, -0.27, 0.08), material='M_Ember', parent=J['Head'], verts=8)
    part('EyeR', 'sphere', (0.09, 0.04, 0.07), (-0.1, -0.27, 0.08), material='M_Ember', parent=J['Head'], verts=8)
    part('HornL', 'cone', (0.1, 0.1, 0.36), (0.18, 0.02, 0.26), rot=(-20, 30, 0), material='M_Bone', parent=J['Head'])
    part('HornR', 'cone', (0.1, 0.1, 0.36), (-0.18, 0.02, 0.26), rot=(-20, -30, 0), material='M_Bone', parent=J['Head'])
    J['Head'].location = (0, -0.18, 0.5)
    for side, sgn in (('L', 1), ('R', -1)):
        arm = J['Arm' + side]
        part('Arm' + side + 'Mesh', 'frustum', (0.24, 0.24, 0.6), (0, 0, -0.3), rot=(180, 0, 0), material='M_Shade', parent=arm, subsurf=1)
        for k in range(3):
            part('Claw%s%d' % (side, k), 'cone', (0.06, 0.06, 0.22), (0.06 * (k - 1), -0.06, -0.68), rot=(160, 0, 0), material='M_Bone', parent=arm)
        leg = J['Leg' + side]
        part('Leg' + side + 'Mesh', 'frustum', (0.26, 0.26, 0.5), (0, 0, -0.26), rot=(180, 0, 0), material='M_Shade', parent=leg)
        part('Hoof' + side, 'cube', (0.2, 0.24, 0.1), (0, -0.02, -0.56), material='M_Dark', parent=leg, bevel=0.03)
    export('ember_shade.glb')


# ---------------------------------------------------------------- C: props
def build_ember_props():
    reset()
    # each prop is a top-level empty named Prop_*, origin on the floor
    p = joint('Prop_Pillar')
    part('PillarBase', 'cube', (0.9, 0.9, 0.3), (0, 0, 0.15), material='M_Stone', parent=p, bevel=0.06)
    part('PillarShaft', 'cyl', (0.62, 0.62, 2.4), (0, 0, 1.5), material='M_Stone', parent=p, verts=10, smooth=False)
    part('PillarCap', 'cube', (0.86, 0.86, 0.26), (0, 0, 2.82), material='M_Stone', parent=p, bevel=0.05)
    part('PillarMoss', 'cube', (0.92, 0.92, 0.08), (0, 0, 2.97), material='M_Moss', parent=p, bevel=0.03, subsurf=1)
    p = joint('Prop_Broken')
    part('BrokenBase', 'cube', (0.9, 0.9, 0.3), (0, 0, 0.15), material='M_Stone', parent=p, bevel=0.06)
    part('BrokenShaft', 'cyl', (0.62, 0.62, 1.1), (0, 0, 0.85), rot=(0, 6, 0), material='M_Stone', parent=p, verts=10, smooth=False)
    part('BrokenChunk', 'cyl', (0.6, 0.6, 0.9), (0.9, 0.3, 0.3), rot=(80, 0, 30), material='M_Stone', parent=p, verts=10, smooth=False)
    part('BrokenMoss', 'sphere', (0.7, 0.7, 0.2), (0, 0, 1.38), material='M_Moss', parent=p, verts=10)
    p = joint('Prop_Brazier')
    part('BrazierLeg', 'frustum', (0.4, 0.4, 0.9), (0, 0, 0.45), material='M_Dark', parent=p, verts=8, smooth=False)
    part('BrazierBowl', 'frustum', (0.8, 0.8, 0.36), (0, 0, 1.04), rot=(180, 0, 0), material='M_Gold', parent=p, verts=12, bevel=0.02)
    part('BrazierCoals', 'sphere', (0.62, 0.62, 0.22), (0, 0, 1.2), material='M_Ember', parent=p, verts=10)
    joint('Flame', (0, 0, 1.45), p)
    p = joint('Prop_Arch')
    for x in (-1.3, 1.3):
        part('ArchLeg%d' % int(x * 10), 'cube', (0.6, 0.6, 2.8), (x, 0, 1.4), material='M_Stone', parent=p, bevel=0.05)
    part('ArchTop', 'cube', (3.4, 0.7, 0.5), (0, 0, 3.05), material='M_Stone', parent=p, bevel=0.06)
    part('ArchRoof', 'cube', (3.8, 0.9, 0.18), (0, 0, 3.38), material='M_Dark', parent=p, bevel=0.04)
    part('ArchCharm', 'cyl', (0.4, 0.4, 0.06), (0, -0.36, 2.6), rot=(90, 0, 0), material='M_Ember', parent=p, verts=16)
    p = joint('Prop_Rock')
    part('Rock1', 'sphere', (1.2, 1.0, 0.7), (0, 0, 0.25), material='M_Stone', parent=p, verts=7, smooth=False)
    part('Rock2', 'sphere', (0.6, 0.5, 0.45), (0.6, 0.3, 0.15), material='M_Stone', parent=p, verts=6, smooth=False)
    part('RockMoss', 'sphere', (0.9, 0.7, 0.2), (0, 0, 0.55), material='M_Moss', parent=p, verts=7)
    p = joint('Prop_Statue')
    part('StatuePlinth', 'cube', (1.0, 1.0, 0.6), (0, 0, 0.3), material='M_Stone', parent=p, bevel=0.05)
    part('StatueBody', 'frustum', (0.7, 0.6, 1.3), (0, 0, 1.25), rot=(180, 0, 0), material='M_Stone', parent=p, verts=10, smooth=False)
    part('StatueHead', 'sphere', (0.5, 0.5, 0.55), (0, 0, 2.1), material='M_Stone', parent=p, verts=10)
    part('StatueEarL', 'cone', (0.18, 0.12, 0.34), (0.16, 0, 2.42), material='M_Stone', parent=p, verts=6)
    part('StatueEarR', 'cone', (0.18, 0.12, 0.34), (-0.16, 0, 2.42), material='M_Stone', parent=p, verts=6)
    part('StatueScarf', 'torus', (0.6, 0.6, 0.16), (0, 0, 1.86), material='M_Ember', parent=p, verts=16)
    p = joint('Prop_Lantern')
    part('LanternPost', 'cyl', (0.1, 0.1, 1.6), (0, 0, 0.8), material='M_Wood', parent=p, verts=8)
    part('LanternBox', 'cube', (0.34, 0.34, 0.42), (0, 0, 1.75), material='M_Ember', parent=p, bevel=0.03)
    part('LanternRoof', 'cone', (0.56, 0.56, 0.26), (0, 0, 2.08), material='M_Dark', parent=p, verts=4)
    export('ember_props.glb')


if __name__ == '__main__':
    build_duel_hero()
    build_automaton()
    build_ember_hero()
    build_ember_shade()
    build_ember_props()
