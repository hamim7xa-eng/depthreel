"""Unit tests for DepthReel's pure functions.

These run without a model, without ffmpeg, and without any video files.
"""

import numpy as np
import pytest

from depthreel.core import (
    default_output_path,
    even_size,
    median_filter_1d,
    model_input_size,
    normalize_depth,
    percentile_range,
    smooth_ranges,
)


# --- model_input_size -------------------------------------------------------

def test_model_input_size_caps_long_side():
    w, h = model_input_size(1920, 1080)
    assert max(w, h) <= 518
    assert w % 14 == 0 and h % 14 == 0


def test_model_input_size_preserves_aspect_roughly():
    w, h = model_input_size(1920, 1080)  # 16:9
    assert abs(w / h - 16 / 9) < 0.06


def test_model_input_size_vertical_video():
    w, h = model_input_size(1080, 1920)  # 9:16 reel
    assert h > w
    assert max(w, h) <= 518
    assert w % 14 == 0 and h % 14 == 0


def test_model_input_size_small_video_not_upscaled():
    w, h = model_input_size(320, 180)
    assert w <= 320 + 14 and h <= 180 + 14
    assert w % 14 == 0 and h % 14 == 0


def test_model_input_size_square():
    assert model_input_size(1024, 1024) == (518, 518)


def test_model_input_size_tiny_video_minimum():
    w, h = model_input_size(16, 16)
    assert w >= 14 and h >= 14


def test_model_input_size_custom_cap():
    w, h = model_input_size(1920, 1080, max_long_side=280)
    assert max(w, h) <= 280


def test_model_input_size_rejects_bad_dims():
    with pytest.raises(ValueError):
        model_input_size(0, 1080)
    with pytest.raises(ValueError):
        model_input_size(1920, -1)


# --- even_size --------------------------------------------------------------

def test_even_size():
    assert even_size(1920, 1080) == (1920, 1080)
    assert even_size(1919, 1079) == (1918, 1078)
    assert even_size(1, 1) == (2, 2)


# --- median_filter_1d -------------------------------------------------------

def test_median_filter_removes_spike():
    a = np.array([1.0, 1.0, 100.0, 1.0, 1.0])
    out = median_filter_1d(a, 3)
    assert out[2] == 1.0


def test_median_filter_window_one_is_identity():
    a = np.array([3.0, 1.0, 4.0])
    assert np.allclose(median_filter_1d(a, 1), a)


def test_median_filter_even_window_forced_odd():
    a = np.arange(10, dtype=float)
    out = median_filter_1d(a, 4)
    assert len(out) == 10


def test_median_filter_empty_and_single():
    assert len(median_filter_1d(np.array([]), 5)) == 0
    assert np.allclose(median_filter_1d(np.array([7.0]), 5), [7.0])


def test_median_filter_rejects_2d():
    with pytest.raises(ValueError):
        median_filter_1d(np.zeros((2, 2)), 3)


# --- smooth_ranges ----------------------------------------------------------

def test_smooth_ranges_guarantees_hi_above_lo():
    los = np.array([5.0, 5.0, 5.0])
    his = np.array([5.0, 5.0, 5.0])  # flat/black frames
    lo_s, hi_s = smooth_ranges(los, his, 3)
    assert np.all(hi_s > lo_s)


def test_smooth_ranges_damps_flicker():
    los = np.array([0.0, 0.0, 10.0, 0.0, 0.0])
    his = np.array([1.0, 1.0, 11.0, 1.0, 1.0])
    lo_s, _ = smooth_ranges(los, his, 3)
    assert lo_s[2] < 10.0


# --- percentile_range / normalize_depth ------------------------------------

def test_percentile_range_ignores_outliers():
    depth = np.concatenate([np.linspace(0, 1, 1000), [1000.0, -1000.0]])
    lo, hi = percentile_range(depth)
    assert -0.1 < lo < 0.1
    assert 0.9 < hi < 1.1


def test_normalize_depth_near_is_white():
    depth = np.array([[0.0, 5.0, 10.0]])  # larger = nearer
    out = normalize_depth(depth, lo=0.0, hi=10.0)
    assert out.dtype == np.uint8
    assert out[0, 0] == 0
    assert out[0, 2] == 255
    assert 120 < out[0, 1] < 135


def test_normalize_depth_invert():
    depth = np.array([[0.0, 10.0]])
    out = normalize_depth(depth, lo=0.0, hi=10.0, invert=True)
    assert out[0, 0] == 255
    assert out[0, 1] == 0


def test_normalize_depth_clips_out_of_range():
    depth = np.array([[-50.0, 50.0]])
    out = normalize_depth(depth, lo=0.0, hi=10.0)
    assert out[0, 0] == 0 and out[0, 1] == 255


def test_normalize_depth_flat_frame_no_crash():
    depth = np.full((4, 4), 3.0)
    out = normalize_depth(depth, lo=3.0, hi=3.0)
    assert out.shape == (4, 4)


# --- default_output_path ----------------------------------------------------

def test_default_output_path():
    assert str(default_output_path("clip.mp4")) == "clip-depth.mp4"
    assert str(default_output_path("/a/b/my.reel.mov")) == "/a/b/my.reel-depth.mp4"
