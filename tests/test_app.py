import csv
import io
import unittest

from fastapi.testclient import TestClient

from main import app


class MeridianTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()

    def test_pages_and_assets(self):
        for path in ("/", "/regions", "/categories", "/forecast", "/orders", "/methodology"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("Meridian Analytics", response.text)
        self.assertEqual(self.client.get("/static/meridian.svg").status_code, 200)

    def test_dataset_and_health(self):
        options = self.client.get("/api/options").json()
        self.assertEqual(options["count"], 2160)
        self.assertTrue(options["regions"])
        self.assertTrue(options["categories"])
        self.assertEqual(self.client.get("/healthz").json()["orders"], options["count"])

    def test_summary_matches_export(self):
        options = self.client.get("/api/options").json()
        params = {"days": 90, "region": options["regions"][0]}
        summary = self.client.get("/api/analysis", params=params).json()
        response = self.client.get("/api/export", params=params)
        rows = list(csv.DictReader(io.StringIO(response.text)))
        self.assertEqual(len(rows), summary["totals"]["orders"])
        self.assertAlmostEqual(sum(float(r["revenue"]) for r in rows), summary["totals"]["revenue"], places=2)
        self.assertTrue(all(r["region"] == params["region"] for r in rows))
        self.assertEqual(len(summary["forecast"]), 14)
        self.assertIsNotNone(summary["previous"])

    def test_pagination_and_validation(self):
        first = self.client.get("/api/orders", params={"days": 30, "size": 5}).json()
        second = self.client.get("/api/orders", params={"days": 30, "size": 5, "page": 2}).json()
        self.assertEqual(len(first["items"]), 5)
        self.assertNotEqual(first["items"][0]["id"], second["items"][0]["id"])
        self.assertEqual(self.client.get("/api/analysis?days=2").status_code, 422)
        self.assertEqual(self.client.get("/api/orders?size=101").status_code, 422)

    def test_incomplete_comparison_and_empty_selection(self):
        summary = self.client.get("/api/analysis?days=180").json()
        self.assertIsNone(summary["previous"])
        empty = self.client.get("/api/analysis?region=Unknown").json()
        self.assertEqual(empty["totals"]["orders"], 0)
        self.assertEqual(empty["regions"], [])


if __name__ == "__main__":
    unittest.main()
