"""Shared headless Blender 5.x helpers for deterministic GLB character/prop generation.

Every rig is a tree of named Empty joints with bevelled/subdivided mesh children so
`@arena/core/render`'s `bakeRig()` merges each joint's direct meshes into one body mesh
and one glow mesh (`M_Glow`, `M_Ember`).

Characters face -Y in Blender, which the glTF exporter (`export_yup=True`) turns into +Z.
"""
import math
import os
import bpy

PALETTE = {
    'M_Steel': (0.62, 0.66, 0.72, 1.0),
    'M_Brass': (0.86, 0.62, 0.26, 1.0),
    'M_Cloth': (0.62, 0.12, 0.12, 1.0),
    'M_Dark': (0.08, 0.08, 0.10, 1.0),
    'M_Skin': (0.92, 0.72, 0.58, 1.0),
    'M_Glow': (1.00, 0.75, 0.30, 1.0),
    'M_Leather': (0.36, 0.22, 0.12, 1.0),
    'M_Cloak': (0.18, 0.20, 0.32, 1.0),
    'M_Bone': (0.90, 0.86, 0.76, 1.0),
    'M_Shade': (0.10, 0.08, 0.14, 1.0),
    'M_Stone': (0.55, 0.50, 0.46, 1.0),
    'M_Moss': (0.32, 0.42, 0.22, 1.0),
    'M_Ember': (1.00, 0.45, 0.12, 1.0),
    'M_Wood': (0.40, 0.27, 0.16, 1.0),
    'M_Gold': (0.95, 0.75, 0.30, 1.0),
    # Neon Rift cyber-synthwave palette
    'M_Obsidian': (0.047, 0.031, 0.094, 1.0),
    'M_Cyan': (0.373, 0.953, 1.000, 1.0),
    'M_Magenta': (1.000, 0.310, 0.878, 1.0),
    'M_Violet': (0.227, 0.039, 0.290, 1.0),
    'M_Glass': (0.080, 0.070, 0.140, 1.0),
}

METALLIC_MATS = {'M_Steel', 'M_Brass', 'M_Gold', 'M_Obsidian'}
GLOW_MATS = {'M_Glow', 'M_Ember', 'M_Cyan', 'M_Magenta'}


