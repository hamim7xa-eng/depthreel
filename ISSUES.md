# Ready-to-create GitHub issues

These 25 issues are pre-written so the maintainer can create them on
GitHub at launch (and so contributors can see the full menu). Each is
genuinely useful, scoped to be completable by an external contributor,
and has acceptance criteria. Labels use GitHub defaults plus
`good first issue` / `help wanted` where apt.

**Maintainer note:** create these as real GitHub issues at launch,
spread over the first days rather than all at once, and pin 3–5
`good first issue` ones. Comment "assigned to you — ask anything here"
when someone claims one.

---

### 1. Windows install guide (step-by-step, with screenshots)
- **Labels:** `documentation`, `good first issue`
- **Description:** Windows is where most AI-video creators are, and
  ffmpeg/Python PATH setup is the #1 place they get stuck. Write
  `docs/install-windows.md`: Python install (check "Add to PATH"),
  `winget install Gyan.FFmpeg`, model download, first run, and the
  three most common errors with fixes.
- **Acceptance:** A Windows user with no dev background can follow it
  end-to-end; commands copy-paste correctly; linked from README.

### 2. macOS install guide (Apple Silicon + Intel)
- **Labels:** `documentation`, `good first issue`
- **Description:** Same as the Windows guide but for macOS: Homebrew
  ffmpeg, Python via brew/python.org, model download, first run, and
  any Apple-Silicon-specific notes (onnxruntime wheels, threads).
- **Acceptance:** Verified on a real Mac; linked from README.

### 3. Linux install guide (Ubuntu/Debian + Arch/Fedora notes)
- **Labels:** `documentation`, `good first issue`
- **Description:** `docs/install-linux.md` covering apt/dnf/pacman
  ffmpeg, venv creation, model download, first run.
- **Acceptance:** Verified on at least one distro; linked from README.

### 4. Add a before/after demo to the README
- **Labels:** `documentation`, `help wanted`
- **Description:** Produce a short side-by-side demo (GIF or linked
  video) from **original or CC0 footage only** — e.g. a phone clip of a
  room/street — showing input vs depth output. Document exactly how it
  was made so it's reproducible.
- **Acceptance:** Media is CC0/original with source stated; README
  table shows it; file size reasonable (<10 MB GIF or external link).

### 5. Benchmark table from real machines
- **Labels:** `documentation`, `good first issue`
- **Description:** Add `docs/benchmarks.md` and contribute your own row:
  CPU, OS, clip resolution/fps/duration, flags, wall time, sec/frame.
  Include the exact command used.
- **Acceptance:** Table format defined; at least your machine's row
  added with reproducible details.

### 6. Still-image input: depth map PNG from a photo
- **Labels:** `enhancement`, `help wanted`
- **Description:** `depthreel photo.jpg -o photo-depth.png` should work:
  detect image input by extension, run one inference, normalize, save
  PNG at source resolution. Reuse existing core helpers.
- **Acceptance:** Works for jpg/png; `--invert` respected; unit test for
  the image path; README example added.

### 7. Batch folder mode
- **Labels:** `enhancement`
- **Description:** `depthreel ./clips/` processes every video in a
  folder, writing `<name>-depth.mp4` beside each, skipping files that
  already have outputs (with `--overwrite` to force). Continue past
  per-file errors and summarize at the end.
- **Acceptance:** Mixed folder (videos + non-videos) handled; summary
  printed; tests for file discovery/skip logic.

### 8. GIF output (`--format gif`)
- **Labels:** `enhancement`, `good first issue`
- **Description:** Support `--format gif` (and infer from `-o out.gif`):
  encode via ffmpeg palettegen/paletteuse for quality, sensible default
  fps cap (e.g. 15) unless `--fps` given.
- **Acceptance:** GIF plays, depth readable; documented in README;
  audio flags ignored gracefully with a warning.

### 9. WebM output (`--format webm`)
- **Labels:** `enhancement`, `good first issue`
- **Description:** Support WebM/VP9 output for web embedding, inferred
  from extension or `--format`. Map `--crf` sensibly for VP9.
- **Acceptance:** WebM plays in browsers; README updated.

