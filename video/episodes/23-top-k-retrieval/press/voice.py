"""每句可独立复录。参数为从 1 开始的句号，默认录制全部。"""

import subprocess
import sys
from audio import lines, out

out.mkdir(parents=True, exist_ok=True)
for n in map(int, sys.argv[1:] or range(1, len(lines) + 1)):
    subprocess.run(
        [
            "say",
            "-v",
            "Tingting",
            "-r",
            "208",
            "-o",
            out / f"{n-1}.aiff",
            lines[n - 1].replace("Top K", "Top Kay"),
        ],
        check=True,
    )
