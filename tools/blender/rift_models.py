"""Headless Blender 5.x model generator for Neon Rift (`games/rift`).

Run from repo root:
    npm run models:rift
or directly:
    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
        --python tools/blender/rift_models.py

Emits deterministic GLBs into `games/rift/public/models/`:
  - vanta_hero.glb  (Vanta courier-program hero rig, lean 6-joint layout for <= 10 draws)
  - rift_foes.glb   (9 single-mesh LOD0 faceted neon-glass foe meshes for InstancedMesh pools)

Reference concept sheets live in `docs/art/rift/`.
"""
import math
import os
import sys
import bpy

THIS_DIR = os.path.dirname(os.path.abspath(__file__))
if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

from common import export_glb, joint, mat, part, reset  # noqa: E402

OUT_DIR = os.path.normpath(
    os.path.join(THIS_DIR, '..', '..', 'games', 'rift', 'public', 'models')
)


def join_parts(name, objects, material='M_Glass'):
    """Join a list of Blender mesh objects into a single flat-shaded centered mesh."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = name
    # Ensure flat faceted normals so Neon Rift's fresnel glass shader pops cleanly.
    bpy.ops.object.shade_flat()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    merged.data.materials.clear()
    merged.data.materials.append(mat(material))
    return merged


# ---------------------------------------------------------------- Vanta (Hero)
def build_vanta_hero():
    """Sleek obsidian cyber-runner with cyan visor & light-blade, magenta trim, and split violet cape.

    Kept to 4 animated joints (Torso, ArmR, LegL, LegR = 8 draws total) so `bakeRig()` stays well
    under the strict <= 45 phone draw-call budget alongside the 9 swarm pools and post-fx.
    """
    reset()
    root = joint('Root')
    torso = joint('Torso', (0, 0, 0.88), root)
    arm_r = joint('ArmR', (-0.34, 0, 0.44), torso)
    leg_l = joint('LegL', (0.14, 0, -0.04), torso)
    leg_r = joint('LegR', (-0.14, 0, -0.04), torso)

    # Torso: angular faceted obsidian chest + cyan collar + magenta belt + split energy cape
    part('Chest', 'frustum', (0.52, 0.34, 0.56), (0, 0, 0.24), rot=(180, 0, 0), material='M_Obsidian', parent=torso, bevel=0.03, verts=8, smooth=False)
    part('ChestPlate', 'cube', (0.44, 0.10, 0.30), (0, -0.16, 0.30), material='M_Obsidian', parent=torso, bevel=0.02, smooth=False)
    part('ChestTrimL', 'cube', (0.04, 0.05, 0.24), (0.14, -0.20, 0.28), rot=(0, 15, 0), material='M_Cyan', parent=torso, smooth=False)
    part('ChestTrimR', 'cube', (0.04, 0.05, 0.24), (-0.14, -0.20, 0.28), rot=(0, -15, 0), material='M_Cyan', parent=torso, smooth=False)
    part('CollarRing', 'torus', (0.30, 0.30, 0.05), (0, 0, 0.52), material='M_Cyan', parent=torso, verts=14)
    part('WaistRing', 'torus', (0.44, 0.34, 0.06), (0, 0, -0.02), material='M_Magenta', parent=torso, verts=14)
    part('HipCore', 'frustum', (0.40, 0.30, 0.22), (0, 0, -0.10), material='M_Obsidian', parent=torso, verts=8, smooth=False)

    # Twin split translucent-look violet ribbon capes with glowing magenta hem
    for side, x, rz in (('L', 0.17, 10), ('R', -0.17, -10)):
        part('Cape' + side, 'cube', (0.24, 0.03, 0.96), (x, 0.24, 0.02), rot=(12, 0, rz), material='M_Violet', parent=torso, smooth=False)
        part('CapeHem' + side, 'cube', (0.25, 0.04, 0.05), (x, 0.34, -0.45), rot=(12, 0, rz), material='M_Magenta', parent=torso, smooth=False)

    # Head (parented directly to Torso to save 2 draws on phone tier)
    part('Helm', 'sphere', (0.40, 0.44, 0.44), (0, 0, 0.76), material='M_Obsidian', parent=torso, verts=12, smooth=False)
    part('Visor', 'cube', (0.34, 0.10, 0.07), (0, -0.19, 0.77), material='M_Cyan', parent=torso, smooth=False)
    for side, x, ry in (('L', 0.19, -18), ('R', -0.19, 18)):
        part('Ear' + side, 'cyl', (0.09, 0.09, 0.06), (x, 0.02, 0.76), rot=(0, 90, 0), material='M_Cyan', parent=torso, verts=10)
        part('Ant' + side, 'cone', (0.04, 0.04, 0.28), (x * 1.05, 0.08, 0.94), rot=(-22, ry, 0), material='M_Obsidian', parent=torso, verts=6, smooth=False)

    # Left arm (static on Torso to save 2 draws on phone tier)
    part('ShoulderL', 'cube', (0.20, 0.22, 0.18), (0.34, 0, 0.46), material='M_Obsidian', parent=torso, bevel=0.02, smooth=False)
    part('UpperArmL', 'cyl', (0.13, 0.13, 0.28), (0.34, 0, 0.30), material='M_Obsidian', parent=torso, verts=8, smooth=False)
    part('ForearmL', 'frustum', (0.16, 0.16, 0.28), (0.34, 0, 0.06), rot=(180, 0, 0), material='M_Obsidian', parent=torso, verts=8, smooth=False)
    part('WristTrimL', 'torus', (0.14, 0.14, 0.03), (0.34, 0, -0.02), material='M_Cyan', parent=torso, verts=10)

    # Right arm + Cyan Light-Blade (animated joint)
    part('ShoulderR', 'cube', (0.20, 0.22, 0.18), (0, 0, 0.02), material='M_Obsidian', parent=arm_r, bevel=0.02, smooth=False)
    part('UpperArmR', 'cyl', (0.13, 0.13, 0.28), (0, 0, -0.14), material='M_Obsidian', parent=arm_r, verts=8, smooth=False)
    part('ForearmR', 'frustum', (0.16, 0.16, 0.28), (0, 0, -0.38), rot=(180, 0, 0), material='M_Obsidian', parent=arm_r, verts=8, smooth=False)
    part('WristTrimR', 'torus', (0.14, 0.14, 0.03), (0, 0, -0.46), material='M_Cyan', parent=arm_r, verts=10)

    # Light-blade mounted directly under ArmR (keeps draw-call count minimal)
    part('BladeHilt', 'cyl', (0.06, 0.06, 0.24), (0, -0.06, -0.52), rot=(55, 0, 0), material='M_Magenta', parent=arm_r, verts=8)
    part('BladeGuard', 'cube', (0.20, 0.05, 0.05), (0, -0.14, -0.57), rot=(55, 0, 0), material='M_Magenta', parent=arm_r, smooth=False)
    part('BladeCore', 'cube', (0.06, 0.03, 1.15), (0, -0.62, -0.90), rot=(55, 0, 0), material='M_Cyan', parent=arm_r, smooth=False)
    part('BladeTip', 'cone', (0.06, 0.03, 0.18), (0, -1.16, -1.28), rot=(145, 0, 0), material='M_Cyan', parent=arm_r, verts=4, smooth=False)

    # Legs + cyan ankle thruster rings
    for side, leg in (('L', leg_l), ('R', leg_r)):
        part('Thigh' + side, 'cyl', (0.17, 0.17, 0.38), (0, 0, -0.20), material='M_Obsidian', parent=leg, verts=8, smooth=False)
        part('Shin' + side, 'frustum', (0.16, 0.18, 0.38), (0, 0, -0.56), rot=(180, 0, 0), material='M_Obsidian', parent=leg, verts=8, smooth=False)
        part('AnkleRing' + side, 'torus', (0.16, 0.16, 0.04), (0, 0, -0.72), material='M_Cyan', parent=leg, verts=12)
        part('Boot' + side, 'cube', (0.17, 0.28, 0.11), (0, -0.05, -0.78), material='M_Obsidian', parent=leg, bevel=0.02, smooth=False)

    export_glb(OUT_DIR, 'vanta_hero.glb')


# ---------------------------------------------------------------- 9 Neon-Glass Foes (Single GLB)
def build_rift_foes():
    """Build all 9 faceted neon-glass foe archetypes as single-mesh LOD0 objects in one GLB.

    Object names match `foe_<id>` from `games/rift/src/data/foes.ts`:
      foe_drone, foe_dart, foe_brute, foe_splitter, foe_turret,
      foe_charger, foe_shielder, foe_miner, foe_elite.
    Each mesh is normalized near unit radius (~1.0 diameter) and centered at origin so
    `SwarmRenderer` scales it cleanly with `kind.shape`.
    """
    reset()

    # 1. DRONE (Swarm) — beveled angular cube-drone with corner stabilizer pips
    drone_parts = [
        part('d_core', 'cube', (0.86, 0.86, 0.86), bevel=0.14, smooth=False),
        part('d_band_x', 'cube', (1.02, 0.28, 0.28), smooth=False),
        part('d_band_y', 'cube', (0.28, 1.02, 0.28), smooth=False),
        part('d_band_z', 'cube', (0.28, 0.28, 1.02), smooth=False),
    ]
    join_parts('foe_drone', drone_parts)

    # 2. DART (Fast) — swept delta-wing tetrahedron needle interceptor (nose along -Y => +Z in glTF)
    dart_parts = [
        part('da_nose', 'cone', (0.50, 0.36, 1.25), (0, -0.15, 0), rot=(-90, 0, 0), verts=4, smooth=False),
        part('da_wingL', 'cone', (0.62, 0.14, 0.85), (0.34, 0.24, 0), rot=(90, 0, -28), verts=3, smooth=False),
        part('da_wingR', 'cone', (0.62, 0.14, 0.85), (-0.34, 0.24, 0), rot=(90, 0, 28), verts=3, smooth=False),
        part('da_fin', 'cone', (0.12, 0.42, 0.56), (0, 0.26, 0.22), rot=(90, 0, 0), verts=3, smooth=False),
    ]
    join_parts('foe_dart', dart_parts)

    # 3. BRUTE (Heavy) — hulking armored beveled octahedron bastion
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.62)
    b_core = bpy.context.active_object
    b_core.name = 'b_core'
    brute_parts = [
        b_core,
        part('b_belt', 'torus', (1.16, 1.16, 0.34), rot=(0, 0, 0), verts=8, smooth=False),
        part('b_rib1', 'cube', (1.18, 0.26, 0.54), rot=(0, 0, 45), smooth=False),
        part('b_rib2', 'cube', (1.18, 0.26, 0.54), rot=(0, 0, -45), smooth=False),
    ]
    join_parts('foe_brute', brute_parts)

    # 4. SPLITTER (Split) — crystalline hex-cluster of 6 faceted pods around a core
    split_parts = [part('sp_core', 'cyl', (0.58, 0.58, 0.58), verts=6, smooth=False)]
    for i in range(6):
        ang = (math.pi * 2.0 * i) / 6.0
        split_parts.append(
            part(
                f'sp_pod{i}',
                'cyl',
                (0.42, 0.42, 0.42),
                (math.cos(ang) * 0.44, math.sin(ang) * 0.44, 0.0),
                verts=6,
                smooth=False,
            )
        )
    join_parts('foe_splitter', split_parts)

    # 5. TURRET (Ranged) — faceted icosahedron prism mounted on a hex pedestal
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.48, location=(0, 0, 0.16))
    t_orb = bpy.context.active_object
    t_orb.name = 't_orb'
    turret_parts = [
        t_orb,
        part('t_neck', 'cyl', (0.28, 0.28, 0.26), (0, 0, -0.32), verts=6, smooth=False),
        part('t_base', 'frustum', (0.72, 0.72, 0.22), (0, 0, -0.48), verts=6, smooth=False),
    ]
    join_parts('foe_turret', turret_parts)

    # 6. CHARGER (Charge) — forward-pointing elongated spearhead ramming lance (-Y => +Z in glTF)
    charger_parts = [
        part('ch_spear', 'cone', (0.64, 0.52, 1.38), (0, -0.12, 0), rot=(-90, 0, 0), verts=4, smooth=False),
        part('ch_finL', 'cone', (0.26, 0.26, 0.62), (0.30, 0.36, 0.08), rot=(72, 0, -25), verts=4, smooth=False),
        part('ch_finR', 'cone', (0.26, 0.26, 0.62), (-0.30, 0.36, 0.08), rot=(72, 0, 25), verts=4, smooth=False),
        part('ch_finT', 'cone', (0.22, 0.28, 0.58), (0, 0.36, 0.28), rot=(60, 0, 0), verts=4, smooth=False),
    ]
    join_parts('foe_charger', charger_parts)

    # 7. SHIELDER (Shield) — hexagonal barrier torus ring
    shield_parts = [
        part('sh_outer', 'torus', (1.20, 1.20, 0.42), verts=6, smooth=False),
        part('sh_inner', 'torus', (0.82, 0.82, 0.26), rot=(0, 0, 30), verts=6, smooth=False),
    ]
    join_parts('foe_shielder', shield_parts)

    # 8. MINER (Mine) — flattened octagonal hovering proximity-mine disc with 8 radial spikes
    miner_parts = [
        part('mi_disc', 'cyl', (1.00, 1.00, 0.42), verts=8, smooth=False),
        part('mi_capT', 'frustum', (0.66, 0.66, 0.22), (0, 0, 0.26), verts=8, smooth=False),
        part('mi_capB', 'frustum', (0.66, 0.66, 0.22), (0, 0, -0.26), rot=(180, 0, 0), verts=8, smooth=False),
    ]
    for i in range(8):
        ang = (math.pi * 2.0 * i) / 8.0
        miner_parts.append(
            part(
                f'mi_spk{i}',
                'cone',
                (0.18, 0.18, 0.32),
                (math.cos(ang) * 0.58, math.sin(ang) * 0.58, 0.0),
                rot=(0, 90, math.degrees(ang)),
                verts=4,
                smooth=False,
            )
        )
    join_parts('foe_miner', miner_parts)

    # 9. ELITE (Elite) — hyper-geometric interlocking star-crown torus weave
    elite_parts = [
        part('el_ring1', 'torus', (1.18, 1.18, 0.34), rot=(0, 0, 0), verts=8, smooth=False),
        part('el_ring2', 'torus', (1.18, 1.18, 0.34), rot=(35, 0, 22.5), verts=8, smooth=False),
        part('el_ring3', 'torus', (1.18, 1.18, 0.34), rot=(-35, 0, 45), verts=8, smooth=False),
        part('el_core', 'cyl', (0.46, 0.46, 0.46), rot=(45, 45, 0), verts=6, smooth=False),
    ]
    join_parts('foe_elite', elite_parts)

    export_glb(OUT_DIR, 'rift_foes.glb')


if __name__ == '__main__':
    build_vanta_hero()
    build_rift_foes()
