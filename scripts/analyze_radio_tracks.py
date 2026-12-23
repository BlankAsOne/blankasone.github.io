#!/usr/bin/env python3
"""
Blank Radio Track Analyzer
Measures real durationSec, bpm, beatOffsetSec, energy, and danceStyle for every
video game OST track in radio/data/tracks.json, and regenerates radio/data/stations.js.

Usage:
  python3 scripts/analyze_radio_tracks.py
  python3 scripts/analyze_radio_tracks.py --catalog radio/data/tracks.json --radio-dir radio
"""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 22050
N_FFT = 1024
HOP = 256
FPS = SR / HOP  # ~86.1328 frames/sec


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def decode_mono_pcm(path: Path, sr: int = SR) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-loglevel", "error",
            "-i", str(path),
            "-ac", "1",
            "-ar", str(sr),
            "-f", "f32le",
            "pipe:1",
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32)


def analyze_track(path: Path) -> dict:
    dur = get_duration(path)
    y = decode_mono_pcm(path, SR)
    if y.size < N_FFT * 4:
        return {
            "durationSec": round(dur, 1),
            "bpm": 110.0,
            "beatOffsetSec": 0.0,
            "energy": 0.5,
            "danceStyle": "groove",
        }

    # Frame signal into overlapping windows
    n_frames = 1 + (y.size - N_FFT) // HOP
    stride = y.strides[0]
    frames = np.lib.stride_tricks.as_strided(
        y, shape=(n_frames, N_FFT), strides=(HOP * stride, stride)
    )
    window = np.hanning(N_FFT).astype(np.float32)
    spec = np.abs(np.fft.rfft(frames * window, axis=1))
    # Log-compressed magnitude for perceptual onset flux
    log_spec = np.log1p(10.0 * spec)
    diff = np.maximum(0.0, np.diff(log_spec, axis=0, prepend=log_spec[:1]))

    # Frequency bin ranges
    freqs = np.fft.rfftfreq(N_FFT, d=1.0 / SR)
    bass_mask = (freqs >= 35.0) & (freqs <= 240.0)
    mid_mask = (freqs > 240.0) & (freqs <= 4000.0)

    flux_full = diff.mean(axis=1)
    flux_bass = diff[:, bass_mask].mean(axis=1)
    onset = 0.55 * flux_full + 0.45 * flux_bass

    # Adaptive local-mean subtraction so sustained notes don't smear beats
    win = max(5, int(round(0.35 * FPS)))
    kernel = np.ones(win, dtype=np.float32) / win
    local_mean = np.convolve(onset, kernel, mode="same")
    onset = np.maximum(0.0, onset - local_mean)
    if onset.max() > 0:
        onset = onset / (np.percentile(onset, 99) + 1e-6)

    # Autocorrelation for tempo estimation (72 - 172 BPM)
    n_ac = 1 << int(math.ceil(math.log2(onset.size * 2)))
    F = np.fft.rfft(onset - onset.mean(), n=n_ac)
    ac = np.fft.irfft(F * np.conj(F), n=n_ac)[: onset.size]
    if ac[0] > 0:
        ac = ac / ac[0]

    min_bpm, max_bpm = 74.0, 170.0
    min_lag = int(math.floor(FPS * 60.0 / max_bpm))
    max_lag = int(math.ceil(FPS * 60.0 / min_bpm))
    lags = np.arange(min_lag, min(max_lag + 1, ac.size))
    bpms = (FPS * 60.0) / lags

    # Comb-filter harmonic score (fundamental + 2x + 3x lag) with natural dance-tempo prior (~120 BPM)
    scores = np.zeros_like(lags, dtype=np.float64)
    for idx, lag in enumerate(lags):
        s = ac[lag]
        if lag * 2 < ac.size:
            s += 0.55 * ac[lag * 2]
        if lag * 3 < ac.size:
            s += 0.25 * ac[lag * 3]
        if lag * 4 < ac.size:
            s += 0.15 * ac[lag * 4]
        # Perceptual log-normal prior centered at 120 BPM (sigma=0.38 octaves)
        prior = math.exp(-0.5 * (math.log2(bpms[idx] / 120.0) / 0.38) ** 2)
        scores[idx] = max(0.0, s) * prior

    best_idx = int(np.argmax(scores))
    best_lag = float(lags[best_idx])
    # Parabolic interpolation around peak lag for sub-frame BPM precision
    if 0 < best_idx < len(scores) - 1:
        y0, y1, y2 = scores[best_idx - 1], scores[best_idx], scores[best_idx + 1]
        denom = (y0 - 2.0 * y1 + y2)
        if abs(denom) > 1e-9:
            delta = 0.5 * (y0 - y2) / denom
            best_lag += float(np.clip(delta, -0.5, 0.5))

    bpm = float(np.clip((FPS * 60.0) / best_lag, min_bpm, max_bpm))
    beat_period = 60.0 / bpm

    # Find exact beatOffsetSec in [0, beat_period) maximizing beat-grid onset + bass alignment
    # Weight the steady body of the song (skip very start/end fade)
    t_frames = np.arange(onset.size) / FPS
    body_mask = (t_frames >= min(4.0, dur * 0.08)) & (t_frames <= max(dur - 4.0, dur * 0.9))
    w_onset = onset * (0.6 + 0.4 * (flux_bass / (np.percentile(flux_bass, 99) + 1e-6)))
    w_onset = np.where(body_mask, w_onset, w_onset * 0.25)

    n_phases = 120
    best_phase = 0.0
    best_phase_score = -1.0
    for p_i in range(n_phases):
        phi = (p_i / n_phases) * beat_period
        beat_times = np.arange(phi, dur, beat_period)
        b_idx = np.round(beat_times * FPS).astype(np.int64)
        b_idx = b_idx[(b_idx >= 1) & (b_idx < w_onset.size - 1)]
        if b_idx.size == 0:
            continue
        # Small 3-frame Gaussian kernel around each beat tick
        sc = float(np.mean(0.25 * w_onset[b_idx - 1] + 0.5 * w_onset[b_idx] + 0.25 * w_onset[b_idx + 1]))
        if sc > best_phase_score:
            best_phase_score = sc
            best_phase = phi

    # Energy, bass punch, and percussiveness for danceStyle classification
    rms = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    rms_med = float(np.median(rms))
    # Percussiveness: ratio of 95th percentile onset to median onset
    onset_p95 = float(np.percentile(flux_bass, 95))
    onset_med = float(np.median(flux_bass) + 1e-6)
    punch = min(1.0, (onset_p95 / onset_med - 1.5) / 5.0)
    punch = max(0.0, punch)

    # Bass-to-mid ratio (electronic/action vs acoustic/orchestral)
    bass_e = float(np.mean(spec[:, bass_mask]))
    mid_e = float(np.mean(spec[:, mid_mask]) + 1e-6)
    bass_ratio = bass_e / mid_e

    energy = float(np.clip(0.45 * min(1.0, rms_med / 0.16) + 0.35 * punch + 0.20 * min(1.0, (bpm - 80.0) / 80.0), 0.15, 1.0))

    # Classify danceStyle into 5 distinct choreography styles
    if bpm >= 134.0 and (punch >= 0.42 or energy >= 0.68):
        style = "hype"
    elif bpm >= 118.0 and (punch >= 0.45 or bass_ratio >= 2.8):
        style = "bounce"
    elif bpm >= 104.0 and (punch >= 0.28 or bass_ratio >= 2.2):
        style = "groove"
    elif energy <= 0.55 and bpm < 105.0:
        style = "chill"
    else:
        style = "sway"

    return {
        "durationSec": round(dur, 1),
        "bpm": round(bpm, 1),
        "beatOffsetSec": round(best_phase, 3),
        "energy": round(energy, 2),
        "danceStyle": style,
    }


