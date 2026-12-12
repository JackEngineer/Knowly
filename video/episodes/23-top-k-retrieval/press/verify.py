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
    draw,
    out,
    brand,
    captions,
    root,
    fps,
)
from audio import lines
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
assert (out / "网格版.srt").read_bytes() == (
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

check = {}
for i, (a, b) in enumerate(zip(starts, starts[1:] + [end])):
    n = a + round((b - a) * 0.71)
    check[n + (intro if n >= cut else 0)] = ("body", n)
for source, offset, marks in [
    ("intro", cut, [0, 80, 143]),
    ("outro", end + intro, [0, 136, 149, 158, 210, 239]),
]:
    for mark in marks:
        check[offset + mark] = (source, mark)
for f in (cut - 1, cut, end - 1):
    check[f + (intro if f >= cut else 0)] = ("body", f)
caps = {
    name: cv2.VideoCapture(str(brand / (name + ".mp4"))) for name in ["intro", "outro"]
}
sheet = Image.new("RGB", (1600, 180 * ((len(check) + 4) // 5)))
stream = cv2.VideoCapture(str(target))
idx = 0
for f in range(count):
    assert stream.grab()
    if f not in check:
        continue
    actual = stream.retrieve()[1]
    source, n = check[f]
    if source == "body":
        ref = cv2.cvtColor(draw(n), cv2.COLOR_RGB2BGR)
    else:
        caps[source].set(cv2.CAP_PROP_POS_FRAMES, n)
        ref = caps[source].read()[1]
    diff = float(cv2.absdiff(actual, ref).mean())
    assert diff < 7, (f, diff)
    sheet.paste(
        Image.fromarray(cv2.cvtColor(actual, cv2.COLOR_BGR2RGB)).resize((320, 180)),
        (idx % 5 * 320, idx // 5 * 180),
    )
    idx += 1
sheet.save(target.with_suffix(".jpg"), quality=92)
print(count, "帧，", count / fps, "秒，", idx, "帧与原始画面比对通过")
