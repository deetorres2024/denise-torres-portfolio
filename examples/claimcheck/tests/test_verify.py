"""Arithmetic, editorial edge cases and local CLI tests. No network or file writes."""

import io
import json
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from verify import main, verify


METRICS = [
    {"id": "omitted", "label": "Issue omitted", "direction": "lower",
     "values": {"A": "3.7", "B": "19.7", "C": "27.6", "D": "0.0", "E": "3.72", "F": "65.2"}},
    {"id": "correct", "label": "Correct", "direction": "higher",
     "values": {"A": "100.0", "B": "80.00", "C": "5.05", "D": "0.0", "E": "0.00"}},
]
CLAIM = {"id": "first", "metric": "omitted", "kind": "fold", "target": "A",
         "baseline": "C", "direction": "better", "amount": "7.46"}


class Arithmetic(unittest.TestCase):
    def check(self, verdict, **changes):
        row = verify(METRICS, {**CLAIM, **changes})
        self.assertEqual(row["status"], verdict, row)
        self.assertTrue(row["reason"])
        return row

    def test_wrong_multiplier(self):
        row = self.check("flag", amount="5")
        self.assertAlmostEqual(Decimal(row["expected"]), Decimal("7.459459459459"), places=10)

    def test_recompute_after_changing_baseline(self):
        self.check("pass", amount="7.46", baseline="C")
        self.check("flag", amount="7.46", baseline="F")
        self.check("pass", amount="17.62", baseline="F")

    def test_fold_precision(self):
        for amount in ("7", "7.5", "7.46", "7.459"):
            with self.subTest(amount=amount):
                self.check("pass", amount=amount)
        self.check("review", amount="7.4")
        self.check("flag", amount="7.7")

    def test_polarity_and_direction(self):
        self.check("flag", direction="worse")
        self.check("pass", target="C", baseline="A", direction="higher")
        self.check("pass", target="C", baseline="A", direction="worse")
        self.check("pass", metric="correct", baseline="B", amount="1.25")
        self.check("flag", metric="correct", baseline="B", amount="1.25", direction="lower")

    def test_times_as_often_is_a_direct_ratio(self):
        self.check("flag", kind="ratio", direction="as_often")
        self.check("pass", kind="ratio", direction="as_often", amount="0.134")
        self.check("pass", kind="ratio", direction="as_often", target="C", baseline="A")

    def test_points_are_not_relative_percentages(self):
        self.check("pass", baseline="B", direction="down", amount="16", kind="points")
        self.check("flag", baseline="B", direction="down", amount="16", kind="relative")
        self.check("pass", baseline="B", direction="down", amount="81.2", kind="relative")
        self.check("review", direction="down", amount="23.8", kind="points")
        self.check("flag", direction="down", amount="23.7", kind="points")

    def test_relative_baseline_and_rounding(self):
        self.check("pass", kind="relative", direction="lower", amount="86.6")
        self.check("review", kind="relative", direction="lower", amount="86.5")
        self.check("flag", kind="relative", direction="up", amount="86.6", target="C", baseline="A")
        self.check("pass", kind="relative", direction="up", amount="645.9", target="C", baseline="A")

    def test_rate_and_half_up(self):
        self.check("pass", kind="rate", direction="value", amount="3.7", baseline=None)
        self.check("flag", kind="rate", direction="value", amount="3.8")
        self.check("review", kind="rate", direction="value", amount="3.74")
        self.check("pass", kind="rate", direction="value", amount="5.1", metric="correct", target="C")
        self.check("flag", kind="rate", direction="value", amount="100.01", metric="correct")

    def test_denominator_zero(self):
        self.check("review", target="D", direction="down")
        self.check("review", kind="ratio", baseline="D", direction="as_often")
        self.check("review", kind="relative", baseline="D", direction="up")
        self.check("review", kind="relative", baseline="D", direction="down")
        self.check("pass", kind="points", baseline="D", direction="up", amount="3.7")

    def test_flat_or_unresolved(self):
        self.check("review", baseline="E")
        self.check("review", metric="correct", baseline="D", target="E", kind="points")
        for field in ("kind", "target", "baseline", "direction", "metric"):
            with self.subTest(field=field):
                self.check("review", **{field: "unknown"})
        self.check("review", baseline=None)
        self.check("review", target="C")
        self.check("review", kind="ratio", direction="better")

    def test_human_review_overrides_arithmetic(self):
        row = self.check("review", review="Confirm scope.", amount="5")
        self.assertEqual(row["reason"], "Confirm scope.")
        self.assertIsNone(row["expected"])

    def test_reject_invalid_decimal_syntax(self):
        for invalid in ("NaN", "Infinity", "1e999", "-2", "7x", "5%", 3.7, False, "1" * 41):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                verify(METRICS, dict(CLAIM, amount=invalid))

    def test_reject_invalid_reference_rates(self):
        with self.assertRaises(ValueError):
            verify([dict(METRICS[0], values={"A": "100.01"})], CLAIM)


class CommandLine(unittest.TestCase):
    def invoke(self, raw_claims, *options):
        stdin = [io.StringIO(json.dumps(METRICS)), io.StringIO(raw_claims)]
        out, err = io.StringIO(), io.StringIO()
        with patch("builtins.open", side_effect=stdin), redirect_stdout(out), redirect_stderr(err):
            try:
                code = main(["metrics.json", "claims.json", *options])
            except SystemExit as exc:
                code = exc.code
        return code, out.getvalue(), err.getvalue()

    def test_gate_and_default(self):
        self.assertEqual(self.invoke(json.dumps([CLAIM]), "--gate")[0], 0)
        for value in ("5", "7.4"):
            claims = json.dumps([CLAIM, dict(CLAIM, id="other", amount=value)])
            code, output, error = self.invoke(claims)
            self.assertEqual((code, error), (0, ""))
            self.assertEqual([row["id"] for row in json.loads(output)], ["first", "other"])
            self.assertEqual(self.invoke(claims, "--gate")[0], 1)

    def test_errors_do_not_emit_partial_reports(self):
        for invalid in ("{}", "[", "[]", '[{"id":"a","id":"b"}]', '[{"id":"a","amount":NaN}]',
                        json.dumps([CLAIM, CLAIM])):
            with self.subTest(invalid=invalid):
                code, out, err = self.invoke(invalid)
                self.assertEqual((code, out), (2, ""))
                self.assertIn("error", err)


if __name__ == "__main__":
    unittest.main()
