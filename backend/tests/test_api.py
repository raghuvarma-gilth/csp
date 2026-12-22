"""Automated backend API verification tests (FastAPI TestClient + unittest)."""

from __future__ import annotations

import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app.auth import CurrentUser, require_user
from app.main import app


class BackendApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client_ctx = TestClient(app)
        self.client = self.client_ctx.__enter__()

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.client_ctx.__exit__(None, None, None)

    def test_root_and_health_endpoints(self) -> None:
        root_res = self.client.get("/")
        self.assertEqual(root_res.status_code, 200)
        self.assertEqual(root_res.json().get("service"), "eduverse-api")

        health_res = self.client.get("/api/health")
        self.assertEqual(health_res.status_code, 200)
        payload = health_res.json()
        self.assertIn("status", payload)
        self.assertIn("features", payload)
        self.assertIn("runnableLanguages", payload)

    def test_protected_routes_require_auth(self) -> None:
        for path, body in (
            ("/api/execute", {"compiler": "cpython-3.12.7", "code": "print(1)", "stdin": ""}),
            ("/api/quiz-start", {"conceptId": "test"}),
            ("/api/aiva-chat", {"message": "hello"}),
        ):
            res = self.client.post(path, json=body)
            self.assertEqual(res.status_code, 401, f"{path} did not reject unauthenticated request")
            self.assertEqual(res.json().get("code"), "unauthorized")

    def test_execute_wandbox_proxy_and_validation(self) -> None:
        app.dependency_overrides[require_user] = lambda: CurrentUser(
            id="user-1", email="student@example.com", token="fake-token"
        )

        # Validation rejects empty code via custom error handler (400)
        bad_res = self.client.post(
            "/api/execute",
            json={"compiler": "cpython-3.12.7", "code": "", "stdin": ""},
        )
        self.assertEqual(bad_res.status_code, 400)

        # Valid request proxies cleanly to Wandbox client
        fake_response = MagicMock()
        fake_response.status_code = 200
        fake_response.json.return_value = {
            "status": "0",
            "program_output": "0 1\n",
            "program_error": "",
            "compiler_error": "",
        }
        fake_http = MagicMock()
        fake_http.post = AsyncMock(return_value=fake_response)

        with patch("app.routers.code.http_client", return_value=fake_http):
            ok_res = self.client.post(
                "/api/execute",
                json={"compiler": "cpython-3.12.7", "code": "print('0 1')", "stdin": ""},
            )

        self.assertEqual(ok_res.status_code, 200)
        self.assertEqual(ok_res.json().get("program_output"), "0 1\n")
        fake_http.post.assert_awaited_once()


if __name__ == "__main__":
    unittest.main(verbosity=2)
