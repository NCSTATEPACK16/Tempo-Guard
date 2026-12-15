"""Headless Blender 5.x model generator for Clockwork Duel (`games/duel`).

Run from repo root:
    npm run models:duel
or directly:
    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
        --python tools/blender/duel_models.py

Emits deterministic GLBs into `games/duel/public/models/`:
  - duel_hero.glb        (Clockwork Duelist Hero)
  - duel_automaton.glb   (Clockwork Automaton sentry foe)
  - pendulum_warden.glb  (Hours 1-4 Boss: The Pendulum Warden)

Reference turnaround sheets live in `docs/art/duel/`.
"""
import os
import sys

THIS_DIR = os.path.dirname(os.path.abspath(__file__))
if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

from common import export_glb, gear, humanoid, joint, part, reset  # noqa: E402

OUT_DIR = os.path.normpath(
    os.path.join(THIS_DIR, '..', '..', 'games', 'duel', 'public', 'models')
)


# ---------------------------------------------------------------- Duel Hero
def build_duel_hero():
    """Agile steel-and-brass clockwork duelist with glowing chest core, sword, and gear buckler."""
    reset()
    J = humanoid(height=1.0, bulk=1.0)

    # Torso: beveled steel breastplate, crimson scarf/tabard, amber clockwork core, back gear
    part('Chest', 'cube', (0.60, 0.40, 0.56), (0, 0, 0.26), material='M_Steel', parent=J['Torso'], bevel=0.06, subsurf=1)
    part('ChestTrim', 'cube', (0.62, 0.06, 0.06), (0, -0.19, 0.44), material='M_Brass', parent=J['Torso'], bevel=0.015)
    part('CoreRing', 'torus', (0.22, 0.22, 0.06), (0, -0.21, 0.30), rot=(90, 0, 0), material='M_Brass', parent=J['Torso'], verts=16)
    part('CoreGlow', 'sphere', (0.14, 0.08, 0.14), (0, -0.22, 0.30), material='M_Glow', parent=J['Torso'], verts=12)
    gear('BackMedallion', 0.16, 0.05, teeth=8, loc=(0, 0.21, 0.30), rot=(90, 0, 0), material='M_Brass', hub_material='M_Dark', parent=J['Torso'])

    part('Scarf', 'torus', (0.42, 0.38, 0.13), (0, 0.02, 0.54), material='M_Cloth', parent=J['Torso'], verts=16)
    part('Belt', 'cyl', (0.58, 0.42, 0.10), (0, 0, -0.02), material='M_Leather', parent=J['Torso'])
    part('Buckle', 'cyl', (0.13, 0.13, 0.05), (0, -0.22, -0.02), rot=(90, 0, 0), material='M_Brass', parent=J['Torso'], verts=10)
    part('TabardFront', 'cube', (0.30, 0.05, 0.48), (0, -0.20, -0.26), material='M_Cloth', parent=J['Torso'], bevel=0.018)
    part('TabardBack', 'cube', (0.36, 0.05, 0.52), (0, 0.20, -0.26), material='M_Cloth', parent=J['Torso'], bevel=0.018)

    # Pauldrons (layered steel with brass rim & gear rivet)
    for side, x in (('L', 0.36), ('R', -0.36)):
        part('Pauldron' + side, 'sphere', (0.34, 0.34, 0.24), (x, 0, 0.50), material='M_Steel', parent=J['Torso'], verts=18)
        part('PauldronRim' + side, 'torus', (0.34, 0.34, 0.06), (x, 0, 0.43), material='M_Brass', parent=J['Torso'], verts=16)

    # Head: sleek knight helm with brass ridge & glowing amber visor slit
    part('Helm', 'sphere', (0.46, 0.48, 0.52), (0, 0, 0.18), material='M_Steel', parent=J['Head'], verts=20)
    part('HelmCrest', 'cube', (0.05, 0.40, 0.14), (0, 0.02, 0.42), material='M_Steel', parent=J['Head'], bevel=0.015)
    part('HelmBand', 'torus', (0.48, 0.50, 0.07), (0, 0, 0.14), material='M_Brass', parent=J['Head'], verts=20)
    part('Visor', 'cube', (0.28, 0.06, 0.045), (0, -0.23, 0.19), material='M_Glow', parent=J['Head'], bevel=0.01)

    # Arms
    for side, sgn in (('L', 1), ('R', -1)):
        arm = J['Arm' + side]
        part('UpperArm' + side, 'cyl', (0.15, 0.15, 0.28), (0, 0, -0.14), material='M_Dark', parent=arm, verts=12)
        part('Elbow' + side, 'sphere', (0.14, 0.14, 0.14), (0, 0, -0.28), material='M_Brass', parent=arm, verts=10)
        part('Vambrace' + side, 'frustum', (0.19, 0.19, 0.26), (0, 0, -0.38), rot=(180, 0, 0), material='M_Steel', parent=arm, bevel=0.01, verts=12)
        part('Gauntlet' + side, 'sphere', (0.16, 0.16, 0.15), (0.04 * sgn, -0.02, -0.50), material='M_Dark', parent=arm, verts=10)

    # Legs
    for side in ('L', 'R'):
        leg = J['Leg' + side]
        part('Thigh' + side, 'cyl', (0.20, 0.20, 0.34), (0, 0, -0.17), material='M_Steel', parent=leg, verts=12)
        part('Knee' + side, 'sphere', (0.18, 0.18, 0.16), (0, -0.04, -0.34), material='M_Brass', parent=leg, verts=10)
        part('Greave' + side, 'frustum', (0.21, 0.23, 0.32), (0, 0, -0.48), rot=(180, 0, 0), material='M_Steel', parent=leg, bevel=0.01, verts=12)
        part('Boot' + side, 'cube', (0.20, 0.30, 0.12), (0, -0.05, -0.70), material='M_Dark', parent=leg, bevel=0.04)

    # Right hand: clockwork rapier/longsword with glowing amber edge
    sword = joint('Sword', (0, 0, 0), J['HandR'])
    part('Grip', 'cyl', (0.05, 0.05, 0.22), (0, 0, 0), material='M_Leather', parent=sword, verts=10)
    part('Guard', 'cube', (0.34, 0.06, 0.06), (0, 0, 0.12), material='M_Brass', parent=sword, bevel=0.015)
    part('GuardGear', 'cyl', (0.11, 0.11, 0.05), (0, -0.02, 0.12), rot=(90, 0, 0), material='M_Gold', parent=sword, verts=10)
    part('Pommel', 'sphere', (0.08, 0.08, 0.08), (0, 0, -0.13), material='M_Brass', parent=sword, verts=10)
    part('Blade', 'cube', (0.09, 0.024, 1.00), (0, 0, 0.64), material='M_Steel', parent=sword, bevel=0.008)
    part('BladeTip', 'cone', (0.09, 0.024, 0.16), (0, 0, 1.22), material='M_Steel', parent=sword, verts=4)
    part('BladeGlow', 'cube', (0.03, 0.028, 0.86), (0, 0, 0.62), material='M_Glow', parent=sword)

    # Left hand: gear-rimmed antique brass buckler
    buckler = joint('Buckler', (0.08, -0.05, 0.06), J['HandL'])
    part('BucklerDisc', 'cyl', (0.50, 0.50, 0.05), (0, 0, 0), rot=(0, 90, 0), material='M_Brass', parent=buckler, verts=18)
    part('BucklerRim', 'torus', (0.50, 0.50, 0.07), (0.02, 0, 0), rot=(0, 90, 0), material='M_Gold', parent=buckler, verts=18)
    part('BucklerBoss', 'sphere', (0.16, 0.16, 0.10), (0.04, 0, 0), material='M_Brass', parent=buckler, verts=12)

    export_glb(OUT_DIR, 'duel_hero.glb')


