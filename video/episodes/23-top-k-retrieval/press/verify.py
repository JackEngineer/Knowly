"""逐帧检查总时长、品牌切点、机械动作、字幕和实际封装音轨。"""

import json
import subprocess as sp
import cv2
import numpy as np
from PIL import Image
from assemble import (
    target,
    starts,
    end,
    cut,
    intro,
    outro,
    final_frame,
    out,
    captions,
    cues,
    root,
    fps,
)
from audio import lines, liufei
from signature import tag, number, caption, caption_y, caption_height
from proof import absent, order, sizes, hits, offline

assert hits(1) == 1 and hits(2) == 2 and sum(sizes[2:]) == 342
assert offline == [56, 54, 53, 52, 55, 51] and absent == order[:1] + order[2:]
count = end + intro + outro
probe = json.loads(
    sp.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", target])
)
video, audio = probe["streams"]
assert (video["width"], video["height"], video["r_frame_rate"]) == (1920, 1080, "24/1")
assert int(video["nb_frames"]) == count
assert audio["channels"] == 2 and int(audio["sample_rate"]) == 48000
assert abs(float(audio["duration"]) - count / fps) < 1 / fps
captions()
assert (out / "署名版.srt").read_bytes() == (
    root / "lessons/23-top-k-retrieval/中文字幕-完整审片.srt"
).read_bytes()
assert len(lines) == len(starts) == 46
sp.run(
    ["ffmpeg", "-v", "error", "-xerror", "-i", target, "-f", "null", "-"], check=True
)
pcm = np.fromfile(out / "master.pcm", "<i2")
decoded = np.frombuffer(
    sp.check_output(["ffmpeg", "-v", "error", "-i", target, "-vn", "-f", "s16le", "-"]),
    "<i2",
)
assert len(pcm) == count * 4000
if liufei:
    from assemble import brand_pcm
    from dub import fit_track, load_recording, STEP

    # 比对实际解码的每句和原始干声，避免仅验证了缓存中的混音。
    reference = fit_track(*load_recording(lines))
    mono = decoded[::2]
    body = np.concatenate(
        [mono[: cut * STEP], mono[(cut + intro) * STEP : (end + intro) * STEP]]
    )
    assert len(body) == len(reference)
    correlations = []
    for a, b in zip(starts, starts[1:] + [end]):
        window = slice(a * STEP, b * STEP)
        correlations.append(np.corrcoef(body[window], reference[window])[0, 1])
        assert correlations[-1] > 0.95, (a, b, correlations[-1])
    print("逐句干声最低相关系数", round(min(correlations), 6))
    # 单测与导出均核对第 7 课归档的刘飞问候，防止只替换了正文。
    import soundfile as sf

    approved, sr = sf.read(
        root
        / "video/episodes/07-rag-basics/assets/full-voice/source/intro-approved.wav",
        dtype="int16",
    )
    assert sr == 48000
    greeting = (cut + 30) * STEP
    correlation = np.corrcoef(mono[greeting : greeting + len(approved)], approved)[0, 1]
    print("成片个人介绍与刘飞问候相关系数", round(correlation, 6))
    assert correlation > 0.99
    # 片头第 119 帧起另叠纸带声，片尾保留完整原声。
    assert (
        pcm[cut * 4000 : (cut + 119) * 4000].tobytes()
        == brand_pcm("intro")[: 119 * 8000]
    )
    assert pcm[-outro * 4000 :].tobytes() == brand_pcm("outro")
for left, right in [
    (0, cut),
    (cut, cut + intro),
    (cut + intro, end + intro),
    (end + intro, count),
]:
    region = slice(left * 4000, right * 4000, 4)
    corr = np.corrcoef(pcm[region], decoded[region])[0, 1]
    print(left, right, "声轨相关系数", round(corr, 6))
    assert corr > 0.98

check = {cut - 1, end + intro - 1}
for a, b in zip(starts, starts[1:] + [end]):
    n = a + round((b - a) * 0.71)
    check.add(n + (intro if n >= cut else 0))
for offset, marks in [
    (cut, [0, 10, 30, 40, 45, 52, 66, 80, 86, 104, 124, 134, 141, 143]),
    (cut + intro, [0, 8, 13, 22, 30, 38, 39, 45, 55, 64, 80]),
    (end + intro, [0, 24, 30, 112, 136, 149, 158, 178, 210, 239]),
]:
    check.update(offset + mark for mark in marks)
sheet = Image.new("RGB", (1600, 180 * ((len(check) + 4) // 5)))
stream = cv2.VideoCapture(str(target))
idx = 0


# 比较每帧固定区域内的字形和动图，避开透明边角、编码边缘。
def bgr(layer):
    return cv2.cvtColor(np.asarray(layer), cv2.COLOR_RGBA2BGR)


badges = [bgr(tag(i))[15:69, 16:297] for i in range(48)]
lesson = bgr(number())[12:60, 18:183]
subtitles = {}
for a, b, line in cues:
    stripe = bgr(caption(line))
    x = round(960 - stripe.shape[1] / 2) + 20
    band = stripe[12:-12, 20:-20]
    for frame in range(a, b):
        subtitles[frame] = (x, band)
worst = [0.0, 0.0, 0.0]
for f in range(count):
    ok, actual = stream.read()
    assert ok
    crops = [
        (actual[43:97, 70:351], badges[f % 48]),
        (actual[46:94, 1684:1849], lesson),
    ]
    if f in subtitles:
        x, band = subtitles[f]
        crops.append(
            (
                actual[
                    caption_y + 12 : caption_y + caption_height - 12,
                    x : x + band.shape[1],
                ],
                band,
            )
        )
    elif cut <= f < cut + intro or f >= end + intro:
        # 像素场景中有桌面和夜色，空字幕区直接对照同帧背景。
        area = np.s_[caption_y + 12 : caption_y + caption_height - 12, 865:1055]
        crops.append(
            (actual[area], cv2.cvtColor(final_frame(f)[area], cv2.COLOR_RGB2BGR))
        )
    else:
        assert (
            actual[caption_y + 12 : caption_y + caption_height - 12, 865:1055].mean()
            < 42
        ), f
    for j, (region, reference) in enumerate(crops):
        delta = cv2.absdiff(region, reference).mean()
        worst[j] = max(worst[j], delta)
        assert delta < 12, (f, j, delta)
    if f not in check:
        continue
    ref = cv2.cvtColor(final_frame(f), cv2.COLOR_RGB2BGR)
    diff = float(cv2.absdiff(actual, ref).mean())
    assert diff < 7, (f, diff)
    sheet.paste(
        Image.fromarray(cv2.cvtColor(actual, cv2.COLOR_BGR2RGB)).resize((320, 180)),
        (idx % 5 * 320, idx // 5 * 180),
    )
    idx += 1
stream.release()
print("角标与字幕的最大全帧平均像素差", np.round(worst, 2))
sheet.save(target.with_suffix(".jpg"), quality=92)
print(count, "帧，", count / fps, "秒，", idx, "帧与原始画面比对通过")
