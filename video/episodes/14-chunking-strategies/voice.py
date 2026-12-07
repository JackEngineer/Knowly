"""用方舟逐镜生成第 14 课刘飞 2.0 原声，保留服务端词级时标。"""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import MODEL, SPEAKER, load_story

PROFILE = "agent-plan_cn-beijing_personal"
VOICE = HERE / "voice"
STAGING = ROOT / ".knowly" / "lesson14-voice"


def invoke(narration, directory, dry_run=False):
    command = [
        "ve", "arkcli", "+gen", "--modality", "audio", narration,
        "--model", MODEL, "--speaker", SPEAKER, "--output-format", "mp3",
        "--sample-rate", "24000", "--enable-subtitle", "--subtitle-format", "json",
        "--save-to", str(directory), "--no-open", "--profile", PROFILE,
    ]
    if dry_run:
        command.append("--dry-run")
    delegated = {
        "ARKCLI_CALLER_TYPE", "ARKCLI_CALLER_NAME", "ARKCLI_SKILL_NAME", "ARKCLI_NO_UPDATE_NOTIFIER",
    }
    environment = {key: value for key, value in os.environ.items() if key not in delegated}
    environment.update(VE_CALLER_TYPE="ai_agent", VE_CALLER_NAME="codex", VE_SKILL_NAME="volcengine-cli")
    result = subprocess.run(
        command, stdin=subprocess.DEVNULL, capture_output=True, text=True, env=environment,
    )
    if result.stderr:
        print(result.stderr.rstrip(), file=sys.stderr)
    if result.returncode:
        raise ValueError(f"方舟命令退出码 {result.returncode}。{result.stdout.strip()}")
    return json.loads(result.stdout)


def valid_pair(audio, metadata, scene, narration):
    return (
        isinstance(metadata, dict) and audio.is_file() and audio.stat().st_size > 0
        and type(metadata.get("scene")) is int and metadata["scene"] == scene
        and metadata.get("narration") == narration
        and (metadata.get("model"), metadata.get("speaker")) == (MODEL, SPEAKER)
        and metadata.get("sha256") == sha256(audio.read_bytes()).hexdigest()
        and isinstance(metadata.get("log_id"), str) and metadata["log_id"].strip()
        and isinstance(metadata.get("words"), list) and metadata["words"]
        and isinstance(metadata.get("usage"), dict)
    )


def archive(scene, narration):
    audio = VOICE / f"{scene:02d}.mp3"
    metadata_path = audio.with_suffix(".json")
    if audio.exists() or metadata_path.exists():
        if metadata_path.is_file():
            metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            if valid_pair(audio, metadata, scene, narration):
                print(f"第 {scene:02d} 镜保留原声，log_id {metadata['log_id']}", flush=True)
                return
        raise ValueError("已有原声或元数据不完整或不匹配，请先核对存档")

    staging = STAGING / f"{scene:02d}"
    if staging.exists():
        raise ValueError(f"已有待核对的合成记录：{staging}")
    staging.mkdir(parents=True)
    result = invoke(narration, staging)
    # 先保存服务端结果，落盘或时标异常时可检查原请求，避免再次消耗额度。
    (staging / "ark-result.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )
    source = Path(result["local_path"]).resolve()
    if not source.is_relative_to(staging.resolve()) or source.suffix.lower() != ".mp3":
        raise ValueError("方舟返回的 MP3 路径不在本镜暂存目录中")
    metadata = {
        "scene": scene, "narration": narration, "model": result["model"], "speaker": result["speaker"],
        "sha256": sha256(source.read_bytes()).hexdigest(), "log_id": result["log_id"],
        "words": [word for line in result["subtitles"] for word in line["words"]],
        "usage": result["usage"],
    }
    if not valid_pair(source, metadata, scene, narration):
        raise ValueError("方舟返回的音频、模型、音色、词级时标或用量不完整")

    staged_metadata = staging / metadata_path.name
    staged_metadata.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    VOICE.mkdir(exist_ok=True)
    # 保留已归档语音，文件若在等待服务端时被写入，link 会停止且保留暂存结果。
    os.link(source, audio)
    os.link(staged_metadata, metadata_path)
    shutil.rmtree(staging)
    print(f"第 {scene:02d} 镜已合成，log_id {metadata['log_id']}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenes", type=int, nargs="*", metavar="SCENE", help="镜号 1–23，省略时处理全部")
    parser.add_argument("--dry-run", action="store_true", help="仅预览一镜的请求，不生成音频")
    args = parser.parse_args()
    _, shots = load_story(HERE / "notes-story.json")
    narrations = {shot["id"]: narration for shot, narration in shots}
    scenes = list(dict.fromkeys(args.scenes)) or list(narrations)
    if any(scene not in narrations for scene in scenes):
        parser.error("镜号须为 01 至 23")
    if args.dry_run and len(scenes) != 1:
        parser.error("--dry-run 需要指定一镜")
    for scene in scenes:
        try:
            if args.dry_run:
                result = invoke(narrations[scene], VOICE, dry_run=True)
                print(json.dumps(result, ensure_ascii=False, indent=2))
            else:
                archive(scene, narrations[scene])
        except (OSError, ValueError, KeyError, TypeError) as error:
            parser.exit(1, f"第 {scene:02d} 镜停止：{error}\n")


if __name__ == "__main__":
    main()