### 10. Color depth colormaps (`--colormap turbo|inferno|viridis`)
- **Labels:** `enhancement`
- **Description:** Optional colorized depth for previews/demos (grayscale
  stays default — it's what models want). Implement LUTs with numpy
  only (no matplotlib dependency); include at least turbo + inferno.
- **Acceptance:** `--colormap` flag works with `--invert`; LUT unit
  tests (endpoints, monotonic-ish); README example.

### 11. Progress bar with ETA
- **Labels:** `enhancement`, `good first issue`
- **Description:** Replace/augment the periodic log lines with a proper
  progress indicator (frames done / estimated total from duration×fps,
  elapsed, ETA). No new heavy dependency — stdlib or a tiny optional
  one, justified in the PR. Must degrade cleanly when output isn't a TTY.
- **Acceptance:** Progress visible during long runs; CI/logs stay
  readable; `--quiet` flag to silence.

### 12. `--quiet` and `--verbose` flags
- **Labels:** `enhancement`, `good first issue`
- **Description:** `--quiet` prints only errors + final output path;
  `--verbose` shows ffmpeg commands and per-stage timings. Wire through
  the existing `log` callback.
- **Acceptance:** Both flags behave as described; tests for flag parsing.

### 13. Auto letterbox detection & crop (`--auto-crop`)
- **Labels:** `enhancement`, `help wanted`
- **Description:** Detect constant black bars (top/bottom, maybe sides)
  by sampling frames (ffmpeg `cropdetect` or numpy row/column means)
  and crop before inference so bars don't pollute depth; output is the
  cropped frame. Opt-in flag, off by default.
- **Acceptance:** Works on a synthetic letterboxed clip; no crop on
  full-frame video; detection logic unit-tested on synthetic arrays.

### 14. Streaming pipeline for long videos (low memory)
- **Labels:** `enhancement`, `help wanted`
- **Description:** Currently all raw depth frames are held in RAM for
  temporal smoothing. Add a streaming mode using a sliding smoothing
  window (delay output by half a window) so memory stays flat on
  hour-long clips. Keep the current mode as default if simpler.
- **Acceptance:** Memory roughly constant vs clip length (demonstrated);
  output visually equivalent; tests for the sliding-window logic.

### 15. GPU execution providers (`--provider cuda|coreml|directml`)
- **Labels:** `enhancement`, `help wanted`
- **Description:** Let users with `onnxruntime-gpu` etc. select an
  execution provider, with a clear error listing available providers
  when the requested one isn't installed. CPU remains default.
- **Acceptance:** `--provider cpu` works everywhere; invalid provider
  gives actionable error; docs note which pip package each needs.

### 16. Docker image + usage docs
- **Labels:** `enhancement`, `good first issue`
- **Description:** Add a `Dockerfile` (python slim + ffmpeg, non-root
  user, entrypoint = depthreel) and README section showing volume
  mounts for input/output/model. Model must NOT be baked into the image.
- **Acceptance:** `docker build` succeeds; documented command converts
  a clip; image doesn't contain weights.

### 17. Model auto-download command (`depthreel download-model`)
- **Labels:** `enhancement`
- **Description:** Subcommand that downloads the Small quantized ONNX
  from Hugging Face into `models/` with progress + checksum/size sanity
  check, so users skip manual steps. Must state the Apache-2.0 license
  and never fetch Base/Large. Consider stdlib urllib vs huggingface_hub
  dependency — justify in PR.
- **Acceptance:** Fresh checkout → one command → model ready; failure
  modes (offline, partial download) handled cleanly.

### 18. PNG frame-sequence output (`--frames`)
- **Labels:** `enhancement`, `good first issue`
- **Description:** Write depth as a folder of numbered PNGs
  (`frame_000001.png`, …) for ComfyUI/ControlNet pipelines that ingest
  image sequences.
- **Acceptance:** Frame count matches fps/duration; naming documented;
  works with trim flags.

### 19. Side-by-side output (`--side-by-side`)
- **Labels:** `enhancement`
- **Description:** Single output video with original left, depth right
  (or stacked for vertical video), for demos and social posts. Handle
  audio passthrough with `--keep-audio`.
- **Acceptance:** Correct geometry for 16:9 and 9:16; README example.

### 20. Config file support (`depthreel.toml`)
- **Labels:** `enhancement`
- **Description:** Read defaults (model path, threads, crf, fps) from a
  `depthreel.toml` in cwd or `~/.config/depthreel/`, with CLI flags
  overriding. Use stdlib `tomllib` (3.11+) with a graceful fallback.
- **Acceptance:** Precedence CLI > config > defaults, unit-tested;
  example config in docs.

### 21. More unit tests: probe parsing & error paths
- **Labels:** `test`, `good first issue`
- **Description:** Test `probe_video` JSON parsing with fixture payloads
  (mock subprocess), missing-ffmpeg/model error messages, and
  odd-dimension handling. No real ffmpeg/model needed.
- **Acceptance:** New tests pass in CI; coverage of error paths
  visibly improved.

### 22. Integration test with synthetic clip (CI, no model)
- **Labels:** `test`, `help wanted`
- **Description:** Add an opt-in integration test that generates a tiny
  clip with ffmpeg lavfi and runs the pipeline against a stub/fake ONNX
  session (dependency-injected), verifying frame count, dimensions, and
  grayscale output. Skips cleanly when ffmpeg is absent.
- **Acceptance:** Test runs locally with ffmpeg present, skips without;
  no model download in CI.

### 23. FAQ / troubleshooting page
- **Labels:** `documentation`, `good first issue`
- **Description:** `docs/faq.md`: "ffmpeg not found", "model not found",
  "output looks inverted", "it's slow", "black bars in depth",
  "which model may I use commercially?", "how do I use this in
  ComfyUI/ControlNet/Kling workflows?" — short, practical answers.
- **Acceptance:** Covers at least the questions above; linked from
  README; licensing answer matches README warning.

### 24. Workflow guides: using depth in ComfyUI & video models
- **Labels:** `documentation`, `help wanted`
- **Description:** Practical guide(s) in `docs/workflows/`: feeding
  DepthReel output into a ControlNet depth workflow and into
  reference/motion-guidance features of AI video tools, with settings
  that worked for you. Screenshots welcome (your own).
- **Acceptance:** Steps reproducible by a reader; no copyrighted assets;
  clearly separates verified steps from speculation.

### 25. Internationalization: translate the README
- **Labels:** `documentation`, `good first issue`
- **Description:** Translate README into another language
  (`README.<lang>.md`, e.g. Hindi, Bengali, Spanish, Portuguese,
  Japanese) and add a language switcher line at the top of the main
  README. Keep commands/flags untranslated.
- **Acceptance:** Complete translation (not machine-raw without human
  review — disclose AI assistance per CONTRIBUTING); switcher links work.
