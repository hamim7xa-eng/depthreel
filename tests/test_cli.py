"""CLI argument-parsing tests (no model / ffmpeg needed)."""

import pytest

from depthreel.cli import parse_args


def test_minimal_args_default_output():
    args = parse_args(["clip.mp4"])
    assert str(args.input) == "clip.mp4"
    assert str(args.output) == "clip-depth.mp4"
    assert args.fps is None
    assert args.invert is False
    assert args.keep_audio is False
    assert args.batch_size == 8
    assert args.crf == 16


def test_all_flags():
    args = parse_args([
        "in.mp4", "-o", "out.mp4", "--model", "m.onnx", "--fps", "24",
        "--start", "3.9", "--end", "35.7", "--invert",
        "--batch-size", "4", "--threads", "2", "--crf", "20",
        "--keep-audio", "--max-model-side", "392",
    ])
    assert str(args.output) == "out.mp4"
    assert str(args.model) == "m.onnx"
    assert args.fps == 24.0
    assert args.start == 3.9 and args.end == 35.7
    assert args.invert is True
    assert args.batch_size == 4 and args.threads == 2 and args.crf == 20
    assert args.keep_audio is True
    assert args.max_model_side == 392


def test_end_must_be_after_start():
    with pytest.raises(SystemExit):
        parse_args(["in.mp4", "--start", "10", "--end", "5"])


def test_negative_fps_rejected():
    with pytest.raises(SystemExit):
        parse_args(["in.mp4", "--fps", "-30"])


def test_zero_batch_size_rejected():
    with pytest.raises(SystemExit):
        parse_args(["in.mp4", "--batch-size", "0"])


def test_crf_out_of_range_rejected():
    with pytest.raises(SystemExit):
        parse_args(["in.mp4", "--crf", "99"])


def test_missing_input_rejected():
    with pytest.raises(SystemExit):
        parse_args([])
