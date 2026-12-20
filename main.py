from enum import IntEnum
from pathlib import Path

from fastapi import FastAPI, Query, Request
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from meridian.analytics import Analytics

ROOT = Path(__file__).resolve().parent
templates = Jinja2Templates(directory=str(ROOT / "templates"))


class Period(IntEnum):
    MONTH = 30
    QUARTER = 90
    HALF_YEAR = 180


def create_app(data_path=ROOT / "data/orders.csv"):
    analytics = Analytics(data_path)
    app = FastAPI(title="Meridian Analytics", version="1.0.0")
    app.mount("/static", StaticFiles(directory=str(ROOT / "static")), name="static")

    @app.get("/", include_in_schema=False)
    @app.get("/regions", include_in_schema=False)
    @app.get("/categories", include_in_schema=False)
    @app.get("/forecast", include_in_schema=False)
    @app.get("/orders", include_in_schema=False)
    @app.get("/methodology", include_in_schema=False)
    def page(request: Request):
        return templates.TemplateResponse(request=request, name="index.html")

    @app.get("/api/options")
    def options():
        return analytics.options()

    @app.get("/api/analysis")
    def analysis(days: Period = Period.QUARTER, region: str = "All", category: str = "All"):
        return analytics.summary(days, region, category)

    @app.get("/api/orders")
    def orders(days: Period = Period.QUARTER, region: str = "All", category: str = "All",
               page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=100)):
        return analytics.orders(days, region, category, page, size)

    @app.get("/api/export")
    def export(days: Period = Period.QUARTER, region: str = "All", category: str = "All"):
        return StreamingResponse(iter([analytics.csv(days, region, category)]), media_type="text/csv",
                                 headers={"Content-Disposition": 'attachment; filename="meridian-orders.csv"'})

    @app.get("/healthz", include_in_schema=False)
    def health():
        return {"status": "ok", "orders": analytics.count}

    return app


app = create_app()
