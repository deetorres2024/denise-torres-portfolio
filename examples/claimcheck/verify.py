#!/usr/bin/env python3
"""Check structured claims against published percentages. Python 3.9+, offline."""

import argparse
import json
import re
import sys
from decimal import Decimal, ROUND_HALF_UP, localcontext


def _number(raw, field):
    # Preserve trailing zeros. "3.70" has a narrower rounding interval than "3.7".
    if (not isinstance(raw, str) or len(raw) > 40
            or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", raw)):
        raise ValueError(f"{field} must be a nonnegative decimal string (up to 40 characters)")
    return Decimal(raw)


def _identifier(record, name):
    if not isinstance(record, dict) or not isinstance(record.get("id"), str) or not record["id"].strip():
        raise ValueError(f"Each {name} needs a nonempty string id")
    return record["id"]


def _index(metrics):
    if not isinstance(metrics, list) or not metrics:
        raise ValueError("Expected a nonempty array of metrics")
    indexed = {}
    for item in metrics:
        key = _identifier(item, "metric")
        if key in indexed:
            raise ValueError(f"Duplicate metric id: {key}")
        if item.get("direction") not in ("lower", "higher"):
            raise ValueError(f"{key} needs direction 'lower' or 'higher'")
        values = item.get("values")
        if not isinstance(values, dict) or not values:
            raise ValueError(f"{key} needs a nonempty values object")
        parsed = {}
        for model, value in values.items():
            if not isinstance(model, str) or not model.strip():
                raise ValueError(f"{key} needs nonempty model labels")
            rate = _number(value, f"{key} / {model}")
            if rate > 100:
                raise ValueError(f"{key} / {model} exceeds 100%")
            parsed[model] = rate
        indexed[key] = item["direction"], parsed
    return indexed


def _interval(number, percentage=False):
    half = Decimal("0.5").scaleb(number.as_tuple().exponent)
    high = number + half
    if percentage:
        high = min(Decimal(100), high)
    return max(Decimal(0), number - half), high


def _verify(index, claim):
    key = _identifier(claim, "claim")

    def result(status, reason, expected=None):
        if expected is not None:
            places = max(12, 12 - expected.adjusted(), -amount.as_tuple().exponent)
            expected = format(expected, f".{places}f")
        return {"id": key, "status": status, "expected": expected, "reason": reason}

    manual = claim.get("review", "")
    if not isinstance(manual, str):
        raise ValueError(f"{key}: review must be a string")
    if manual.strip():
        return result("review", manual.strip())
    for field in ("metric", "target", "baseline", "kind", "direction"):
        if claim.get(field) is not None and not isinstance(claim[field], str):
            raise ValueError(f"{key}: {field} must be a string")
    metric = claim.get("metric")
    if metric not in index:
        return result("review", "Identify the source metric before checking this claim.")
    polarity, values = index[metric]
    kind, direction = claim.get("kind"), claim.get("direction")
    target, baseline = claim.get("target"), claim.get("baseline")
    if target not in values:
        return result("review", "Target model missing or absent from this metric.")
    if kind not in ("rate", "fold", "ratio", "points", "relative"):
        return result("review", "Identify the quantity being compared.")
    if kind != "rate" and (baseline not in values or baseline == target):
        return result("review", "Confirm a distinct baseline model listed for this metric.")
    if claim.get("amount") is None:
        return result("review", "No numerical claim to check.")
    amount = _number(claim["amount"], f"{key}: amount")
    t = values[target]
    tl, th = _interval(t, percentage=True)
    if kind == "rate":
        if direction != "value":
            return result("review", "A single rate needs direction 'value'.")
        center, low, high = t, tl, th
    else:
        b = values[baseline]
        bl, bh = _interval(b, percentage=True)
        if kind == "ratio":
            if direction != "as_often":
                return result("review", "A direct ratio needs direction 'as_often'.")
        else:
            if direction in ("better", "worse"):
                up = (polarity == "higher") == (direction == "better")
            elif direction in ("up", "higher", "down", "lower"):
                up = direction in ("up", "higher")
            else:
                return result("review", "Confirm the direction of change.")
            if kind == "relative" and b == 0:
                return result("review", "Relative change from a zero baseline is undefined.")
            if kind == "fold" and (b if up else t) == 0:
                return result("review", "A zero denominator makes this fold change undefined.")
            if tl < bh and bl < th:
                return result("review", "Printed precision cannot establish the direction of change.")
            if (t > b) != up:
                observed = "higher" if t > b else "lower"
                return result("flag", f"{target} ({t}%) is {observed} than {baseline} ({b}%). Check direction.")
        if kind in ("ratio", "fold"):
            # “Times as often” always divides target by baseline. A fold reduction inverts that ratio.
            if kind == "fold" and not up:
                t, tl, th, b, bl, bh = b, bl, bh, t, tl, th
            if b == 0:
                return result("review", "The denominator is zero. Check the underlying counts.")
            center, low, high = t / b, tl / bh, th / bl
        elif kind == "points":
            center = abs(t - b)
            low, high = (tl - bh, th - bl) if up else (bl - th, bh - tl)
        else:
            center = 100 * abs(t - b) / b
            if up:
                low, high = 100 * (tl - bh) / bh, 100 * (th - bl) / bl
            else:
                low, high = 100 * (bl - th) / bl, 100 * (bh - tl) / bh

    rounded = center.quantize(amount, rounding=ROUND_HALF_UP)
    unit = {"rate": "%", "fold": "-fold", "ratio": "×", "relative": "%", "points": " pp"}[kind]
    if rounded == amount:
        return result("pass", f"Published values give {rounded}{unit} at the stated precision.", center)
    claim_low, claim_high = _interval(amount)
    if low < claim_high and claim_low < high:
        return result("review", f"Printed values give {rounded}{unit}. Unrounded values could support the claim.", center)
    return result("flag", f"Expected {rounded}{unit}, found {amount}{unit}. Source rounding cannot explain the difference.", center)


def _check(index, claim):
    # Input lengths are bounded. Keep guard digits through division, then round once.
    with localcontext() as ctx:
        ctx.prec = 180
        ctx.rounding = ROUND_HALF_UP
        return _verify(index, claim)


def verify(metrics, claim):
    """Return a verdict for one extracted claim. Invalid input types raise ValueError."""
    return _check(_index(metrics), claim)


def _unique_object(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"Duplicate JSON key: {key}")
        obj[key] = value
    return obj


def _invalid_constant(value):
    raise ValueError(f"Invalid JSON number: {value}")


def _load(path):
    with open(path, encoding="utf-8-sig") as stream:
        return json.load(stream, object_pairs_hook=_unique_object, parse_constant=_invalid_constant)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("metrics", help="JSON array of reference metrics")
    parser.add_argument("claims", help="JSON array of extracted claims")
    parser.add_argument("--gate", action="store_true", help="exit 1 for any flag or review")
    args = parser.parse_args(argv)
    try:
        index = _index(_load(args.metrics))
        claims = _load(args.claims)
        if not isinstance(claims, list) or not claims:
            raise ValueError("Expected a nonempty array of claims")
        results, seen = [], set()
        for claim in claims:
            key = _identifier(claim, "claim")
            if key in seen:
                raise ValueError(f"Duplicate claim id: {key}")
            seen.add(key)
            results.append(_check(index, claim))
    except (OSError, ValueError, RecursionError) as exc:
        parser.error(str(exc))
    print(json.dumps(results, indent=2))
    return int(args.gate and any(row["status"] != "pass" for row in results))


if __name__ == "__main__":
    sys.exit(main())
