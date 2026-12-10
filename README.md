# QuakeWatch Philippines — Vanilla HTML, CSS & JavaScript

A responsive two-API analytics dashboard built with **plain HTML, CSS, and JavaScript**. No React, no build tools, and no chart libraries. Charts are drawn using the native HTML Canvas API.

## APIs

### 1. Open-Meteo Forecast API
Provides current weather conditions and a seven-day forecast. No API key is required for eligible non-commercial use.

Example request:
```text
https://api.open-meteo.com/v1/forecast?latitude=7.1907&longitude=125.4553&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FManila&forecast_days=7
```
Documentation: https://open-meteo.com/en/docs

### 2. USGS Earthquake Catalog API
Provides recent earthquake events. The app queries a broad Philippines bounding box (approximately 4–22° N, 116–127° E) for the latest seven days. The dates are generated dynamically.

Example request (replace dates with the desired period):
```text
https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2026-12-03&endtime=2026-12-10&minlatitude=4&maxlatitude=22&minlongitude=116&maxlongitude=127&orderby=time
```
Documentation: https://earthquake.usgs.gov/fdsnws/event/1/

## Charts and why they were selected

1. **Seven-day temperature forecast — line chart:** makes changes in daily minimum and maximum temperatures easy to compare over time.
2. **Expected rainfall — bar chart:** supports day-to-day comparison of precipitation totals.
3. **Earthquake magnitude distribution — doughnut chart:** communicates the proportion of events across magnitude bands.
4. **Magnitude vs. depth — scatter plot:** helps explore whether recorded magnitudes vary with earthquake depth.

All earthquake charts use the returned USGS events in the selected geographic bounding box. This is a broad rectangular search area, not an official Philippine administrative boundary.

## Run locally

No npm install or build step is needed.

1. Extract the ZIP file.
2. Open the project folder in VS Code.
3. Open `index.html` with a local development server (for example, the VS Code Live Server extension).
4. Or use Python's built-in static server from the project folder:

```bash
python -m http.server 5500
```

Then open http://localhost:5500.

Using a local server is recommended instead of opening the file directly with `file://`.

## Deploy to Vercel

1. Create a public GitHub repository and upload the project files.
2. Sign in at https://vercel.com and import the GitHub repository.
3. Choose **Other** as the framework preset (or leave framework detection disabled).
4. No build command is needed.
5. Set the output directory to `.` if Vercel asks for one.
6. Deploy and copy the live URL into your lab report.

## Project structure

```text
quakewatch-philippines/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── app.js
└── README.md
```

## Notes

- All API requests are made directly from the browser using the native `fetch()` function.
- The four charts are drawn with the browser's built-in Canvas API.
- If a service is temporarily unavailable, the dashboard displays an error message and a retry button.
- Weather forecast coordinates are set to Davao City (7.1907, 125.4553).
- The earthquake query uses a broad geographic bounding box. It may include nearby offshore areas and is not an official administrative boundary.
- API availability and data freshness depend on the providers.
- This is an educational dashboard, not an emergency alert system. For official earthquake information and safety guidance in the Philippines, consult PHIVOLCS and local authorities.
