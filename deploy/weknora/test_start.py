import errno
import os
from pathlib import Path
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import start


class LocalStartupTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.runtime = Path(tmp.name) / ".knowly" / "weknora"
        self.enter_patch(patch.object(start, "RUNTIME", self.runtime))

    def enter_patch(self, patcher):
        obj = patcher.start()
        self.addCleanup(patcher.stop)
        return obj

    def mock_docker(self):
        self.enter_patch(patch.dict(os.environ, {"DOCKER_HOST": "unix:///local.sock"}, clear=True))
        self.enter_patch(patch.object(start, "compose_command", return_value=["docker", "compose"]))
        self.enter_patch(patch.object(start, "output", return_value="test"))

    def test_busy_port_preserves_existing_service(self):
        self.mock_docker()
        with patch("sys.argv", ["start.py"]), patch("socket.socket") as socket:
            socket.return_value.__enter__.return_value.bind.side_effect = OSError(errno.EADDRINUSE, "占用")
            with self.assertRaisesRegex(SystemExit, "18189.*已有课程实例"):
                start.main()
        self.assertFalse(self.runtime.exists())

    def test_missing_env_requires_existing_secrets(self):
        self.mock_docker()
        self.runtime.mkdir(parents=True)
        with patch("sys.argv", ["start.py"]), self.assertRaisesRegex(SystemExit, "请恢复"):
            start.main()
        self.assertFalse((self.runtime / ".env").exists())

    def test_switching_engines_blocks_start_and_stop(self):
        self.mock_docker()
        self.runtime.mkdir(parents=True)
        env_file = self.runtime / ".env"
        env_file.write_text("KNOWLY_ENGINE_ID=original-engine\nCOMPOSE_PROJECT_NAME=knowly-test\n"
                            "KNOWLY_PORT=18189\nDB_PASSWORD=test\nREDIS_PASSWORD=test\n"
                            "JWT_SECRET=test\nSYSTEM_AES_KEY=test\n")
        with patch.object(start, "REVISION", "test"), patch.object(subprocess, "run") as run:
            for action in ("up", "stop"):
                with self.subTest(action=action), patch("sys.argv", ["start.py", action]):
                    with self.assertRaisesRegex(SystemExit, "Docker 引擎.*不一致"):
                        start.main()
            run.assert_not_called()

    def test_local_tcp_engine(self):
        for endpoint in ("tcp://127.0.0.1:2376", "tcp://[::1]:2376", "tcp://localhost:2376"):
            with self.subTest(endpoint=endpoint), patch.dict(os.environ, {"DOCKER_HOST": endpoint}, clear=True):
                with patch.object(start, "output", return_value="same-engine-id") as info:
                    self.assertEqual(start.local_engine_id(), "same-engine-id")
                    info.assert_called_once_with("docker", "info", "--format", "{{.ID}}")

    def test_repeated_initialization_keeps_private_config(self):
        with patch.object(subprocess, "run", side_effect=AssertionError("首次初始化应直接读取仓库内的配置")):
            start.initialize(18190, "original-engine")
        env_file = self.runtime / ".env"
        first = env_file.read_bytes()
        start.initialize(18191, "other-engine")
        self.assertEqual(env_file.read_bytes(), first)
        self.assertEqual({item.name for item in self.runtime.iterdir()}, {".env", "docker-compose.yml"})
        self.assertEqual((self.runtime / "docker-compose.yml").read_bytes(),
                         (start.SOURCE / "docker-compose.yml").read_bytes())
        values = dict(line.split("=", 1) for line in first.decode().splitlines())
        self.assertEqual(stat.S_IMODE(env_file.stat().st_mode), 0o600)
        self.assertEqual(values["KNOWLY_PORT"], "18190")
        self.assertEqual(values["KNOWLY_ENGINE_ID"], "original-engine")
        self.assertRegex(values["COMPOSE_PROJECT_NAME"], r"^knowly-[0-9a-f]{12}$")
        self.assertRegex(values["SYSTEM_AES_KEY"], r"^[0-9a-f]{32}$")
        self.assertNotEqual(values["DB_PASSWORD"], values["REDIS_PASSWORD"])

    def test_interrupted_initialization_can_retry(self):
        with patch.object(start.shutil, "copyfile", side_effect=OSError("读取中断")):
            with self.assertRaises(OSError):
                start.initialize(18190, "test")
        self.assertFalse(self.runtime.exists())
        start.initialize(18190, "test")
        self.assertTrue((self.runtime / ".env").is_file())
        self.assertTrue((self.runtime / "docker-compose.yml").is_file())

    def test_legacy_checkout_keeps_its_compose_file_and_revision_check(self):
        self.mock_docker()
        start.initialize(18190, "test")
        (self.runtime / ".git").mkdir()
        compose_file = self.runtime / "docker-compose.yml"
        compose_file.write_text("# legacy instance\n")
        with patch("sys.argv", ["start.py", "stop"]), patch.object(subprocess, "run") as run:
            with self.assertRaisesRegex(SystemExit, "版本"):
                start.main()
            run.assert_not_called()
            with patch.object(start, "REVISION", "test"):
                start.main()
            args = run.call_args.args[0]
            self.assertIn(str(compose_file), args)
            self.assertEqual(args[-1], "stop")
        self.assertEqual(compose_file.read_text(), "# legacy instance\n")
