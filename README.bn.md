<p align="center">
  <img src="docs/assets/logo.svg" alt="DepthReel logo" width="96" height="96">
</p>

# DepthReel 🎬

[English](README.md) · বাংলা

**যেকোনো ভিডিওকে grayscale depth-map ভিডিওতে রূপান্তর করুন — সম্পূর্ণ লোকালভাবে, শুধু CPU-তে। কোনো cloud নেই, কোনো API key নেই, কোনো upload নেই।**

সাদা = ক্যামেরার কাছে। কালো = দূরে। ঠিক যেমনটা AI ভিডিও টুলগুলো আশা করে।

**▶️ [এখনই ব্রাউজারে বিনামূল্যে চেষ্টা করুন](https://nababuddin.github.io/depthreel/)** — কোনো ইনস্টলেশন লাগবে না।

![DepthReel demo](docs/demo.gif)

*depthreel-এর আউটপুট, এক পাশে মূল ভিডিওর সঙ্গে।*

| | |
|---|---|
| **input** | আপনার মূল RGB ভিডিও |
| **output** | একটি grayscale depth-map ভিডিও — subject উজ্জ্বল সাদা, পটভূমি কালোয় মিলিয়ে যায় |

DepthReel একটি ছোট, মনোযোগী Python CLI, যা [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) Small মডেলকে [ONNX Runtime](https://onnxruntime.ai/)-এর মাধ্যমে চালিয়ে আপনার ভিডিওকে ফ্রেম ধরে ধরে depth map-এ রূপান্তর করে। এটি ControlNet, ComfyUI এবং অন্যান্য AI ভিডিও ওয়ার্কফ্লোর জন্য depth control ভিডিও তৈরির উদ্দেশ্যে বানানো — কিন্তু এটি যেকোনো জায়গাতেই কাজে লাগে যেখানে আপনার একটি depth pass দরকার।

## এটি যাদের জন্য

- 🎥 AI ভিডিও নির্মাতা, যাদের ControlNet / ComfyUI / Runway / Pika ওয়ার্কফ্লোর জন্য depth control ভিডিও দরকার
- 🎬 ভিডিও সম্পাদক, যারা depth-ভিত্তিক effect, masking বা compositing নিয়ে পরীক্ষা করছেন
- 🔒 যারা চান না তাদের ফুটেজ cloud সার্ভিসে upload হোক
- 🛠️ ডেভেলপার, যারা একটি সহজ, পাঠযোগ্য depth-estimation পাইপলাইন খুঁজছেন, যা তারা fork করে নিজের মতো করে নিতে পারবেন

## বৈশিষ্ট্য

- 🖥️ **শুধু CPU, লোকাল** — GPU লাগে না, API key লাগে না, আপনার ফুটেজ আপনার মেশিনেই থাকে
- 📦 **ছোট মডেল** — Depth Anything V2 Small ONNX, প্রায় 25 MB, প্রথম রানে একবার ডাউনলোড হয়
- 🎞️ **streaming পাইপলাইন** — ফ্রেম decode → infer → encode হয়, তাই লম্বা ভিডিওতেও মেমরি ব্যবহার সীমিত থাকে
- 🔊 **অডিও সংরক্ষিত** — মূল অডিও ট্র্যাক আউটপুটে কপি করা হয়
- 🌊 **temporal smoothing** — exponential smoothing ফ্রেম-থেকে-ফ্রেমে depth-এর ফ্লিকার কমায়
- 📁 **ব্যাচ মোড** — একবারে একটি পুরো ফোল্ডার প্রসেস করুন, recursive অপশনসহ
- 🐳 **Docker সাপোর্ট** — image তৈরি করুন এবং যেকোনো জায়গায় চালান

## প্রয়োজনীয়তা

- Python 3.10+
- আপনার `PATH`-এ `ffmpeg` এবং `ffprobe` ([download](https://ffmpeg.org/download.html))
- প্রথম রানের জন্য ইন্টারনেট সংযোগ (মডেল ডাউনলোড); এরপর এটি cache থেকে লোড হয়

## ইনস্টলেশন

```bash
git clone https://github.com/nababuddin/depthreel.git
cd depthreel
pip install .
```

## ব্যবহার

```bash
# input-এর পাশে input_depth.mp4 লেখে
depthreel input.mp4

# স্পষ্ট আউটপুট পথ
depthreel input.mp4 -o depth.mp4

# দ্রুত প্রসেসিংয়ের জন্য 720p-তে downscale করুন
depthreel input.mp4 --max-width 1280

# 2 ফ্রেমে 1টি প্রসেস করুন (আউটপুট fps অর্ধেক হয়)
depthreel input.mp4 --every 2

# একটি ফোল্ডারের সব ভিডিও প্রসেস করুন
depthreel ./clips --out-dir ./depth

# ফোল্ডার recursive-ভাবে, depth উল্টানো, অডিও ছাড়া
depthreel ./clips -r --out-dir ./depth --invert --no-audio

# colorized depth (turbo colormap)
depthreel input.mp4 --colormap turbo

# পাশাপাশি তুলনা: বামে মূল, ডানে depth
depthreel input.mp4 --side-by-side
```

### অপশনসমূহ

| ফ্ল্যাগ | ডিফল্ট | বিবরণ |
|---|---|---|
| `-o, --output PATH` | `<input>_depth.mp4` | আউটপুট ফাইল (শুধু একটি মাত্র input ফাইলের জন্য) |
| `--out-dir DIR` | — | ব্যাচ আউটপুটের ডিরেক্টরি |
| `-r, --recursive` | বন্ধ | input ডিরেক্টরিগুলো recursive-ভাবে অনুসন্ধান করুন |
| `--max-width N` | — | এত pixel প্রস্থে downscale করুন (aspect ratio বজায় থাকে) |
| `--every N` | `1` | প্রতি Nটি ফ্রেমের মধ্যে 1টি প্রসেস করুন |
| `--invert` | বন্ধ | depth উল্টে দিন (কালো = কাছে) |
| `--no-audio` | বন্ধ | মূল অডিও বাদ দিন |
| `--smoothing A` | `0.5` | temporal smoothing-এর মাত্রা, 0.0–1.0 (`1.0` = বন্ধ) |
| `--colormap NAME` | `grayscale` | `grayscale`, `turbo`, `inferno`, `viridis`, অথবা `jet` |
| `--side-by-side` | বন্ধ | বামে মূল ভিডিও, ডানে depth (আউটপুটের প্রস্থ দ্বিগুণ) |
| `--model-path PATH` | cache | লোকাল ONNX মডেল ফাইল ব্যবহার করুন |
| `--overwrite` | বন্ধ | বিদ্যমান আউটপুট ফাইল প্রতিস্থাপন করুন |
| `-q, --quiet` | বন্ধ | progress bar বন্ধ করুন |
| `--version` | — | সংস্করণ দেখান এবং বেরিয়ে যান |

> [!TIP]
> CPU-তে দ্রুততর রানের জন্য `--max-width 640` অথবা `--every 2` চেষ্টা করুন। depth map-এর সাধারণত উচ্চ resolution লাগে না।

## Docker

```bash
docker build -t depthreel .
docker run --rm -v "$PWD:/data" depthreel /data/input.mp4 -o /data/depth.mp4
```

## উদাহরণ

[`examples/`](examples/) দেখুন — সেখানে একটি ছোট script আছে, যা একটি synthetic ভিডিও তৈরি করে এবং তার ওপর DepthReel চালায়, তাই নিজের ফুটেজ ছাড়াই আপনি পুরো পাইপলাইনটি পরীক্ষা করতে পারবেন।

## এটি কীভাবে কাজ করে

1. `ffprobe` input পড়ে (মাত্রা, fps, অডিও আছে কিনা)।
2. `ffmpeg` কাঁচা RGB ফ্রেম পাইপ করে; প্রতিটি ফ্রেম 518×518-তে resize করে মডেল দিয়ে চালানো হয়।
3. কাঁচা depth 1st/99th percentile দিয়ে normalize করা হয় (outlier-প্রতিরোধী), আগের ফ্রেমের সঙ্গে blend করা হয়, এবং grayscale-এ রূপান্তর করা হয়।
4. ফ্রেমগুলো H.264 MP4 হিসেবে encode করা হয়; মূল অডিও mux করে ফিরিয়ে দেওয়া হয়।

## আর্কিটেকচার

```
input.mp4
    │
    ▼
┌──────────────┐   raw RGB frames   ┌───────────────────┐
│   ffmpeg     │ ─────────────────▶ │  Depth Anything   │
│  (decode)    │                    │  V2 Small (ONNX)  │
└──────────────┘                    └─────────┬─────────┘
                                              │ raw depth
                                              ▼
                                    ┌───────────────────┐
                                    │ normalize + smooth│
                                    │ + colormap        │
                                    └─────────┬─────────┘
                                              │ gray frames
                                              ▼
┌──────────────┐   audio (copy)     ┌───────────────────┐
│  original    │ ─────────────────▶ │   ffmpeg encode   │ ──▶ depth.mp4
│  audio track │                    │   (H.264 MP4)     │
└──────────────┘                    └───────────────────┘
```

## সমস্যা সমাধান

| সমস্যা | সমাধান |
|---|---|
| `ffmpeg not found on PATH` | ffmpeg ইনস্টল করুন এবং টার্মিনাল আবার চালু করুন |
| প্রথম রান ধীর / ডাউনলোড হয় | স্বাভাবিক — মডেলটি একবার ডাউনলোড হয় এবং `~/.cache/depthreel/`-এ cache করা হয় |
| আউটপুট ফ্লিকার করে | `--smoothing` কমান (যেমন `0.3`) |
| depth "ভুল দিকে" মনে হয় | `--invert` যোগ করুন — কিছু টুল কালো = কাছে আশা করে |
| খুব ধীর | `--max-width 640` দিয়ে downscale করুন অথবা `--every 2` ব্যবহার করুন |
| আউটপুট ফাইল আগে থেকেই আছে | `--overwrite` যোগ করুন অথবা অন্য আউটপুট পথ বেছে নিন |

আরও জানতে [FAQ ও ব্যবহারকারী গাইড](docs/FAQ.md) দেখুন।

## ডেভেলপমেন্ট

```bash
git clone https://github.com/nababuddin/depthreel.git
cd depthreel
pip install -e ".[dev]"
pytest
```

## রোডম্যাপ

- [x] Web UI (drag-and-drop, ব্রাউজারে preview)
- [x] colorized depth আউটপুট (turbo/inferno/viridis/jet colormap)
- [x] পাশাপাশি (input + depth) তুলনামূলক ভিডিও
- [ ] GPU execution provider (CUDA / CoreML / DirectML)
- [ ] Base/Large মডেলের সাপোর্ট (নিচের লাইসেন্স নোট দেখুন)

আইডিয়া আছে? [issue খুলুন](https://github.com/nababuddin/depthreel/issues) অথবা [ISSUES.md](ISSUES.md) দেখুন।

## অবদান রাখা

অবদান স্বাগত! [CONTRIBUTING.md](CONTRIBUTING.md) পড়ুন এবং [ISSUES.md](ISSUES.md)-এ কাজের তালিকা দেখুন।

## কৃতজ্ঞতা

- [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) — depth estimation মডেল
- [ONNX Runtime](https://onnxruntime.ai/) — inference engine
- [FFmpeg](https://ffmpeg.org/) — ভিডিও decode/encode

## লাইসেন্স

MIT — [LICENSE](LICENSE) দেখুন।

> [!WARNING]
> **মডেলের লাইসেন্স:** DepthReel Depth Anything V2-এর **Small** ভ্যারিয়েন্ট ডাউনলোড করে, যা **Apache-2.0** লাইসেন্সের অধীনে। Base, Large এবং Giant ভ্যারিয়েন্টগুলো **CC-BY-NC-4.0** (শুধু অ-বাণিজ্যিক) — আপনি যদি সেগুলো ব্যবহার করেন, তাহলে সেগুলোর লাইসেন্স মেনে চলা আপনার দায়িত্ব।
