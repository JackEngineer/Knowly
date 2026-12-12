import json
import sys
from pathlib import Path
import soundfile as sf
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[3]
liufei = "--liufei" in sys.argv
out = root / ".knowly" / ("press-liufei" if liufei else "press")
fps = 24
rate = 48000 if liufei else 22050
lines = (root / "lessons" / here.parent.name / "口播稿.txt").read_text().splitlines()


def stamp(f):
    n = round(1000 * f / fps)
    return f"00:{n//60000:02}:{n//1000%60:02},{n%1000:03}"


def recordings():
    if liufei:
        from dub import load_recording, fit_track, STEP

        source, cuts, frames = load_recording(lines)
        dry = fit_track(source, cuts, frames)
        sf.write(out / "narration.wav", dry, rate, subtype="PCM_24")
        for (frame, *_), end in zip(cuts, [r[0] for r in cuts[1:]] + [frames]):
            yield end - frame, dry[frame * STEP : end * STEP].copy()
        return

    frame = 0
    for i, s in enumerate(lines, 1):
        a, sr = sf.read(out / f"{i-1}.aiff")
        assert sr == rate
        idx = np.flatnonzero(abs(a) > 0.003)
        a = a[max(0, idx[0] - 500) : idx[-1] + 900]
        n = int(np.ceil(len(a) * fps / rate)) + (18 if i in (3, 15, 24, 45, 46) else 6)
        if i == 16:
            # 留出找不到期限后的停顿，后续运镜与原录音时间轴一致。
            n = max(n, 86)
        b = np.zeros(round((frame + n) * rate / fps) - round(frame * rate / fps))
        b[: len(a)] = a * 0.76 / max(abs(a))
        yield n, b
        frame += n


if __name__ == "__main__":
    out.mkdir(parents=True, exist_ok=True)
    chunks = []
    events = {}
    subs = ""
    frame = 0
    for i, (s, (n, b)) in enumerate(zip(lines, recordings(), strict=True), 1):
        events[f"beat{i}"] = frame
        t = np.arange(len(b)) / rate
        if i in [
            1,
            3,
            5,
            8,
            11,
            12,
            17,
            18,
            22,
            24,
            28,
            29,
            31,
            33,
            37,
            38,
            42,
            43,
            45,
            46,
        ]:
            b += (
                0.17
                * np.sin(6.28 * (62 * t + 3 * (1 - np.exp(-55 * t))))
                * np.exp(-10 * t)
            )
            b += (
                np.random.default_rng(i).normal(size=len(t))
                * (0.12 if i == 12 else 0.04)
                * np.exp(-38 * t)
            )
        if np.max(np.abs(b)) >= 1:
            raise ValueError(f"第 {i} 句混音超过满幅")
        chunks.append(b)
        subs += f"{i}\n{stamp(frame)} --> {stamp(frame+n-2)}\n{s}\n\n"
        frame += n
    sf.write(out / "mix.wav", np.concatenate(chunks), rate)
    (out / "23.srt").write_text(subs)
    (out / "animation-events.json").write_text(json.dumps({"1": events}))
    (out / "timing.json").write_text(
        json.dumps(dict(fps=fps, shots=[dict(id=1, length=frame)]))
    )
    print(frame, frame / fps)
