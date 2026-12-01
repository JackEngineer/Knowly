import runpy
import sys
from pathlib import Path

sys.dont_write_bytecode = True
runpy.run_path(str(Path(__file__).with_name("full") / "prepare.py"), run_name="__main__")
