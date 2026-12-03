import argparse
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / "lessons/11-ocr-text-recognition"
MODEL = "doubao-seed-tts-2.0"
SPEAKER = "zh_male_liufei_uranus_bigtts"
PROFILE = "agent-plan_cn-beijing_personal"
SAMPLE_SCENES = (4, 5, 6, 7, 11, 12)
SCENES = range(1, 13)


def synthesize(scene, narration, directory):
    command = [
        "ve", "arkcli", "+gen", "--modality", "audio", narration,
        "--model", MODEL, "--speaker", SPEAKER, "--output-format", "mp3",
        "--sample-rate", "24000", "--enable-subtitle", "--subtitle-format", "json",
        "--save-to", str(directory), "--no-open", "--profile", PROFILE,
    ]
    caller = {
        "VE_CALLER_TYPE": "ai_agent", "VE_CALLER_NAME": "codex",
        "VE_SKILL_NAME": "volcengine-cli",
    }
    result = subprocess.run(command, capture_output=True, text=True, env={**os.environ, **caller})
    if result.returncode:
        raise SystemExit(f"第 {scene:02d} 镜合成失败，退出码 {result.returncode}。\n{result.stderr}")
    output = json.loads(result.stdout)
    assert output["model"] == MODEL and output["speaker"] == SPEAKER
    audio = Path(output["local_path"])
    assert audio.is_relative_to(directory) and audio.stat().st_size > 0
    words = [word for line in output["subtitles"] for word in line["words"]]
    assert words, scene
    return audio, {
        "scene": scene, "narration": narration, "model": MODEL, "speaker": SPEAKER,
        "sha256": hashlib.sha256(audio.read_bytes()).hexdigest(), "log_id": output["log_id"],
        "words": words, "usage": output["usage"],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("scenes", type=int, nargs="*", metavar="SCENE")
    args = parser.parse_args()
    scenes = args.scenes or SAMPLE_SCENES
    if not set(scenes) <= set(SCENES):
        parser.error("镜号须为 01 至 12")

    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    voice = HERE / "voice"
    voice.mkdir(exist_ok=True)
    for scene in scenes:
        meta_path = voice / f"{scene:02d}.json"
        audio_path = voice / f"{scene:02d}.mp3"
        narration = script[scene - 1]
        # 修订全片的末镜另存，保持旧练习的源音频和字级字幕。
        if scene == 12:
            if not meta_path.is_file():
                raise SystemExit("历史练习第12镜元数据缺失；请先恢复，勿用新版口播覆盖。")
            narration = json.loads(meta_path.read_text())["narration"]
        if meta_path.is_file() and audio_path.is_file():
            meta = json.loads(meta_path.read_text())
            if (meta["narration"] == narration
                    and meta["model"] == MODEL and meta["speaker"] == SPEAKER
                    and meta["sha256"] == hashlib.sha256(audio_path.read_bytes()).hexdigest()):
                print(f"第 {scene:02d} 镜保留原声", flush=True)
                continue
        with tempfile.TemporaryDirectory() as workdir:
            audio, meta = synthesize(scene, narration, Path(workdir).resolve())
            shutil.copyfile(audio, audio_path)
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
        print(f"第 {scene:02d} 镜已合成，log_id {meta['log_id']}", flush=True)


if __name__ == "__main__":
    main()
