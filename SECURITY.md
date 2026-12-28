# Security Policy

## Supported versions

DepthReel is pre-1.0. Security fixes land on the latest release /
`main` branch only.

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Instead, use GitHub's private vulnerability reporting:
**Security tab → Report a vulnerability** on
https://github.com/nababuddin/depthreel
(or contact the maintainer, [@nababuddin](https://github.com/nababuddin),
if that is unavailable).

Include: what the issue is, how to reproduce it, and the impact you
believe it has. You'll get an acknowledgment within a few days, and
credit in the fix notes if you'd like it.

## Scope notes

DepthReel runs fully locally: it reads a video file and a model file you
provide, and shells out to your local `ffmpeg`/`ffprobe`. It makes no
network calls. Reports about malicious video/model files are still
welcome — e.g. argument-injection via crafted filenames, or unsafe
handling of untrusted paths.
