"""Summarize the bundled synthetic sales data using Python's standard library."""
import argparse
import csv
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--days", type=int, choices=[30, 90, 180], default=90)
    parser.add_argument("--region", default="All")
    parser.add_argument("--category", default="All")
    args = parser.parse_args()
    end = date(2026, 11, 27)
    start = end - timedelta(days=args.days - 1)
    revenue = Decimal(0)
    orders = units = 0
    by_region = defaultdict(Decimal)
    by_category = defaultdict(Decimal)
    seen = set()
    with (ROOT / "data" / "orders.csv").open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            if row["id"] in seen:
                raise ValueError("Duplicate order ID: " + row["id"])
            seen.add(row["id"])
            day = date.fromisoformat(row["day"])
            amount = Decimal(row["revenue"])
            quantity = int(row["units"])
            if amount < 0 or quantity < 1:
                raise ValueError("Invalid order amount or quantity")
            if not start <= day <= end:
                continue
            if args.region != "All" and row["region"] != args.region:
                continue
            if args.category != "All" and row["category"] != args.category:
                continue
            revenue += amount
            orders += 1
            units += quantity
            by_region[row["region"]] += amount
            by_category[row["category"]] += amount
    print(f"# Sales report\n\n{start} to {end} · {args.region} · {args.category}\n")
    print(f"- Revenue: ${revenue:,.2f}\n- Orders: {orders:,}\n- Units: {units:,}")
    print(f"- Average order value: ${revenue / orders if orders else 0:,.2f}")
    for label, groups in [("Region", by_region), ("Category", by_category)]:
        print(f"\n## Revenue by {label.lower()}\n\n| {label} | Revenue | Share |")
        print("|---|---:|---:|")
        for name, amount in sorted(groups.items(), key=lambda item: item[1], reverse=True):
            share = amount / revenue * 100 if revenue else 0
            print(f"| {name} | ${amount:,.2f} | {share:.1f}% |")


if __name__ == "__main__":
    main()