# ---------------------------------------------------------------- Clockwork Automaton
def build_duel_automaton():
    """Stocky brass-and-iron mechanical sentry with ember furnace chest, back gears, and cleaver-halberd."""
    reset()
    J = humanoid(height=1.02, bulk=1.22)

    # Torso: chunky brass plates, fiery ribbed furnace chest, exposed back gears
    part('Chest', 'cube', (0.76, 0.50, 0.60), (0, 0, 0.28), material='M_Brass', parent=J['Torso'], bevel=0.06, subsurf=1)
    part('ChestFrame', 'cube', (0.34, 0.08, 0.30), (0, -0.25, 0.30), material='M_Dark', parent=J['Torso'], bevel=0.02)
    part('FurnaceGlow', 'cube', (0.26, 0.06, 0.22), (0, -0.26, 0.30), material='M_Ember', parent=J['Torso'], bevel=0.015)
    for x in (-0.07, 0.0, 0.07):
        part(f'Grate_{x:.2f}', 'cube', (0.022, 0.08, 0.24), (x, -0.28, 0.30), material='M_Brass', parent=J['Torso'])

    part('WaistCore', 'cyl', (0.52, 0.40, 0.18), (0, 0, -0.02), material='M_Dark', parent=J['Torso'], verts=14)
    part('Belt', 'cyl', (0.64, 0.46, 0.10), (0, 0, -0.08), material='M_Brass', parent=J['Torso'], verts=14)
    gear('BackGearMain', 0.20, 0.06, teeth=8, loc=(0, 0.26, 0.32), rot=(90, 0, 0), material='M_Brass', hub_material='M_Steel', parent=J['Torso'])
    gear('BackGearSub', 0.12, 0.05, teeth=6, loc=(0.18, 0.26, 0.16), rot=(90, 0, 0), material='M_Brass', hub_material='M_Dark', parent=J['Torso'])

    # Heavy brass pauldrons
    for side, x in (('L', 0.46), ('R', -0.46)):
        part('Pauldron' + side, 'sphere', (0.42, 0.42, 0.34), (x, 0, 0.50), material='M_Brass', parent=J['Torso'], verts=16)
        part('PauldronRim' + side, 'torus', (0.42, 0.42, 0.08), (x, 0, 0.40), material='M_Dark', parent=J['Torso'], verts=16)

    # Head: domed brass sentry helmet with ember visor slit
    part('Helm', 'cyl', (0.44, 0.44, 0.40), (0, 0, 0.18), material='M_Brass', parent=J['Head'], verts=16)
    part('HelmDome', 'sphere', (0.44, 0.44, 0.26), (0, 0, 0.34), material='M_Brass', parent=J['Head'], verts=16)
    part('HelmRidge', 'cube', (0.06, 0.46, 0.12), (0, 0, 0.44), material='M_Brass', parent=J['Head'], bevel=0.015)
    part('VisorRecess', 'cube', (0.30, 0.06, 0.08), (0, -0.21, 0.20), material='M_Dark', parent=J['Head'])
    part('VisorEye', 'cube', (0.24, 0.05, 0.04), (0, -0.23, 0.20), material='M_Ember', parent=J['Head'])

    # Arms (iron pistons + brass gauntlets)
    for side, sgn in (('L', 1), ('R', -1)):
        arm = J['Arm' + side]
        part('UpperArm' + side, 'cyl', (0.19, 0.19, 0.30), (0, 0, -0.15), material='M_Dark', parent=arm, verts=12)
        part('Elbow' + side, 'cyl', (0.18, 0.18, 0.14), (0, 0, -0.30), rot=(0, 90, 0), material='M_Steel', parent=arm, verts=12)
        part('Forearm' + side, 'cube', (0.22, 0.22, 0.28), (0, 0, -0.40), material='M_Brass', parent=arm, bevel=0.03)
        part('Fist' + side, 'cube', (0.20, 0.20, 0.16), (0.04 * sgn, -0.02, -0.52), material='M_Brass', parent=arm, bevel=0.03)

    # Legs (thick mechanical greaves)
    for side in ('L', 'R'):
        leg = J['Leg' + side]
        part('Thigh' + side, 'cube', (0.24, 0.24, 0.34), (0, 0, -0.17), material='M_Brass', parent=leg, bevel=0.03)
        part('Knee' + side, 'cyl', (0.18, 0.18, 0.16), (0, -0.03, -0.35), rot=(0, 90, 0), material='M_Steel', parent=leg, verts=12)
        part('Greave' + side, 'frustum', (0.26, 0.28, 0.34), (0, 0, -0.50), rot=(180, 0, 0), material='M_Brass', parent=leg, bevel=0.02, verts=12)
        part('Foot' + side, 'cube', (0.24, 0.34, 0.14), (0, -0.04, -0.71), material='M_Dark', parent=leg, bevel=0.03)

    # Right hand: heavy clockwork cleaver-halberd
    halberd = joint('Halberd', (0, 0, 0), J['HandR'])
    part('Shaft', 'cyl', (0.06, 0.06, 1.85), (0, 0, 0.40), material='M_Dark', parent=halberd, verts=10)
    part('ShaftCollar', 'cyl', (0.11, 0.11, 0.14), (0, 0, 1.15), material='M_Brass', parent=halberd, verts=12)
    gear('HalberdGear', 0.14, 0.05, teeth=8, loc=(0, 0, 1.24), rot=(0, 90, 0), material='M_Brass', hub_material='M_Steel', parent=halberd)
    part('CleaverBlade', 'cube', (0.04, 0.36, 0.56), (0, -0.18, 1.26), material='M_Steel', parent=halberd, bevel=0.012)
    part('CleaverSpike', 'cone', (0.05, 0.14, 0.24), (0, 0.10, 1.32), rot=(-70, 0, 0), material='M_Steel', parent=halberd, verts=6)

    export_glb(OUT_DIR, 'duel_automaton.glb')


