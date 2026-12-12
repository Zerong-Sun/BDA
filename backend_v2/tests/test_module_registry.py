from pathlib import Path

import pytest
from backend_v2.app.module_registry import MODULES, model_modules, task_modules

APP = Path(__file__).resolve().parents[1] / "app"


@pytest.mark.parametrize(
    ("filename", "registered"),
    [
        ("models.py", model_modules()),
        ("api.py", tuple(path for module in MODULES for path in module.router_modules)),
        ("tasks.py", task_modules()),
    ],
)
def test_domain_entry_points_are_registered(filename: str, registered: tuple[str, ...]) -> None:
    discovered = {
        f"backend_v2.app.{path.parent.name}.{path.stem}"
        for path in APP.glob(f"*/{filename}")
        if path.parent.name != "core"
    }
    missing = discovered.difference(registered)
    assert not missing, f"Add these domain entry points to MODULES: {', '.join(sorted(missing))}"
