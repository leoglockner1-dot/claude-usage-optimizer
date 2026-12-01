import copy
import os
import tempfile
import unittest
from pathlib import Path


class WorkerConfigTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        os.environ["MM_HOME"] = str(Path(self.tmp.name) / "mm")
        os.environ["MM_CLAUDE_PROJECTS"] = str(Path(self.tmp.name) / "projects")

    def tearDown(self):
        self.tmp.cleanup()

    def test_defaults_validate(self):
        from modelmgr import config
        config.validate(copy.deepcopy(config.DEFAULTS))

    def test_floor_above_default_is_rejected(self):
        from modelmgr import config
        cfg = copy.deepcopy(config.DEFAULTS)
        cfg["workers"]["roblox-coder"] = {"floor": "opus", "default": "sonnet"}
        with self.assertRaises(ValueError):
            config.validate(cfg)

    def test_unknown_model_alias_is_rejected(self):
        from modelmgr import config
        cfg = copy.deepcopy(config.DEFAULTS)
        cfg["workers"]["roblox-tester"]["default"] = "gpt"
        with self.assertRaises(ValueError):
            config.validate(cfg)

    def test_worker_routing_enum(self):
        from modelmgr import config
        cfg = copy.deepcopy(config.DEFAULTS)
        cfg["worker_routing"] = "always"
        with self.assertRaises(ValueError):
            config.validate(cfg)

    def test_workers_query_on_empty_db(self):
        from modelmgr import db, queries
        conn = db.open_db(Path(self.tmp.name) / "t.db")
        self.assertEqual(queries.workers(conn), [])


if __name__ == "__main__":
    unittest.main()
