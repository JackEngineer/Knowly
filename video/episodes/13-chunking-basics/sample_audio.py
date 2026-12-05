from array import array
import subprocess


SAMPLE_RATE = 48000
WINDOW = SAMPLE_RATE // 100
SPEECH_RMS = 60


def decode(path, speech_band=False):
    filters = ["-af", "highpass=f=120:p=2,highpass=f=120:p=2"] if speech_band else []
    return array("h", subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), *filters, "-f", "s16le", "-",
    ]))


def sustained_windows(samples, start, stop):
    positions = range(start, min(stop, len(samples)) - WINDOW + 1, WINDOW)
    active = [
        position for position in positions
        if sum(value * value for value in samples[position:position + WINDOW]) >= WINDOW * SPEECH_RMS ** 2
    ]
    return [left for left, right in zip(active, active[1:]) if right - left == WINDOW]
