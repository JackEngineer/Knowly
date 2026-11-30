"""按共享工程时间线导出四镜画面，并直接封装已校对的刘飞旁白。"""
import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

EPISODE = Path(__file__).resolve().parent
VIDEO = EPISODE.parents[1]
ASSETS = EPISODE / "assets"
CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def render(output):
    timing = json.loads((ASSETS / "sample.json").read_text())
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="rag-sample-", dir=output.parent) as directory:
        picture = Path(directory) / "picture.mp4"
        sample = Path(directory) / "sample.mp4"
        command = [VIDEO / "node_modules/.bin/remotion", "render", "src/index.jsx",
                   "RagEvidenceSample", picture, "--muted", "--crf=17", "--concurrency=6",
                   "--log=warn"]
        if CHROME.is_file():
            command.append("--browser-executable=" + str(CHROME))
        subprocess.run(command, cwd=VIDEO, check=True)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", picture, "-i", ASSETS / "sample.m4a",
                        "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart",
                        "-movie_timescale", "48000", sample], check=True)
        streams = json.loads(subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", sample]))["streams"]
        video, audio = streams
        if int(video["nb_frames"]) != timing["durationInFrames"] or audio["codec_name"] != "aac":
            raise ValueError("导出画面帧数或音轨与样片工程不符")
        sample.replace(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="本地输出 MP4 路径")
    render(parser.parse_args().output.resolve())
