# The art

Every picture in `public/art`, the app icons and the link card are 3D models
written in Python and rendered with Blender's `bpy` module. Nothing is
downloaded, so anything can be changed and rendered again.

| File | What it makes |
| --- | --- |
| `kit.py` | Materials, lights, the camera, and the parts everyone is built from |
| `suspects.py` | The two bodies, a pawn and a robot, and everything they wear or hold |
| `cast.py` | Player faces, station suits, and one figure for every role |
| `scenes.py` | The five game islands, the line-up, the door, the logo, the props |
| `export.py` | Shrinks the renders to WebP and builds the icons and link card |

```bash
python -m venv venv && ./venv/bin/pip install bpy==5.1.2 pillow numpy
cd scripts/art
../../venv/bin/python cast.py /tmp/art/faces faces      # or: crew, roles
../../venv/bin/python cast.py /tmp/art/roles roles jester   # only one of them
../../venv/bin/python scenes.py /tmp/art/scenes logo door --draft   # quick and rough
../../venv/bin/python scenes.py /tmp/art/props moon sun ballot
../../venv/bin/python export.py /tmp/art
```

`export.py` expects five folders: `faces`, `crew`, `roles`, `props`, `scenes`.

**A new role** needs a figure in `cast.py` and a line in `src/data/roleLook.ts`
that names it. **A new face** needs one in `cast.py` and a line in
`src/lib/faces.ts`.

`RammettoOne.ttf` is the title typeface, by The Rammetto Project Authors, used under the
[SIL Open Font License](https://openfontlicense.org).