# ---------------------------------------------------------------- Pendulum Warden (Hours 1-4 Boss)
def build_pendulum_warden():
    """Towering dark-iron & gilded-brass clocktower boss with swinging chest pendulum and greathammer-halberd."""
    reset()
    J = humanoid(height=1.55, bulk=1.50)

    # Torso: massive dark iron cuirass, gilded clock-face chest cavity, twin exhaust pipes & back gears
    part('Chest', 'cube', (1.10, 0.72, 0.90), (0, 0, 0.42), material='M_Dark', parent=J['Torso'], bevel=0.09, subsurf=1)
    part('ChestCavity', 'cyl', (0.52, 0.52, 0.12), (0, -0.34, 0.46), rot=(90, 0, 0), material='M_Dark', parent=J['Torso'], verts=20)
    part('ClockRing', 'torus', (0.58, 0.58, 0.10), (0, -0.37, 0.46), rot=(90, 0, 0), material='M_Gold', parent=J['Torso'], verts=24)
    part('ClockRingOuter', 'torus', (0.68, 0.68, 0.07), (0, -0.36, 0.46), rot=(90, 0, 0), material='M_Brass', parent=J['Torso'], verts=24)

    # Swinging chest pendulum joint (animatable around Y axis!)
    pend = joint('Pendulum', (0, -0.38, 0.62), J['Torso'])
    part('PendRod', 'cyl', (0.035, 0.035, 0.22), (0, 0, -0.11), material='M_Gold', parent=pend, verts=8)
    part('PendBob', 'sphere', (0.18, 0.12, 0.18), (0, -0.02, -0.20), material='M_Glow', parent=pend, verts=14)
    part('PendCore', 'sphere', (0.11, 0.14, 0.11), (0, -0.03, -0.20), material='M_Ember', parent=pend, verts=10)

    # Back gear pack + twin brass exhaust pipes
    gear('WardenBackGear', 0.30, 0.08, teeth=10, loc=(0, 0.38, 0.46), rot=(90, 0, 0), material='M_Brass', hub_material='M_Dark', parent=J['Torso'])
    gear('WardenBackGearSub', 0.16, 0.07, teeth=8, loc=(0.26, 0.37, 0.22), rot=(90, 0, 0), material='M_Brass', hub_material='M_Dark', parent=J['Torso'])
    for side, x in (('L', 0.26), ('R', -0.26)):
        part('Pipe' + side, 'cyl', (0.10, 0.10, 0.42), (x, 0.30, 0.84), rot=(-18, 0, 0), material='M_Brass', parent=J['Torso'], verts=12)
        part('PipeRim' + side, 'torus', (0.12, 0.12, 0.04), (x, 0.36, 1.03), rot=(-18, 0, 0), material='M_Gold', parent=J['Torso'], verts=12)

    # Belt & tattered crimson banner
    part('Belt', 'cyl', (0.94, 0.66, 0.16), (0, 0, -0.04), material='M_Dark', parent=J['Torso'], verts=16)
    part('BeltBuckle', 'cyl', (0.24, 0.24, 0.08), (0, -0.34, -0.04), rot=(90, 0, 0), material='M_Gold', parent=J['Torso'], verts=14)
    part('BannerFront', 'cube', (0.40, 0.06, 0.72), (0, -0.32, -0.44), material='M_Cloth', parent=J['Torso'], bevel=0.02)
    part('BannerBack', 'cube', (0.48, 0.06, 0.78), (0, 0.32, -0.46), material='M_Cloth', parent=J['Torso'], bevel=0.02)

    # Massive cathedral-bell shoulder pauldrons
    for side, x in (('L', 0.64), ('R', -0.64)):
        part('Pauldron' + side, 'sphere', (0.58, 0.56, 0.46), (x, 0, 0.74), material='M_Dark', parent=J['Torso'], verts=18)
        part('PauldronTrim' + side, 'torus', (0.58, 0.56, 0.10), (x, 0, 0.58), material='M_Brass', parent=J['Torso'], verts=18)
        part('PauldronCap' + side, 'torus', (0.36, 0.36, 0.07), (x, 0, 0.88), material='M_Gold', parent=J['Torso'], verts=14)

    # Head: cathedral bell helm with top finial ring
    part('BellHelm', 'frustum', (0.54, 0.54, 0.56), (0, 0, 0.24), material='M_Dark', parent=J['Head'], verts=18)
    part('BellCrown', 'sphere', (0.40, 0.40, 0.28), (0, 0, 0.48), material='M_Dark', parent=J['Head'], verts=16)
    part('BellRim', 'torus', (0.56, 0.56, 0.08), (0, 0, 0.02), material='M_Brass', parent=J['Head'], verts=18)
    part('BellRidge', 'cube', (0.07, 0.48, 0.46), (0, -0.04, 0.30), material='M_Brass', parent=J['Head'], bevel=0.015)
    part('BellFinial', 'torus', (0.14, 0.14, 0.04), (0, 0, 0.68), rot=(90, 0, 0), material='M_Gold', parent=J['Head'], verts=12)
    part('BellVisor', 'cube', (0.28, 0.06, 0.14), (0, -0.25, 0.20), material='M_Ember', parent=J['Head'])

    # Arms
    for side, sgn in (('L', 1), ('R', -1)):
        arm = J['Arm' + side]
        part('UpperArm' + side, 'cyl', (0.28, 0.28, 0.46), (0, 0, -0.22), material='M_Dark', parent=arm, verts=12)
        part('Elbow' + side, 'sphere', (0.24, 0.24, 0.24), (0, 0, -0.44), material='M_Brass', parent=arm, verts=12)
        part('Forearm' + side, 'frustum', (0.32, 0.32, 0.40), (0, 0, -0.60), rot=(180, 0, 0), material='M_Dark', parent=arm, bevel=0.02, verts=12)
        part('Cuff' + side, 'torus', (0.30, 0.30, 0.07), (0, 0, -0.74), material='M_Gold', parent=arm, verts=12)
        part('Gauntlet' + side, 'cube', (0.28, 0.28, 0.22), (0.04 * sgn, -0.02, -0.80), material='M_Dark', parent=arm, bevel=0.04)

    # Legs (heavy armored pillars)
    for side in ('L', 'R'):
        leg = J['Leg' + side]
        part('Thigh' + side, 'cube', (0.36, 0.36, 0.52), (0, 0, -0.26), material='M_Dark', parent=leg, bevel=0.05)
        part('Knee' + side, 'sphere', (0.30, 0.30, 0.26), (0, -0.05, -0.52), material='M_Brass', parent=leg, verts=12)
        part('Greave' + side, 'frustum', (0.38, 0.40, 0.50), (0, 0, -0.76), rot=(180, 0, 0), material='M_Dark', parent=leg, bevel=0.03, verts=12)
        part('Boot' + side, 'cube', (0.36, 0.48, 0.20), (0, -0.06, -1.10), material='M_Dark', parent=leg, bevel=0.05)
        part('BootTrim' + side, 'cube', (0.38, 0.10, 0.14), (0, -0.26, -1.10), material='M_Brass', parent=leg, bevel=0.02)

    # Right hand: massive two-handed pendulum greathammer-halberd
    weapon = joint('Weapon', (0, 0, 0), J['HandR'])
    part('Haft', 'cyl', (0.09, 0.09, 2.75), (0, 0, 0.55), material='M_Dark', parent=weapon, verts=12)
    part('HaftPommel', 'cone', (0.14, 0.14, 0.28), (0, 0, -0.92), rot=(180, 0, 0), material='M_Brass', parent=weapon, verts=8)
    part('HeadRing', 'torus', (0.36, 0.36, 0.12), (0, 0, 1.72), rot=(0, 90, 0), material='M_Gold', parent=weapon, verts=18)
    part('HeadCore', 'sphere', (0.24, 0.24, 0.24), (0, 0, 1.72), material='M_Glow', parent=weapon, verts=14)
    part('HammerBlock', 'cube', (0.28, 0.34, 0.38), (0, 0.34, 1.72), material='M_Dark', parent=weapon, bevel=0.04)
    part('HammerFace', 'cube', (0.30, 0.08, 0.40), (0, 0.51, 1.72), material='M_Brass', parent=weapon, bevel=0.02)
    part('AxeBlade', 'cube', (0.06, 0.48, 0.72), (0, -0.40, 1.72), material='M_Steel', parent=weapon, bevel=0.015)
    part('AxeEdge', 'cube', (0.03, 0.06, 0.68), (0, -0.64, 1.72), material='M_Ember', parent=weapon)
    part('TopSpike', 'cone', (0.12, 0.12, 0.46), (0, 0, 2.15), material='M_Steel', parent=weapon, verts=6)

    export_glb(OUT_DIR, 'pendulum_warden.glb')


if __name__ == '__main__':
    build_duel_hero()
    build_duel_automaton()
    build_pendulum_warden()
