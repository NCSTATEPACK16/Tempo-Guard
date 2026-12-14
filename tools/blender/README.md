# tools/blender

Headless Blender scripts that emit GLBs into `games/<game>/public/models/`.

Run with Blender 5.2's CLI, for example:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/<script>.py
```

Scripts arrive with the Duel art slices (ported from the prototype's `build_models.py`).
