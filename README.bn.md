# depthreel

[English](README.md) · বাংলা

যেকোনো ভিডিওকে grayscale depth-map ভিডিওতে রূপান্তর করুন (সাদা = কাছে, কালো = দূরে) — ControlNet, ComfyUI, Runway, Pika এবং অন্যান্য AI ভিডিও ওয়ার্কফ্লোর জন্য তৈরি।

depthreel সম্পূর্ণভাবে আপনার নিজের মেশিনে চলে। কোনো cloud নেই, কোনো API key নেই, কোনো upload নেই। এটি [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2)-এর Small ভ্যারিয়েন্ট ONNX হিসেবে CPU-তে চালায় এবং ফ্রেম ধরে ধরে streaming করে, তাই লম্বা ভিডিওতেও মেমরি ব্যবহার কম থাকে।

## depthreel কেন

- **লোকাল ও প্রাইভেট।** আপনার ফুটেজ কখনো আপনার কম্পিউটার ছাড়ে না।
- **CPU-only।** GPU লাগে না; আধুনিক ল্যাপটপেই চলে।
- **ভালো ডিফল্ট।** অডিও সংরক্ষিত থাকে, depth temporal smoothing সহ ম্যাপ করা হয় যাতে ফ্লিকার কমে, আর আউটপুট H.264 MP4 হয়।
- **স্ক্রিপ্ট করা যায়।** CLI ব্যাচ ওয়ার্কফ্লোর জন্য তৈরি এবং সবকিছুর ওপর নিখুঁত নিয়ন্ত্রণ দেয়।

## প্রয়োজনীয়তা

- Python 3.10 বা তার নতুন সংস্করণ
- `PATH`-এ `ffmpeg` এবং `ffprobe` ([download](https://ffmpeg.org/download.html))
- ইন্টারনেট সংযোগ শুধু প্রথমবার, যখন মডেলটি ডাউনলোড হয় (প্রায় 25 MB), তারপর থেকে এটি cache থেকে লোড হয়

## ইনস্টলেশন

```bash
pip install depthreel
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

> [!TIP]
> **একটি ফ্রেমে পরীক্ষা করুন আগে।** আপনি যে লুক চান তা ঠিক করতে একটি ছোট ক্লিপে `--max-height` আর `--smooth` নিয়ে পরীক্ষা করুন, তারপর পুরো ভিডিওতে চালান।

## Docker

```bash
docker build -t depthreel .
docker run --rm -v "$PWD:/data" depthreel /data/clip.mp4
```

## এটি কীভাবে কাজ করে

1. `ffprobe` input যাচাই করে এবং এর মাত্রা, fps ও অডিও ট্র্যাক পড়ে।
2. `ffmpeg` ফ্রেম decode করে; প্রতিটি ফ্রেম 518x518-তে resize করে Depth Anything V2 Small ONNX মডেল দিয়ে চালানো হয়।
3. depth percentile দিয়ে normalize করা হয়, temporal smoothing করা হয়, এবং grayscale-এ রূপান্তর করা হয়।
4. ফলাফল H.264 MP4 হিসেবে encode করা হয় এবং মূল অডিও আবার যোগ করা হয়।

## সমস্যা সমাধান

| সমস্যা | সমাধান |
| --- | --- |
| `ffmpeg not found` | ffmpeg ইনস্টল করুন এবং নিশ্চিত করুন এটি `PATH`-এ আছে |
| প্রথম রান ধীর | মডেলটি একবার ডাউনলোড হয় (প্রায় 25 MB) এবং cache করা হয় |
| আউটপুট ফ্লিকার করে | `--smooth` বাড়ান, যেমন `0.6` |
| depth উল্টো মনে হয় | `--invert` ব্যবহার করুন |
| খুব ধীর | `--max-height 720` দিয়ে downscale করুন অথবা `--frame-step 2` ব্যবহার করুন |

আরও জানতে [FAQ ও ব্যবহারকারী গাইড](docs/FAQ.md) দেখুন।

## রোডম্যাপ

- [ ] Web UI (drag-and-drop)
- [ ] GPU ব্যাকএন্ড (CUDA / CoreML / DirectML)
- [ ] ব্যাচ queue ও preset
- [ ] side-by-side ও colorized depth আউটপুট
- [ ] Base মডেলের সাপোর্ট (বড়, ধীর, আরও বিস্তারিত)

আইডিয়া আছে? [issue খুলুন](https://github.com/nababuddin/depthreel/issues)।

## অবদান রাখা

অবদান স্বাগত — [CONTRIBUTING.md](CONTRIBUTING.md) দেখুন। ভালো প্রথম কাজগুলো [ISSUES.md](ISSUES.md)-এ তালিকাভুক্ত আছে।

## লাইসেন্স

কোড: MIT, [LICENSE](LICENSE) দেখুন।

> [!WARNING]
> **মডেলের লাইসেন্স আলাদা।** Depth Anything V2-এর **Small** ভ্যারিয়েন্ট Apache-2.0 লাইসেন্সের অধীনে, কিন্তু **Base, Large এবং Giant** ভ্যারিয়েন্টগুলো **CC-BY-NC-4.0** লাইসেন্সের অধীনে — অর্থাৎ শুধু অ-বাণিজ্যিক (non-commercial) ব্যবহারের জন্য। depthreel শুধু Small মডেলটিই ডাউনলোড করে। আপনি যদি অন্য কোনো ভ্যারিয়েন্ট ব্যবহার করেন, তাহলে তার লাইসেন্স মেনে চলা আপনার দায়িত্ব।
