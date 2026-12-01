#!/usr/bin/env python3
"""Generate only approved lesson08 shots 07–10. Never retry a remote/unknown result."""
from __future__ import annotations
import hashlib
import json
from pathlib import Path
import shlex
import subprocess
import sys
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT.parents[4]
PREFIX = 'VE_CALLER_TYPE=ai_agent VE_CALLER_NAME=codex VE_SKILL_NAME=volcengine-cli '

def now():
    return datetime.now(timezone.utc).isoformat()

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def stop(message):
    raise SystemExit(message)

for number in (7, 8, 9, 10):
    directory = ROOT / f'{number:02d}'
    spec_path = directory / 'request.json'
    spec = json.loads(spec_path.read_text(encoding='utf-8'))
    if spec['scene_id'] != number or spec['speaker'] != 'zh_male_liufei_uranus_bigtts':
        stop('Unexpected scene or speaker; no request submitted.')
    if hashlib.sha256(spec['narration'].encode()).hexdigest() != spec['narration_sha256']:
        stop('Narration hash mismatch; no request submitted.')
    request_sha = sha(spec_path)
    invocation_path = directory / 'invocation.json'
    response_path = directory / 'response.json'
    if invocation_path.exists():
        previous = json.loads(invocation_path.read_text(encoding='utf-8'))
        if previous['request_sha256'] != request_sha:
            stop(f'{number:02d}: request changed; manual review required.')
        if previous['state'] == 'success':
            audio_path = Path(previous['local_path']).resolve()
            if not audio_path.is_relative_to(directory) or not audio_path.is_file() or sha(audio_path) != previous['audio_sha256']:
                stop(f'{number:02d}: saved audio mismatch; do not resynthesize.')
            print(json.dumps({'scene': number, 'cached': True, 'local_path': str(audio_path)}, ensure_ascii=False), flush=True)
            continue
        if previous['state'] not in ('blocked_before_delegation', 'blocked_before_generation'):
            stop(f'{number:02d}: prior remote/unknown outcome; inspect records, do not resubmit.')
    elif response_path.exists() and response_path.stat().st_size:
        stop(f'{number:02d}: existing response without invocation; inspect before any request.')
    args = ['ve', 'arkcli', '+gen', '--modality', 'audio', spec['narration'], '--model', spec['model'], '--speaker', spec['speaker'], '--output-format', spec['output_format'], '--sample-rate', str(spec['sample_rate']), '--enable-subtitle', '--subtitle-format', 'json', '--save-to', str(directory), '--no-open', '--profile', spec['profile']]
    command = PREFIX + shlex.join(args)
    record = {'scene_id': number, 'request_sha256': request_sha, 'narration_sha256': spec['narration_sha256'], 'started_at': now(), 'state': 'started_outcome_unknown', 'command': command}
    save(invocation_path, record)
    try:
        result = subprocess.run(command, shell=True, executable='/bin/bash', cwd=WORKSPACE, capture_output=True, text=True, timeout=170)
    except subprocess.TimeoutExpired as exc:
        record.update(state='timeout_outcome_unknown_do_not_retry', finished_at=now())
        save(invocation_path, record)
        stop(f'{number:02d}: timeout; no automatic resynthesis.')
    response_path.write_text(result.stdout, encoding='utf-8')
    (directory / 'cli-stderr.txt').write_text(result.stderr, encoding='utf-8')
    record.update(finished_at=now(), cli_exit_code=result.returncode)
    if result.returncode:
        local_lock = 'open proxy CLI install lock:' in result.stderr and 'operation not permitted' in result.stderr and not result.stdout.strip()
        record['state'] = 'blocked_before_delegation' if local_lock else 'failed_or_unknown_do_not_retry'
        save(invocation_path, record)
        print(result.stderr, file=sys.stderr, flush=True)
        stop(f'{number:02d}: CLI exit {result.returncode}; state={record["state"]}. Stopped before remaining scenes.')
    try:
        full = json.loads(result.stdout)
        payload = full.get('data', full)
        audio_path = Path(payload['local_path']).resolve()
        assert audio_path.is_relative_to(directory) and audio_path.is_file(), 'Unexpected local_path'
        assert payload['audio_bytes'] > 0 and audio_path.stat().st_size > 0, 'Empty audio'
        subtitles = payload['subtitles']
        words = [word for sentence in subtitles for word in sentence.get('words', [])]
        assert words and all(0 <= float(w['startTime']) <= float(w['endTime']) for w in words), 'Missing/invalid server word timestamps'
        record.update(state='success', local_path=str(audio_path), audio_sha256=sha(audio_path), audio_bytes=audio_path.stat().st_size, log_id=payload.get('log_id'), usage=payload.get('usage'), server_word_count=len(words), response_sha256=sha(response_path), success_evidence='CLI exit 0, saved nonempty media, server word timestamps; raw response retained')
        if 'code' in payload:
            record['returned_code'] = payload['code']
    except Exception as exc:
        record.update(state='saved_result_needs_inspection_do_not_retry', inspection_error=str(exc))
        save(invocation_path, record)
        stop(f'{number:02d}: output retained; inspect schema/media instead of resubmitting: {exc}')
    save(invocation_path, record)
    print(json.dumps({k: record[k] for k in ('scene_id', 'state', 'audio_bytes', 'log_id', 'server_word_count')}, ensure_ascii=False), flush=True)