def reset():
    """Clear all objects, meshes, and materials from the current Blender scene."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            block.remove(item)


def mat(name):
    """Get or create a named Principled BSDF material from PALETTE."""
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        color = PALETTE[name]
        bsdf.inputs['Base Color'].default_value = color
        is_metal = name in METALLIC_MATS
        bsdf.inputs['Metallic'].default_value = 0.8 if is_metal else 0.0
        bsdf.inputs['Roughness'].default_value = 0.35 if is_metal else 0.75
        if name in GLOW_MATS:
            for key in ('Emission Color', 'Emission'):
                if key in bsdf.inputs:
                    bsdf.inputs[key].default_value = color
            if 'Emission Strength' in bsdf.inputs:
                bsdf.inputs['Emission Strength'].default_value = 3.0
    return m


def joint(name, loc=(0, 0, 0), parent=None):
    """Create a named Empty joint node for `bakeRig()`."""
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.empty_display_size = 0.1
    e.parent = parent
    e.location = loc
    return e


def part(
    name,
    kind,
    size,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    material='M_Steel',
    parent=None,
    bevel=0.0,
    subsurf=0,
    smooth=True,
    verts=16,
):
    """Add a styled primitive mesh part parented to a joint.

    kind: cube | cyl | cone | frustum | sphere | torus
    size: (x, y, z) dimensions in Blender meters.
    rot: (rx, ry, rz) Euler degrees.
    """
    if kind == 'cube':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind == 'cyl':
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=0.5, depth=1)
    elif kind == 'cone':
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0.0, depth=1)
    elif kind == 'frustum':
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0.32, depth=1)
    elif kind == 'sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=verts, ring_count=max(6, verts // 2), radius=0.5
        )
    elif kind == 'torus':
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.5, minor_radius=0.12, major_segments=verts, minor_segments=8
        )
    else:
        raise ValueError(f'Unknown primitive kind: {kind}')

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


def gear(
    name,
    radius,
    thickness,
    teeth=8,
    loc=(0, 0, 0),
    rot=(90, 0, 0),
    material='M_Brass',
    hub_material='M_Dark',
    parent=None,
):
    """Build a low-poly clockwork cog (ring + hub + teeth) directly under `parent`.

    Default `rot=(90, 0, 0)` faces the gear along the Y axis (front/back of a character).
    """
    rx, ry, rz = (math.radians(a) for a in rot)
    # Build an axis-aligned cluster around `loc` in the gear's local plane.
    # For clean `bakeRig()` merging, parts attach directly to `parent` so no extra draw calls are added.
    part(
        f'{name}_Rim',
        'torus',
        (radius * 2.0, radius * 2.0, thickness),
        loc,
        rot,
        material=material,
        parent=parent,
        verts=max(12, teeth * 2),
    )
    part(
        f'{name}_Hub',
        'cyl',
        (radius * 0.72, radius * 0.72, thickness * 1.15),
        loc,
        rot,
        material=hub_material,
        parent=parent,
        verts=12,
    )
    tooth_w = (2.0 * math.pi * radius) / (teeth * 2.4)
    tooth_h = radius * 0.24
    # Compute tooth offsets in the rotated plane (supports standard XZ or XY gear planes).
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)

    def rotate_vec(vx, vy, vz):
        # XYZ Euler rotation matching Blender's default order
        y1 = vy * cx - vz * sx
        z1 = vy * sx + vz * cx
        x2 = vx * cy + z1 * sy
        z2 = -vx * sy + z1 * cy
        x3 = x2 * cz - y1 * sz
        y3 = x2 * sz + y1 * cz
        return (x3, y3, z2)

    for i in range(teeth):
        ang = (2.0 * math.pi * i) / teeth
        r_mid = radius + tooth_h * 0.35
        lx = math.cos(ang) * r_mid
        ly = math.sin(ang) * r_mid
        dx, dy, dz = rotate_vec(lx, ly, 0.0)
        part(
            f'{name}_T{i}',
            'cube',
            (tooth_w, tooth_h, thickness * 0.9),
            (loc[0] + dx, loc[1] + dy, loc[2] + dz),
            (rot[0], rot[1], rot[2] + math.degrees(ang) - 90.0),
            material=material,
            parent=parent,
            smooth=False,
        )


def humanoid(height=1.0, bulk=1.0):
    """Shared joint layout: Root > Hips > (Torso > (Head, ArmL > HandL, ArmR > HandR), LegL, LegR).

    Origin sits at the feet (z = 0). Returns dict of joint Empties.
    """
    h = height
    j = {}
    j['Root'] = joint('Root')
    j['Hips'] = joint('Hips', (0, 0, 0.78 * h), j['Root'])
    j['Torso'] = joint('Torso', (0, 0, 0.12 * h), j['Hips'])
    j['Head'] = joint('Head', (0, 0, 0.62 * h), j['Torso'])
    j['ArmL'] = joint('ArmL', (0.36 * bulk, 0, 0.48 * h), j['Torso'])
    j['ArmR'] = joint('ArmR', (-0.36 * bulk, 0, 0.48 * h), j['Torso'])
    j['HandL'] = joint('HandL', (0.04, -0.02, -0.50 * h), j['ArmL'])
    j['HandR'] = joint('HandR', (-0.04, -0.02, -0.50 * h), j['ArmR'])
    j['LegL'] = joint('LegL', (0.15 * bulk, 0, -0.02), j['Hips'])
    j['LegR'] = joint('LegR', (-0.15 * bulk, 0, -0.02), j['Hips'])
    return j


def export_glb(out_dir, filename):
    """Export current scene as a binary GLB with modifiers applied and +Y up."""
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_apply=True,
        export_yup=True,
    )
    print('EXPORTED', path, os.path.getsize(path))
    return path
