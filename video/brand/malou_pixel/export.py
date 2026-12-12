"""导出独立品牌包。临时目录中完成编码后逐文件替换，仅更新本次生成的文件。"""

import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave
from zipfile import ZIP_DEFLATED, ZipFile

from artwork import ASSETS, CUES, DURATIONS
from sound import asset, pcm

FRAMES = {**DURATIONS, "watermark": 48}
HERE = Path(__file__).resolve().parent


def timecode(f):
    seconds, ms = divmod(round(f * 1000 / 24), 1000)
    return f"00:00:{seconds:02d},{ms:03d}"


def include_source(root):
    for kind in ("intro", "outro"):
        (root / f"{kind}.srt").write_text(
            "\n".join(
                f"{i}\n{timecode(a)} --> {timecode(b)}\n{line}\n"
                for i, (a, b, line) in enumerate(CUES[kind], 1)
            ),
            encoding="utf-8",
        )
    src = root / "source"
    folder = src / "assets"
    (folder / "avatar-loops").mkdir(parents=True)
    for kind in ("intro", "outro"):
        shutil.copyfile(asset(kind), folder / f"{kind}.wav")
    for name in (
        "avatar-loops/blink.png",
        "avatar-loops/wave.png",
        "avatar-loops/tea.png",
    ):
        shutil.copyfile(ASSETS / name, folder / name)
    for name in (
        "artwork.py",
        "typing-avatar.gif",
        "sound.py",
        "export.py",
        "verify_pack.py",
        "test_sound.py",
        "test_artwork.py",
        "test_bundle.py",
        "requirements.txt",
        "FusionPixel-OFL.txt",
        "README.md",
    ):
        shutil.copyfile(HERE / name, src / name)
    shutil.copyfile(HERE / "README.md", root / "README.md")


def archive(output, files):
    # 只打包本轮生成的文件，排除同目录的其它剪辑或私人素材。
    target = output.parent / (output.name + ".zip")
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        path = Path(tmp) / target.name
        with ZipFile(path, "w", compression=ZIP_DEFLATED) as package:
            for file in sorted(files):
                package.write(output / file, Path(output.name) / file)
        path.replace(target)
    return target


def audio_files(folder):
    folder.mkdir()
    for kind in ("intro", "outro", "sting"):
        for layer in ("fx",) if kind == "sting" else ("mix", "voice", "fx"):
            data = pcm(kind, layer)
            if len(data) != FRAMES[kind] * 8000:
                raise ValueError(f"{kind}-{layer} 音频样本数有误")
            with wave.open(str(folder / f"{kind}-{layer}.wav"), "wb") as audio:
                audio.setparams((2, 2, 48000, 0, "NONE", ""))
                audio.writeframes(data)


def encode(job):
    from artwork import logo, scene, watermark

    root, kind, ratio = job
    transparent = ratio is None
    target = root / (f"{kind}.mov" if transparent else f"{kind}-{ratio}.mp4")
    if transparent:
        draw = watermark if kind == "watermark" else logo
    else:

        def draw(f):
            return scene(kind, f, vertical=ratio == "9x16")

    first = draw(0)
    width, height = first.size
    mode = "RGBA" if transparent else "RGB"
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-nostdin",
        "-xerror",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba" if transparent else "rgb24",
        "-s",
        f"{width}x{height}",
        "-r",
        "24",
        "-i",
        "-",
    ]
    if kind != "watermark":
        track = "fx" if kind == "sting" else "mix"
        cmd += ["-i", root / "audio" / f"{kind}-{track}.wav"]
    if transparent:
        cmd += [
            "-c:v",
            "prores_ks",
            "-profile:v",
            "4",
            "-pix_fmt",
            "yuva444p10le",
            "-alpha_bits",
            "16",
            "-c:a",
            "pcm_s16le",
        ]
    else:
        cmd += [
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "15",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
        ]
    with subprocess.Popen(
        cmd + ["-threads:v", "3", target], stdin=subprocess.PIPE
    ) as proc:
        for f in range(FRAMES[kind]):
            im = draw(f) if f else first
            if im.mode != mode or im.size != first.size:
                raise ValueError(f"{target.name} 第 {f} 帧尺寸或色彩模式不一致")
            proc.stdin.write(im.tobytes())
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError(f"{target.name} 编码失败")
    if transparent:
        im.save(root / ("logo.png" if kind == "sting" else "watermark.png"))
    print(f"已编码 {target.name}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument(
        "--bundle", action="store_true", help="附带字幕、独立源码、原始素材与 ZIP"
    )
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        root = Path(tmp)
        audio_files(root / "audio")
        jobs = [
            (root, k, r) for k in ("outro", "intro", "sting") for r in ("16x9", "9x16")
        ]
        jobs += [(root, k, None) for k in ("sting", "watermark")]
        with ProcessPoolExecutor(max_workers=4) as pool:
            list(pool.map(encode, jobs))
        if args.bundle:
            from verify_pack import verify

            verify(root)
            include_source(root)
        files = [file.relative_to(root) for file in root.rglob("*") if file.is_file()]
        for file in files:
            (output / file).parent.mkdir(parents=True, exist_ok=True)
            (root / file).replace(output / file)
        if args.bundle:
            print("已打包", archive(output, files))
    print(f"已导出 17 份品牌素材至 {output}")


if __name__ == "__main__":
    main()
