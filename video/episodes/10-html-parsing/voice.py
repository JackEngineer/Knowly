"""用刘飞 2.0 合成样片镜头旁白；已有且与确认口播一致的音段直接保留。"""

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / "lessons/10-html-parsing"
MODEL, SPEAKER = "doubao-seed-tts-2.0", "zh_male_liufei_uranus_bigtts"
PROFILE = "agent-plan_cn-beijing_personal"
SCENES = range(1, 14)


def synthesize(scene, narration, workdir):
    command = ["ve", "arkcli", "+gen", "--modality", "audio", narration, "--model", MODEL,
               "--speaker", SPEAKER, "--output-format", "mp3", "--sample-rate", "24000",
               "--enable-subtitle", "--subtitle-format", "json", "--save-to", str(workdir),
               "--no-open", "--profile", PROFILE]
    caller = {"VE_CALLER_TYPE": "ai_agent", "VE_CALLER_NAME": "cursor", "VE_SKILL_NAME": "volcengine-cli"}
    result = subprocess.run(command, capture_output=True, text=True, env={**os.environ, **caller})
    if result.returncode != 0:
        sys.exit(f"第 {scene:02d} 镜合成失败，退出码 {result.returncode}，未重试：\n{result.stderr}")
    return json.loads(result.stdout)


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    voice = HERE / "voice"
    voice.mkdir(exist_ok=True)
    for scene in SCENES:
        narration = script[scene - 1]
        meta_path, audio_path = voice / f"{scene:02d}.json", voice / f"{scene:02d}.mp3"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text())
            if meta["narration"] == narration and meta["sha256"] == hashlib.sha256(audio_path.read_bytes()).hexdigest():
                print(f"第 {scene:02d} 镜保留已有音段")
                continue
        with tempfile.TemporaryDirectory() as workdir:
            output = synthesize(scene, narration, Path(workdir))
            assert output["model"] == MODEL and output["speaker"] == SPEAKER
            shutil.copyfile(output["local_path"], audio_path)
        meta = {
            "scene": scene, "narration": narration, "model": MODEL, "speaker": SPEAKER,
            "sha256": hashlib.sha256(audio_path.read_bytes()).hexdigest(), "log_id": output["log_id"],
            "words": [word for line in output["subtitles"] for word in line["words"]],
            "usage": output["usage"],
        }
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
        print(f"第 {scene:02d} 镜已合成，log_id {output['log_id']}")


if __name__ == "__main__":
    main()
