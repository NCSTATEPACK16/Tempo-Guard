# tools/blender

Headless Blender 5.2 scripts that emit deterministic `.glb` models into `games/<game>/public/models/`.

## Files
- `common.py` — Shared palette (`M_Steel`, `M_Brass`, `M_Cloth`, `M_Dark`, `M_Glow`, `M_Ember`, etc.), joint/primitive/gear helpers, humanoid rig layout, and `export_glb()`.
- `duel_models.py` — Clockwork Duel models (`duel_hero.glb`, `duel_automaton.glb`, `pendulum_warden.glb`), matching the turnaround sheets in `docs/art/duel/`.

## Usage
Runs in an isolated headless background process (`--background --factory-startup`), so it is safe to run even while Blender GUI is open:

```bash
npm run models:duel
```

Or invoke any script directly:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python tools/blender/<script>.py
```
