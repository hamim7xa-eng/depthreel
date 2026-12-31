# DepthReel

[English](README.md) · বাংলা

যেকোনো ভিডিওকে grayscale depth-map ভিডিওতে রূপান্তর করুন (সাদা = কাছে, কালো = দূরে) — ControlNet, ComfyUI, Runway, Pika এবং অন্যান্য AI ভিডিও ওয়ার্কফ্লোর জন্য তৈরি।

আপনি ইনস্টল না করেই [ব্রাউজারে বিনামূল্যে চেষ্টা করতে পারেন](https://nababuddin.github.io/depthreel/)।

depthreel সম্পূর্ণভাবে আপনার নিজের মেশিনে চলে। কোনো cloud নেই, কোনো API key নেই, কোনো upload নেই। এটি [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2)-এর Small ভ্যারিয়েন্ট ONNX হিসেবে CPU-তে চালায় এবং ফ্রেম ধরে ধরে streaming করে, তাই লম্বা ভিডিওতেও মেমরি ব্যবহার কম থাকে।

```
input.mp4 ──▶ ffmpeg decode ──▶ Depth Anything V2 Small (ONNX, CPU)
                                        │
                                        ▼
                              per-frame depth ──▶ normalize + temporal smooth
                                        │
                                        ▼
                              ffmpeg encode ──▶ input_depth.mp4 (+ original audio)
```

## আগে / পরে

| আগে (input) | পরে (depth map) |
|---|---|
| RGB ভিডিও | grayscale, মসৃণ gradient, সাদা = কাছে |

Depth প্রতি ফ্রেমে normalize করা হয় (2nd/98th percentile), তারপর temporal smoothing করা হয় যাতে ফ্লিকার কমে।

> Demo GIF শীঘ্রই আসছে — `docs/`-এ একটি `demo.gif` যোগ করুন এবং এখানে লিঙ্ক করুন।

## প্রয়োজনীয়তা

- Python 3.10 বা তার নতুন সংস্করণ
- `PATH`-এ `ffmpeg` এবং `ffprobe` ([download](https://ffmpeg.org/download.html))
- ইন্টারনেট সংযোগ শুধু প্রথমবার, যখন মডেলটি ডাউনলোড হয় (প্রায় 25 MB), তারপর থেকে এটি cache থেকে লোড হয়

## ইনস্টলেশন

```bash
git clone https://github.com/nababuddin/depthreel.git
cd depthreel
pip install .
```

## মডেলটি সংগ্রহ করুন

প্রথম রানেই depthreel নিজে থেকে মডেলটি ডাউনলোড করে। আপনি যদি চান এটি আগে থেকে এনে রাখতে, তাহলে এই script-টি চালান:

```bash
python scripts/download_model.py
```

এটি ONNX মডেলটি আপনার ব্যবহারকারী cache ডিরেক্টরিতে (`~/.cache/depthreel/`) রাখে।

> [!WARNING]
> **মডেলের লাইসেন্স আলাদা।** Depth Anything V2-এর **Small** ভ্যারিয়েন্ট Apache-2.0 লাইসেন্সের অধীনে, কিন্তু **Base, Large এবং Giant** ভ্যারিয়েন্টগুলো **CC-BY-NC-4.0** লাইসেন্সের অধীনে — অর্থাৎ শুধু অ-বাণিজ্যিক (non-commercial) ব্যবহারের জন্য। depthreel শুধু Small মডেলটিই ডাউনলোড করে। আপনি যদি অন্য কোনো ভ্যারিয়েন্ট ব্যবহার করেন, তাহলে তার লাইসেন্স মেনে চলা আপনার দায়িত্ব।

## Docker দিয়ে চালান

```bash
docker build -t depthreel .
docker run --rm -v "$PWD:/data" depthreel /data/clip.mp4
```

## ব্যবহার

```bash
# সবচেয়ে সহজ রূপ: input-এর পাশে clip_depth.mp4 লেখে
depthreel clip.mp4

# স্পষ্ট আউটপুট পথ
depthreel clip.mp4 -o depth.mp4

# ছোট আউটপুটের জন্য 720p-তে downscale করুন, 2 ফ্রেমে 1টি করে নিন
depthreel clip.mp4 --max-height 720 --frame-step 2

# একটি পুরো ফোল্ডার প্রসেস করুন
depthreel ./clips --recursive --out-dir ./depth
```

## অপশনসমূহ

| অপশন | ডিফল্ট | বিবরণ |
| --- | --- | --- |
| `-o`, `--output` | `<input>_depth.mp4` | আউটপুট ফাইল (শুধু একটি মাত্র input-এর ক্ষেত্রে) |
| `--out-dir` | — | ব্যাচ আউটপুটের ডিরেক্টরি |
| `-r`, `--recursive` | বন্ধ | input ডিরেক্টরিগুলো recursive-ভাবে ঘুরে দেখুন |
| `--max-height` | `0` (বন্ধ) | এত pixel উচ্চতায় downscale করুন (aspect ratio বজায় থাকে) |
| `--frame-step N` | `1` | প্রতি Nটি ফ্রেমের মধ্যে 1টি প্রসেস করুন; আউটপুট fps সেই অনুযায়ী কমে |
| `--invert` | বন্ধ | depth উল্টে দিন (কালো = কাছে) |
| `--no-audio` | বন্ধ | মূল অডিও ট্র্যাক ফেলে দিন |
| `--smooth A` | `0.35` | temporal smoothing-এর মাত্রা, `0` থেকে `0.95` পর্যন্ত |
| `--overwrite` | বন্ধ | বিদ্যমান আউটপুট প্রতিস্থাপন করুন |
| `-q`, `--quiet` | বন্ধ | progress bar লুকান |
| `-v`, `--verbose` | বন্ধ | ডিবাগ আউটপুট দেখান |
| `--version` | — | সংস্করণ ছাপুন এবং বেরিয়ে যান |
| `--help` | — | সাহায্য দেখান |

## কতটা দ্রুত?

আধুনিক CPU-তে, 720p-তে, প্রতি ফ্রেমে প্রায় 0.2–0.5 সেকেন্ড আশা করুন, অর্থাৎ 10 সেকেন্ডের 30 fps ক্লিপের জন্য কয়েক মিনিট। GPU লাগে না।

## টিপস

- ফ্লিকার বেশি হলে `--smooth` বাড়ান (যেমন `0.6`)।
- লম্বা ভিডিওর জন্য `--frame-step 2` গতি দ্বিগুণ করে।
- depth map-এর সাধারণত উচ্চ resolution লাগে না; `--max-height 720` একটি ভালো ডিফল্ট।
- আপনার টুল যদি উল্টো convention আশা করে, তাহলে `--invert` ব্যবহার করুন।

## রোডম্যাপ

- [ ] Web UI (drag-and-drop)
- [ ] GPU ব্যাকএন্ড (CUDA / CoreML / DirectML)
- [ ] ব্যাচ queue ও preset
- [ ] side-by-side ও colorized depth আউটপুট
- [ ] Base মডেলের সাপোর্ট (বড়, ধীর, আরও বিস্তারিত)
- [ ] Docker image প্রকাশ করুন
- [ ] `pip install depthreel` (PyPI)
- [ ] উদাহরণ গ্যালারি
- [ ] আরও ভাষায় ডকুমেন্টেশন

আইডিয়া আছে? [issue খুলুন](https://github.com/nababuddin/depthreel/issues)।

## অবদান রাখা

অবদান স্বাগত — [CONTRIBUTING.md](CONTRIBUTING.md) দেখুন। ভালো প্রথম কাজগুলো [ISSUES.md](ISSUES.md)-এ তালিকাভুক্ত আছে।

## রক্ষণাবেক্ষণকারী

[@nababuddin](https://github.com/nababuddin) দ্বারা রক্ষণাবেক্ষণ করা হয়।

## লাইসেন্স

কোড: MIT, [LICENSE](LICENSE) দেখুন।

মডেলের লাইসেন্সের জন্য উপরের সতর্কবার্তাটি দেখুন।
