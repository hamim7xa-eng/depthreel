# Examples

No sample media is bundled with this repo (no copyrighted clips, no large
binaries). Generate a tiny synthetic test clip yourself with ffmpeg, then
run DepthReel on it:

```bash
# 1. Make a 3-second synthetic clip (moving test pattern, no copyright)
ffmpeg -f lavfi -i testsrc2=size=640x360:rate=30:duration=3 \
       -c:v libx264 -pix_fmt yuv420p examples/testsrc.mp4

# 2. Convert it (model path per the main README's "Get the model" section)
depthreel examples/testsrc.mp4 --model models/onnx/model_quantized.onnx

# -> examples/testsrc-depth.mp4  (white = near, black = far)
```

Try the flags on it:

```bash
depthreel examples/testsrc.mp4 --invert                 # near = black
depthreel examples/testsrc.mp4 --fps 12                 # fewer frames, faster
depthreel examples/testsrc.mp4 --start 1 --end 2        # trim to 1 second
```

A real before/after demo clip (original footage, shot for this project)
is on the roadmap — see `ISSUES.md`. If you'd like to contribute one,
open an issue first so we can agree on licensing (CC0 preferred).
