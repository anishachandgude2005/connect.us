import json
import os
import subprocess
import sys
import unittest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_FALLBACK_KEY = "connect-us-dev-secret-key"
ENV_EXAMPLE_PLACEHOLDER_KEY = "change-this-in-production"

# Each case needs a fresh interpreter because the key is read when config.auth_utils is
# first imported. load_dotenv is replaced so the developer's real backend/.env never leaks
# into a case: DOTENV_SECRET_KEY stands in for a SECRET_KEY line in that file.
CHILD_SCRIPT = """
import json
import os
import dotenv

def fake_load_dotenv(*args, **kwargs):
    if "DOTENV_SECRET_KEY" in os.environ:
        os.environ.setdefault("SECRET_KEY", os.environ["DOTENV_SECRET_KEY"])
    return True

dotenv.load_dotenv = fake_load_dotenv

import app  # same import order as `python app.py`, the start command in the README
from config import auth_utils
from itsdangerous import URLSafeTimedSerializer

forged = URLSafeTimedSerializer(%r).dumps({"user_id": 1}, salt=auth_utils.TOKEN_SALT)
print(json.dumps({
    "secret_key": auth_utils.SECRET_KEY,
    "forged_user_id": auth_utils.verify_token(forged),
    "genuine_user_id": auth_utils.verify_token(auth_utils.generate_token(1)),
}))
""" % PUBLIC_FALLBACK_KEY


def start_app_in_child(environment_secret_key=None, dotenv_secret_key=None):
    env = {k: v for k, v in os.environ.items() if k != "SECRET_KEY"}
    env["PYTHONPATH"] = BACKEND_DIR
    if environment_secret_key is not None:
        env["SECRET_KEY"] = environment_secret_key
    if dotenv_secret_key is not None:
        env["DOTENV_SECRET_KEY"] = dotenv_secret_key
    return subprocess.run(
        [sys.executable, "-c", CHILD_SCRIPT],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )


class SecretKeyConfigTests(unittest.TestCase):
    def test_key_set_only_in_dotenv_is_used_under_python_app_py(self):
        result = start_app_in_child(dotenv_secret_key="dotenv-only-test-key-1234567890")

        self.assertEqual(result.returncode, 0, result.stderr)
        outcome = json.loads(result.stdout.strip().splitlines()[-1])
        self.assertEqual(outcome["secret_key"], "dotenv-only-test-key-1234567890")
        self.assertIsNone(outcome["forged_user_id"])
        self.assertEqual(outcome["genuine_user_id"], 1)

    def test_startup_fails_without_a_secret_key(self):
        result = start_app_in_child()

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("RuntimeError", result.stderr)
        self.assertIn("SECRET_KEY", result.stderr)

    def test_startup_fails_with_a_public_placeholder_key(self):
        for placeholder in (PUBLIC_FALLBACK_KEY, ENV_EXAMPLE_PLACEHOLDER_KEY):
            for source in ("environment_secret_key", "dotenv_secret_key"):
                with self.subTest(placeholder=placeholder, source=source):
                    result = start_app_in_child(**{source: placeholder})

                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn("RuntimeError", result.stderr)


if __name__ == "__main__":
    unittest.main()
