"""Run from the repository root with the Blender 4.5 Python module."""

from importlib import import_module
import sys

for module in sys.argv[1:] or ["humanoid", "rabbit", "wolf", "eagle"]:
    import_module(module).build()
