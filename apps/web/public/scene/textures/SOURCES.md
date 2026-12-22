# Surfaces for 3D scenery

Images a part library can name in a material's `texture` (packages/engine/src/scene.ts). The image is a pale
surface, tinted by the material's colour. A `_normal` image, if present, gives the surface its grain under light.
They are scaled down to 512 px (the garden to 1024 px and blurred, as seen out of focus through a window) to keep
the viewer light on phones.

All from Poly Haven, licensed CC0 (public domain, commercial use allowed, no attribution required):

| File | Source |
| --- | --- |
| plaster.jpg, plaster_normal.jpg | https://polyhaven.com/a/white_stucco |
| oak_floor.jpg, oak_floor_normal.jpg | https://polyhaven.com/a/laminate_floor_02 |
| pavement.jpg, pavement_normal.jpg | https://polyhaven.com/a/concrete_pavement |
| garden_view.jpg | https://polyhaven.com/a/borghese_gardens (tonemapped preview, cropped and blurred) |

License: https://polyhaven.com/license
