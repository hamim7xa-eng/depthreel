# Contributing to DepthReel

Thanks for being here. DepthReel is a small, friendly project — if this
is your first open-source contribution, you are exactly who this file is
written for.

## Ways to contribute

- **Pick an issue** from [`ISSUES.md`](ISSUES.md) or the GitHub Issues
  tab. Issues tagged `good first issue` are scoped to be completable in
  an evening.
- **Report a bug** with the bug-report template (include your OS, Python
  version, the exact command, and the full error output).
- **Improve docs** — install guides, examples, typo fixes, translations.
  Docs PRs are real PRs and get merged with the same respect as code.
- **Share a benchmark or example** from your machine / workflow.

Comment on an issue before starting big work so two people don't build
the same thing. For small fixes, just open the PR.

## Development setup

```bash
git clone https://github.com/nababuddin/depthreel.git
cd depthreel
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
```

You also need **ffmpeg** on your PATH to run the tool end-to-end
(the unit tests don't need it). To try a real conversion, download the
model as described in the README's "Get the model" section — never
commit model weights or video files; `.gitignore` already covers them.

## Running tests

```bash
pytest
```

All tests must pass. If you add a feature, add a test for it. Pure
functions (sizing, normalization, smoothing, argument parsing) are
tested without a model or ffmpeg — keep new logic testable the same way
where you can.

## Pull request process

1. Fork the repo and create a branch: `git checkout -b fix/short-name`
   (or `feat/…`, `docs/…`, `test/…`).
2. Make your change. Keep PRs focused — one issue per PR.
3. Run `pytest` and, if you touched the pipeline, do a quick manual run
   on a short clip (see `examples/README.md` for a synthetic one).
4. Open the PR using the template. Link the issue (`Fixes #12`),
   describe what changed and how you tested it.
5. **Review promise:** the maintainer aims to give every PR a first
   review within **3 days**. If a week passes with no response, a polite
   ping on the PR is welcome — it will never be held against you.
6. Address review comments with new commits (no force-push needed
   unless asked). Once approved, the maintainer merges.

## Code style

- Python 3.10+, standard library first; new dependencies need a reason
  stated in the PR.
- Follow the existing style: type hints on public functions, docstrings
  explaining *why*, small pure helpers in `core.py`, CLI concerns in
  `cli.py`.
- User-facing errors must be clear and actionable (say what to install,
  download, or fix) — see `DepthReelError` usage for the pattern.
- No model weights, videos, or other large binaries in commits.

## AI-assistance disclosure

Using AI tools (ChatGPT, Claude, Copilot, etc.) to help write code or
docs is **allowed** — this is a tool for AI creators, after all. Two
expectations:

1. **Disclose it** in the PR template checkbox. Honesty is never
   penalized; hiding it is the only problem.
2. **You own the code you submit.** You must be able to explain every
   line, and it must actually run. "The AI wrote it, I didn't test it"
   PRs will be closed.

The same goes for issues: AI-drafted bug reports are fine if the details
(command, error, versions) are real and verified by you.

## What gets merged / what doesn't

Merged happily: bug fixes, tests, docs, focused features from the
roadmap/`ISSUES.md`, performance improvements with before/after numbers.

Not merged: spam or trivial churn PRs (whitespace-only, renaming for no
reason), untested code, copyrighted media, model weights, or anything
that breaks the "runs locally, no API keys" principle without discussion.

## Code of Conduct

Be kind. See [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