def write_stations_js(catalog: dict, out_path: Path) -> None:
    tracks_json = json.dumps(catalog["tracks"], indent=2, ensure_ascii=False)
    tags_json = json.dumps(catalog["tags"], indent=2, ensure_ascii=False)
    stream_json = json.dumps(catalog.get("stream", {"name": "BLANK RADIO"}), ensure_ascii=False)
    js = (
        "// Blank Radio: unified video game OST catalog (auto-generated by scripts/analyze_radio_tracks.py).\n"
        "// Real video game tracks ONLY. Every track carries measured durationSec, bpm, beatOffsetSec, energy, and danceStyle.\n"
        "(function () {\n"
        "  \"use strict\";\n"
        f"  var STREAM = {stream_json};\n"
        f"  var TRACKS = {tracks_json};\n"
        f"  var TAGS = {tags_json};\n"
        "  window.BLANK_RADIO = { stream: STREAM, tracks: TRACKS, tags: TAGS };\n"
        "})();\n"
    )
    out_path.write_text(js, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Analyze Blank Radio tracks for BPM, beat offset, duration, and dance style.")
    parser.add_argument("--catalog", default="radio/data/tracks.json", help="Path to tracks.json catalog")
    parser.add_argument("--radio-dir", default="radio", help="Root directory for relative track file paths")
    parser.add_argument("--stations-js", default="radio/data/stations.js", help="Output path for browser JS bundle")
    args = parser.parse_args()

    catalog_path = Path(args.catalog)
    radio_dir = Path(args.radio_dir)
    stations_js_path = Path(args.stations_js)

    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    tracks = catalog.get("tracks", [])

    print(f"Analyzing {len(tracks)} Blank Radio tracks...")
    print(f"{'ID':<24} {'DUR':>7} {'BPM':>6} {'OFFSET':>7} {'NRG':>5} {'STYLE':<8} TITLE")
    print("-" * 82)

    style_counts = {}
    for t in tracks:
        audio_path = radio_dir / t["file"]
        if not audio_path.exists():
            print(f"ERROR: missing audio file {audio_path}", file=sys.stderr)
            return 1
        metrics = analyze_track(audio_path)
        t["duration"] = metrics["durationSec"]
        t["durationSec"] = metrics["durationSec"]
        t["bpm"] = metrics["bpm"]
        t["beatOffsetSec"] = metrics["beatOffsetSec"]
        t["energy"] = metrics["energy"]
        t["danceStyle"] = metrics["danceStyle"]
        style_counts[metrics["danceStyle"]] = style_counts.get(metrics["danceStyle"], 0) + 1
        print(
            f"{t['id']:<24} {metrics['durationSec']:>6.1f}s {metrics['bpm']:>6.1f} "
            f"{metrics['beatOffsetSec']:>6.3f}s {metrics['energy']:>5.2f} {metrics['danceStyle']:<8} {t['title']}"
        )

    catalog_path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_stations_js(catalog, stations_js_path)
    print("-" * 82)
    print("Style distribution:", style_counts)
    print(f"Updated {catalog_path} and {stations_js_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
