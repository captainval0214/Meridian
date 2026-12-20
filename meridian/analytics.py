import csv
import io
import sqlite3
from contextlib import closing
from datetime import date, timedelta
from decimal import Decimal


class Analytics:
    """Read the bundled dataset once and aggregate in an isolated SQLite connection."""

    def __init__(self, path):
        with open(path, encoding="utf-8", newline="") as source:
            rows = []
            for r in csv.DictReader(source):
                cents = Decimal(r["revenue"]) * 100
                if cents != cents.to_integral_value() or cents < 0 or int(r["units"]) < 1:
                    raise ValueError("Invalid sales row")
                rows.append((int(r["id"]), date.fromisoformat(r["day"]).isoformat(),
                             r["region"], r["category"], int(cents), int(r["units"])))
        if not rows or len({r[0] for r in rows}) != len(rows):
            raise ValueError("Dataset must contain unique order IDs")
        self.rows = tuple(rows)
        self.count = len(rows)
        self.start = date.fromisoformat(min(r[1] for r in rows))
        self.end = date.fromisoformat(max(r[1] for r in rows))
        self.regions = sorted({r[2] for r in rows})
        self.categories = sorted({r[3] for r in rows})

    def connection(self):
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, day TEXT, region TEXT, category TEXT, cents INTEGER, units INTEGER)")
        db.executemany("INSERT INTO orders VALUES (?,?,?,?,?,?)", self.rows)
        return db

    def options(self):
        return dict(regions=self.regions, categories=self.categories, start=str(self.start),
                    end=str(self.end), count=self.count)

    def scope(self, days, region, category):
        start = self.end - timedelta(days=days - 1)
        return "(day BETWEEN ? AND ?) AND (?='All' OR region=?) AND (?='All' OR category=?)", (
            str(start), str(self.end), region, region, category, category)

    @staticmethod
    def totals(db, where, args):
        row = db.execute(f"SELECT COALESCE(SUM(cents),0) cents, COUNT(*) orders, COALESCE(SUM(units),0) units FROM orders WHERE {where}", args).fetchone()
        return dict(revenue=row["cents"] / 100, orders=row["orders"], units=row["units"],
                    average=row["cents"] / 100 / row["orders"] if row["orders"] else 0)

    def summary(self, days, region, category):
        where, args = self.scope(days, region, category)
        start = self.end - timedelta(days=days - 1)
        prior = start - timedelta(days=days)
        with closing(self.connection()) as db:
            totals = self.totals(db, where, args)
            previous = self.totals(db, where, (str(prior), str(start - timedelta(days=1)), *args[2:])) if prior >= self.start else None
            trend = [dict(day=r["day"], revenue=r["cents"] / 100) for r in db.execute(
                f"SELECT day, SUM(cents) cents FROM orders WHERE {where} GROUP BY day ORDER BY day", args)]
            groups = {}
            for field in ("region", "category"):
                groups[field] = [dict(name=r["name"], revenue=r["cents"] / 100, orders=r["orders"])
                                 for r in db.execute(f"SELECT {field} name, SUM(cents) cents, COUNT(*) orders FROM orders WHERE {where} GROUP BY {field} ORDER BY cents DESC", args)]
        # Forecast and holdout use daily totals, including zero-sales days.
        daily = {r["day"]: r["revenue"] for r in trend}
        series = [daily.get(str(start + timedelta(days=i)), 0) for i in range(days)]
        window = min(28, len(series))
        baseline = sum(series[-window:]) / window
        errors = [abs(series[i] - sum(series[i-window:i]) / window)
                  for i in range(max(window, len(series)-14), len(series))]
        forecast = [dict(day=str(self.end + timedelta(days=i)), revenue=round(baseline, 2)) for i in range(1, 15)]
        return dict(start=str(start), end=str(self.end), totals=totals, previous=previous, trend=trend,
                    regions=groups["region"], categories=groups["category"], forecast=forecast,
                    forecast_mae=round(sum(errors)/len(errors), 2) if errors else None, window=window)

    def orders(self, days, region, category, page, size):
        where, args = self.scope(days, region, category)
        with closing(self.connection()) as db:
            count = self.totals(db, where, args)["orders"]
            rows = db.execute(f"SELECT * FROM orders WHERE {where} ORDER BY day DESC, id DESC LIMIT ? OFFSET ?",
                              (*args, size, (page-1)*size)).fetchall()
        return dict(count=count, page=page, size=size, items=[self.serialize(r) for r in rows])

    @staticmethod
    def serialize(row):
        return dict(id=row["id"], day=row["day"], region=row["region"], category=row["category"],
                    revenue=row["cents"]/100, units=row["units"])

    def csv(self, days, region, category):
        where, args = self.scope(days, region, category)
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(("id", "day", "region", "category", "revenue", "units"))
        with closing(self.connection()) as db:
            for row in db.execute(f"SELECT * FROM orders WHERE {where} ORDER BY day, id", args):
                writer.writerow((row["id"], row["day"], row["region"], row["category"],
                                 f'{row["cents"]/100:.2f}', row["units"]))
        return output.getvalue()
