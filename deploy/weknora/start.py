"""启动当前 Knowly 检出专用的本地 WeKnora，使用官方镜像和 Compose 文件。"""

import argparse
import ipaddress
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit


HERE = Path(__file__).resolve().parent
RUNTIME = HERE.parents[1] / ".knowly" / "weknora"
UPSTREAM = "https://github.com/Tencent/WeKnora.git"
TAG = "v0.9.1"
REVISION = "71c32af9273482e0dad013d0e3bea2f4d719516c"


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def compose_command():
    if subprocess.run(["docker", "compose", "version"], stdout=subprocess.DEVNULL,
                      stderr=subprocess.DEVNULL).returncode == 0:
        return ["docker", "compose"]
    if shutil.which("docker-compose"):
        return ["docker-compose"]
    sys.exit("请安装 Docker Compose 2.24.4 或更新版本，然后重新运行。")


def local_engine_id():
    endpoint = os.environ.get("DOCKER_HOST") if not os.environ.get("DOCKER_CONTEXT") else None
    if not endpoint:
        endpoint = output("docker", "context", "inspect", "--format", '{{ (index .Endpoints "docker").Host }}')
    if not endpoint.startswith(("unix://", "npipe://")):
        host = urlsplit(endpoint).hostname or ""
        try:
            local = ipaddress.ip_address(host).is_loopback
        except ValueError:
            local = host.rstrip(".") == "localhost"
        if not local:
            sys.exit("本机课程需要连接本地 Docker 引擎。请用 DOCKER_CONTEXT 选择本机引擎。")
    engine_id = output("docker", "info", "--format", "{{.ID}}")
    if not engine_id:
        sys.exit("无法读取本机 Docker 引擎 ID，请确认 Docker 已启动。")
    return engine_id


def require_free_port(port):
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind(("127.0.0.1", port))
        except OSError as error:
            sys.exit(f"本机端口 {port} 无法使用（{error}）。若这里已有课程实例，请打开它。"
                     "另建实例可在首次运行时用 KNOWLY_PORT 指定空闲端口。")


def local_port(value):
    if not value.isascii() or not value.isdecimal() or not 1 <= int(value) <= 65535:
        sys.exit("KNOWLY_PORT 应为 1 到 65535 之间的端口号。")
    return int(value)


def initialize(port, engine_id):
    RUNTIME.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=RUNTIME.parent) as staging:
        checkout = Path(staging) / "upstream"
        subprocess.run(["git", "-c", "advice.detachedHead=false", "clone", "--depth", "1",
                        "--branch", TAG, UPSTREAM, checkout], check=True)
        if output("git", "-C", checkout, "rev-parse", "HEAD") != REVISION:
            sys.exit("官方版本的提交号与课程记录不符。")
        config = {
            "COMPOSE_PROJECT_NAME": "knowly-" + secrets.token_hex(6),
            "KNOWLY_ENGINE_ID": engine_id,
            "KNOWLY_PORT": str(port),
            "WEKNORA_VERSION": TAG,
            "DB_USER": "weknora",
            "DB_NAME": "WeKnora",
            "DB_PASSWORD": secrets.token_hex(24),
            "REDIS_PASSWORD": secrets.token_hex(24),
            "JWT_SECRET": secrets.token_hex(32),
            "SYSTEM_AES_KEY": secrets.token_hex(16),
            "DEFAULT_LOCALE": "zh-CN",
            "STORAGE_TYPE": "local",
        }
        with open(checkout / ".env", "x", opener=lambda path, flags: os.open(path, flags, 0o600)) as env:
            env.writelines(f"{key}={value}\n" for key, value in config.items())
        # 完整检出与首次的密钥一同就位。并发启动时只保留先完成的那一份。
        try:
            checkout.rename(RUNTIME)
        except OSError:
            if not (RUNTIME / ".env").is_file():
                raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("up", "stop"), default="up", nargs="?")
    args = parser.parse_args()
    compose = compose_command()
    engine_id = local_engine_id()
    if not RUNTIME.exists():
        if args.action == "stop":
            sys.exit("当前目录还没有初始化 WeKnora。")
        port = local_port(os.environ.get("KNOWLY_PORT", "18189"))
        require_free_port(port)
        initialize(port, engine_id)

    env_file = RUNTIME / ".env"
    if not env_file.is_file():
        sys.exit(f"缺少 {env_file}。请恢复该实例原来的 .env 以便读取已有数据。")
    if output("git", "-C", RUNTIME, "rev-parse", "HEAD") != REVISION:
        sys.exit("运行目录中的 WeKnora 版本与课程记录不符。")
    settings = dict(line.split("=", 1) for line in env_file.read_text().splitlines()
                    if line and not line.startswith("#") and "=" in line)
    if settings.get("KNOWLY_ENGINE_ID") != engine_id:
        sys.exit("当前 Docker 引擎与此实例保存的引擎 ID 不一致。请用 DOCKER_CONTEXT 切回原引擎。"
                 "若已迁移数据卷，请在恢复后更新 .env 中的 KNOWLY_ENGINE_ID。")
    for key in ("COMPOSE_PROJECT_NAME", "KNOWLY_PORT", "DB_PASSWORD", "REDIS_PASSWORD",
                "JWT_SECRET", "SYSTEM_AES_KEY"):
        if not settings.get(key):
            sys.exit(f"{env_file} 缺少 {key}，请恢复此实例原来的配置。")
    project = settings["COMPOSE_PROJECT_NAME"]
    port = local_port(settings["KNOWLY_PORT"])
    if args.action == "up" and local_port(os.environ.get("KNOWLY_PORT", str(port))) != port:
        sys.exit(f"这个实例已配置端口 {port}。如需改端口，请修改 {env_file} 中的 KNOWLY_PORT。")

    command = [*compose, "-p", project, "--env-file", str(env_file), "-f",
               str(RUNTIME / "docker-compose.yml"), "-f", str(HERE / "compose.local.yaml")]
    # Compose 优先使用 shell 变量。此实例的密码与端口应从自己的 .env 读取。
    environment = {k: v for k, v in os.environ.items() if k not in settings and k != "COMPOSE_PROFILES"}
    if args.action == "stop":
        subprocess.run([*command, "stop"], env=environment, check=True)
        return
    mapping = subprocess.run([*command, "port", "frontend", "80"], capture_output=True,
                             text=True, env=environment)
    if mapping.stdout.strip() != f"127.0.0.1:{port}":
        require_free_port(port)
    subprocess.run([*command, "up", "--wait", "--no-build", "--pull", "missing", "frontend"],
                   env=environment, check=True)
    print(f"WeKnora 已启动，请打开 http://127.0.0.1:{port}")


if __name__ == "__main__":
    try:
        main()
    except FileNotFoundError as error:
        sys.exit(f"WeKnora 启动工具找不到 {error.filename}，请核对 Git、Docker CLI 和 Docker Compose 安装。")
    except (OSError, subprocess.CalledProcessError) as error:
        sys.exit(f"WeKnora 启动工具：{error}")
