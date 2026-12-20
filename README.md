# Meridian Analytics

**[Live Demo](https://meridian-analytics-hwne.onrender.com/)**

Meridian is a portfolio sales analytics studio built with FastAPI, Python, SQLite, Jinja, Bootstrap, CSS and JavaScript. It explores 2,160 synthetic orders through a responsive, multi-page dashboard.

## Screenshots

![Meridian overview](docs/screenshots/overview.png)

<table>
  <tr>
    <td><strong>Regional performance</strong></td>
    <td><strong>Revenue forecast</strong></td>
  </tr>
  <tr>
    <td><a href="docs/screenshots/regions.png"><img src="docs/screenshots/regions.png" alt="Regional performance" width="420"></a></td>
    <td><a href="docs/screenshots/forecast.png"><img src="docs/screenshots/forecast.png" alt="Revenue forecast" width="420"></a></td>
  </tr>
</table>

## Explore

- **Overview** shows revenue, orders, units, average order value and daily trends.
- **Regions** and **Categories** compare revenue contributions.
- **Forecast** displays a 14-day moving-average baseline and rolling evaluation error.
- **Orders** provides a paginated transaction explorer and filtered CSV export.
- **Methodology** explains the calculations and their limitations.

Filters select 30, 90 or 180 days ending on the latest dataset date, plus region and category. Comparisons use the preceding period when the dataset covers it. The dataset is synthetic and the forecast is illustrative.

## Run locally

Use Python 3.12.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe app.py
```

Open http://127.0.0.1:3001. Pass `--port 3002` to change the port.

## Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Deploy on Render

Create a Web Service from the repository, or use the included `render.yaml` Blueprint. The build command is `pip install -r requirements.txt` and the start command is `uvicorn main:app --host 0.0.0.0 --port $PORT`. The health endpoint is `/healthz`.

The bundled CSV is read at startup. Each analysis uses an isolated in-memory SQLite connection. No persistent database or external service is required. Changes to the dataset should be committed and redeployed.

## Project structure

```text
main.py                 FastAPI routes and application factory
app.py                  Local launcher
meridian/analytics.py   Aggregation, forecasting and CSV export
data/orders.csv         Synthetic source data
templates/              HTML template
static/                 Styles, JavaScript and favicon
analysis/report.py      Command-line summary
tests/                  Automated tests
```

The command-line summary can also be run with `python analysis/report.py --days 90`.
