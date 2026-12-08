#!/usr/bin/env python3
"""Knowly 视频音画同步与动态节奏门禁检查。

检查三类可机检的动画硬伤：
1. 静止窗口超限：非思考倒计时期间，相邻动画事件间隔超过 max_gap_sec（默认 6.0s）；
2. 未消费锚点：animation-events.json 声明的事件键未在动画组件源码中被引用；
3. 首事件硬抢跑：某镜首个业务锚点晚于 early_reveal_sec（默认 0.6s），
   但对应组件中仍存在未声明豁免的 springProgress(frame, 0, ...) 硬编码零帧触发。
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys

ZERO_SPRING_RE = re.compile(r"springProgress\s*\(\s*frame\s*,\s*0\b")


def check_episode(
    timing: dict,
    anim_events: dict[str, dict[str, int]],
    jsx_text: str | None = None,
    *,
    max_gap_sec: float = 6.0,
    early_reveal_sec: float = 0.6,
) -> list[str]:
    """对单课时间线、动画事件表与可选组件源码执行同步门禁检查，返回错误列表。"""
    errors: list[str] = []
    fps = float(timing["fps"])

    for shot in timing["shots"]:
        sid = int(shot["id"])
        speech_end = int(shot.get("speechEnd", shot["length"]))
        ev = dict(anim_events.get(str(sid), {}))

        # 排除倒计时事件本身用于静止窗口边界（倒计时区间由 pauseFrames 单独覆盖）
        action_frames = sorted(
            f for k, f in ev.items()
            if k != "countdownStart" and 0 <= int(f) <= speech_end
        )
        points = [0, *action_frames, speech_end]
        for idx in range(len(points) - 1):
            a, b = points[idx], points[idx + 1]
            gap_sec = (b - a) / fps
            if gap_sec > max_gap_sec + 1e-6:
                errors.append(
                    f"第 {sid:02d} 镜静止窗口超限：{a / fps:.2f}s–{b / fps:.2f}s"
                    f"（持续 {gap_sec:.2f}s > 阈值 {max_gap_sec:.1f}s）"
                )

        if jsx_text is not None:
            for key in ev:
                if key == "countdownStart":
                    continue
                used = (
                    re.search(rf"\bevents\.{re.escape(key)}\b", jsx_text)
                    or re.search(rf"\bevents\[\s*['\"]{re.escape(key)}['\"]\s*\]", jsx_text)
                )
                if not used:
                    errors.append(f"第 {sid:02d} 镜存在未消费的动画锚点：events.{key}")

    if jsx_text is not None:
        # 检查是否有组件硬写 springProgress(frame, 0, ...) 而忽略首锚点
        shot_funcs = re.finditer(
            r"function\s+Shot0?(\d+)\w*\s*\([^)]*\)\s*\{(.*?)(?=\nfunction\s+|\nconst\s+SHOT_COMPONENTS|\Z)",
            jsx_text,
            flags=re.DOTALL,
        )
        for match in shot_funcs:
            sid = int(match.group(1))
            body = match.group(2)
            ev = anim_events.get(str(sid), {})
            non_cd = [int(v) for k, v in ev.items() if k != "countdownStart"]
            first_ev_sec = (min(non_cd) / fps) if non_cd else 0.0
            if first_ev_sec > early_reveal_sec:
                for line in body.splitlines():
                    if ZERO_SPRING_RE.search(line) and "intro-frame-ok" not in line:
                        errors.append(
                            f"第 {sid:02d} 镜首锚点在 {first_ev_sec:.2f}s，"
                            f"但组件中存在未豁免的 frame=0 抢跑触发：{line.strip()}"
                        )
                        break

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("episode_dir", type=Path, help="如 video/episodes/18-exact-vs-approximate-search")
    parser.add_argument("--build-dir", default="full-build", help="构建子目录，默认 full-build")
    parser.add_argument("--component", default="FullAnimation.jsx", help="动画组件文件名")
    parser.add_argument("--max-gap-sec", type=float, default=6.0, help="非倒计时最大允许静止时长（秒）")
    parser.add_argument("--early-reveal-sec", type=float, default=0.6, help="判定 frame=0 抢跑的首锚点阈值（秒）")
    parser.add_argument("--json", action="store_true", help="以 JSON 格式输出检查结果")
    args = parser.parse_args()

    ep_dir = args.episode_dir.resolve()
    build_dir = ep_dir / args.build_dir
    timing = json.loads((build_dir / "timing.json").read_text(encoding="utf-8"))
    anim_events = json.loads((build_dir / "animation-events.json").read_text(encoding="utf-8"))
    comp_path = ep_dir / args.component
    jsx_text = comp_path.read_text(encoding="utf-8") if comp_path.is_file() else None

    errors = check_episode(
        timing,
        anim_events,
        jsx_text,
        max_gap_sec=args.max_gap_sec,
        early_reveal_sec=args.early_reveal_sec,
    )
    if args.json:
        print(json.dumps({"ok": not errors, "error_count": len(errors), "errors": errors}, ensure_ascii=False, indent=2))
    elif errors:
        print(f"check-motion-sync: 发现 {len(errors)} 处音画同步/节奏问题：", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
    else:
        print(f"check-motion-sync: 通过（最大静止 <= {args.max_gap_sec:.1f}s，零抢跑，锚点 100% 消费）")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
