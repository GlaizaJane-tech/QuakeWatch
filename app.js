"use strict";

const WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=7.1907&longitude=125.4553&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FManila&forecast_days=7";
const CHART_COLORS = ["#7357ed", "#25b8a6", "#f4a340", "#e66a78"];
let weatherData = null;
let earthquakeData = [];

const $ = (selector) => document.querySelector(selector);

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function weatherDescription(code) {
  if (code === 0) return "Clear sky";
  if ([1, 2].includes(code)) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Weather conditions";
}

function weatherSymbol(code) {
  if ([0, 1].includes(code)) return "☀";
  if ([2, 3, 45, 48].includes(code)) return "☁";
  if ([95, 96, 99].includes(code)) return "⛈";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "☂";
  return "☼";
}

function makeEarthquakeUrl() {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 7);
  const date = (value) => value.toISOString().slice(0, 10);
  const params = new URLSearchParams({
    format: "geojson",
    starttime: date(start),
    endtime: date(end),
    minlatitude: "4",
    maxlatitude: "22",
    minlongitude: "116",
    maxlongitude: "127",
    orderby: "time",
    limit: "500"
  });
  return `https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

function showError(selector, message) {
  const box = $(selector);
  box.hidden = false;
  box.innerHTML = "";
  const text = document.createElement("span");
  text.textContent = message;
  const button = document.createElement("button");
  button.textContent = "Retry";
  button.addEventListener("click", loadDashboard);
  box.append(text, button);
}

function hideError(selector) {
  $(selector).hidden = true;
}

function formatDay(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-PH", { weekday: "short" });
}

function prepareCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * ratio));
  canvas.height = Math.max(1, Math.floor(rect.height * ratio));
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx: context, width: rect.width, height: rect.height };
}

function drawLineChart(canvas, labels, series) {
  const { ctx, width, height } = prepareCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const pad = { top: 15, right: 14, bottom: 30, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const all = series.flatMap((item) => item.values).filter(Number.isFinite);
  if (!all.length) return;
  const min = Math.floor(Math.min(...all) / 5) * 5 - 5;
  const max = Math.ceil(Math.max(...all) / 5) * 5 + 5;
  const x = (i) => pad.left + (labels.length < 2 ? plotW / 2 : (i / (labels.length - 1)) * plotW);
  const y = (v) => pad.top + ((max - v) / (max - min || 1)) * plotH;

  ctx.font = "10px DM Sans, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const value = min + ((max - min) * i) / 4;
    const yy = y(value);
    ctx.strokeStyle = "#edf0f5"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(width - pad.right, yy); ctx.stroke();
    ctx.fillStyle = "#8992a4"; ctx.fillText(`${Math.round(value)}°`, pad.left - 7, yy);
  }
  labels.forEach((label, i) => {
    ctx.fillStyle = "#8992a4"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(label, x(i), height - pad.bottom + 10);
  });
  series.forEach((item) => {
    ctx.strokeStyle = item.color; ctx.lineWidth = 2.8; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath();
    item.values.forEach((value, i) => {
      const px = x(i), py = y(value);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    item.values.forEach((value, i) => {
      ctx.beginPath(); ctx.arc(x(i), y(value), 3.5, 0, Math.PI * 2);
      ctx.fillStyle = item.color; ctx.fill();
    });
  });
}

function drawBarChart(canvas, labels, values) {
  const { ctx, width, height } = prepareCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const pad = { top: 15, right: 12, bottom: 30, left: 34 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = Math.max(5, Math.ceil(Math.max(...values, 0) / 5) * 5);
  ctx.font = "10px DM Sans, sans-serif";
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const val = max * i / 4, yy = pad.top + plotH - (val / max) * plotH;
    ctx.strokeStyle = "#edf0f5"; ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(width - pad.right, yy); ctx.stroke();
    ctx.fillStyle = "#8992a4"; ctx.fillText(val.toFixed(0), pad.left - 7, yy);
  }
  const slot = plotW / labels.length, barW = Math.min(38, slot * .55);
  values.forEach((value, i) => {
    const bh = (value / max) * plotH;
    const bx = pad.left + i * slot + (slot - barW) / 2;
    const by = pad.top + plotH - bh;
    ctx.fillStyle = "#7357ed";
    roundRect(ctx, bx, by, barW, Math.max(2, bh), 5); ctx.fill();
    ctx.fillStyle = "#8992a4"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(labels[i], pad.left + i * slot + slot / 2, height - pad.bottom + 10);
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r); ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawDonut(canvas, values) {
  const { ctx, width, height } = prepareCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const total = values.reduce((sum, item) => sum + item.value, 0);
  const cx = width / 2, cy = height / 2, radius = Math.min(width, height) * .39;
  if (!total) {
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#edf0f5"; ctx.lineWidth = 19; ctx.stroke(); return;
  }
  let start = -Math.PI / 2;
  values.forEach((item, index) => {
    const angle = item.value / total * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx, cy, radius, start, start + angle);
    ctx.strokeStyle = CHART_COLORS[index]; ctx.lineWidth = 19; ctx.lineCap = "butt"; ctx.stroke();
    start += angle;
  });
}

function drawScatter(canvas, points) {
  const { ctx, width, height } = prepareCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const pad = { top: 15, right: 14, bottom: 36, left: 38 };
  const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;
  const maxDepth = Math.max(50, Math.ceil(Math.max(...points.map((p) => p.depth), 0) / 50) * 50);
  const minMag = Math.min(0, ...points.map((p) => p.magnitude));
  const maxMag = Math.max(5, Math.ceil(Math.max(...points.map((p) => p.magnitude), 0)));
  const x = (v) => pad.left + (v / maxDepth) * plotW;
  const y = (v) => pad.top + ((maxMag - v) / (maxMag - minMag || 1)) * plotH;
  ctx.font = "10px DM Sans, sans-serif";
  for (let i = 0; i <= 4; i++) {
    const depth = maxDepth * i / 4, xx = x(depth);
    ctx.strokeStyle = "#edf0f5"; ctx.beginPath(); ctx.moveTo(xx, pad.top); ctx.lineTo(xx, pad.top + plotH); ctx.stroke();
    ctx.fillStyle = "#8992a4"; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(depth.toFixed(0), xx, pad.top + plotH + 8);
    const mag = minMag + (maxMag - minMag) * i / 4, yy = y(mag);
    ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(pad.left + plotW, yy); ctx.stroke();
    ctx.fillStyle = "#8992a4"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(mag.toFixed(1), pad.left - 7, yy);
  }
  points.forEach((point) => {
    ctx.beginPath(); ctx.arc(x(point.depth), y(point.magnitude), 3.4, 0, Math.PI * 2);
    ctx.fillStyle = "#7357ed"; ctx.globalAlpha = .68; ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#8992a4"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.fillText("Depth (km)", pad.left + plotW / 2, height - 2);
}

function updateWeather(data) {
  weatherData = data;
  const current = data.current;
  setText("#temperatureValue", `${Math.round(current.temperature_2m)}°C`);
  setText("#weatherSummary", weatherDescription(current.weather_code));
  setText("#humidityValue", `${current.relative_humidity_2m}%`);
  setText("#weatherIcon", weatherSymbol(current.weather_code));
  setText("#currentCondition", weatherDescription(current.weather_code));
  setText("#feelsLike", `${Math.round(current.apparent_temperature)}°C`);
  setText("#windSpeed", `${Math.round(current.wind_speed_10m)} km/h`);
  setText("#precipitation", `${current.precipitation} mm`);

  const daily = data.daily;
  const labels = daily.time.map(formatDay);
  drawLineChart($("#temperatureChart"), labels, [
    { values: daily.temperature_2m_max, color: "#7357ed" },
    { values: daily.temperature_2m_min, color: "#25b8a6" }
  ]);
  drawBarChart($("#rainChart"), labels, daily.precipitation_sum);
  $("#temperatureEmpty").hidden = true;
  $("#rainEmpty").hidden = true;
}

function magnitudeGroups(events) {
  const ranges = [
    { name: "Below 2.0", min: -Infinity, max: 2 },
    { name: "2.0–2.9", min: 2, max: 3 },
    { name: "3.0–3.9", min: 3, max: 4 },
    { name: "4.0+", min: 4, max: Infinity }
  ];
  return ranges.map((range) => ({
    ...range,
    value: events.filter((event) => event.magnitude >= range.min && event.magnitude < range.max).length
  }));
}

function updateEarthquakes(data) {
  earthquakeData = (data.features || []).map((feature) => ({
    id: feature.id,
    place: feature.properties.place || "Location unavailable",
    magnitude: Number(feature.properties.mag ?? 0),
    depth: Number(feature.geometry?.coordinates?.[2] ?? 0),
    time: feature.properties.time,
    url: feature.properties.url
  }));
  const strongest = earthquakeData.reduce((best, item) => item.magnitude > (best?.magnitude ?? -Infinity) ? item : best, null);
  setText("#quakeCount", earthquakeData.length.toLocaleString());
  setText("#strongestValue", strongest ? `M ${strongest.magnitude.toFixed(1)}` : "—");
  setText("#strongestPlace", strongest ? strongest.place : "No events returned");

  const groups = magnitudeGroups(earthquakeData);
  setText("#donutTotal", earthquakeData.length);
  drawDonut($("#magnitudeChart"), groups);
  $("#magnitudeLegend").innerHTML = groups.map((group, index) =>
    `<div><i style="background:${CHART_COLORS[index]}"></i><span>${group.name}</span><b>${group.value}</b></div>`
  ).join("");
  drawScatter($("#scatterChart"), earthquakeData.map((item) => ({ depth: Math.max(0, item.depth), magnitude: item.magnitude })));
  $("#magnitudeEmpty").hidden = earthquakeData.length > 0;
  $("#scatterEmpty").hidden = earthquakeData.length > 0;

  const latest = [...earthquakeData].sort((a, b) => b.time - a.time).slice(0, 6);
  const table = $("#quakeTable");
  if (!latest.length) {
    table.innerHTML = '<tr><td colspan="5" class="table-message">No recent events found for this region and period.</td></tr>';
    return;
  }
  table.innerHTML = latest.map((item) => {
    const date = new Date(item.time).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
    return `<tr>
      <td><span class="quake-location"><span class="quake-dot"></span>${escapeHtml(item.place)}</span></td>
      <td><span class="magnitude-pill">M ${item.magnitude.toFixed(1)}</span></td>
      <td>${item.depth.toFixed(1)} km</td>
      <td>${date}</td>
      <td><a class="external-link" href="${escapeAttribute(item.url)}" target="_blank" rel="noreferrer" aria-label="Open event details">↗</a></td>
    </tr>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function escapeAttribute(value) { return escapeHtml(value); }

async function loadDashboard() {
  const refresh = $("#refreshButton");
  refresh.disabled = true;
  refresh.querySelector(".refresh-symbol").classList.add("is-spinning");
  hideError("#weatherError"); hideError("#quakeError");

  const results = await Promise.allSettled([
    fetchJson(WEATHER_URL),
    fetchJson(makeEarthquakeUrl())
  ]);

  if (results[0].status === "fulfilled") {
    updateWeather(results[0].value);
  } else {
    showError("#weatherError", `Weather data could not be loaded: ${results[0].reason.message}`);
    $("#temperatureEmpty").textContent = "Weather forecast unavailable.";
    $("#rainEmpty").textContent = "Rainfall forecast unavailable.";
  }

  if (results[1].status === "fulfilled") {
    updateEarthquakes(results[1].value);
  } else {
    showError("#quakeError", `Earthquake data could not be loaded: ${results[1].reason.message}`);
    $("#quakeTable").innerHTML = '<tr><td colspan="5" class="table-message">Earthquake data unavailable.</td></tr>';
    $("#magnitudeEmpty").textContent = "Earthquake data unavailable.";
    $("#scatterEmpty").textContent = "Earthquake data unavailable.";
    $("#magnitudeEmpty").hidden = false; $("#scatterEmpty").hidden = false;
  }

  setText("#lastUpdated", `Updated ${new Date().toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" })}`);
  refresh.disabled = false;
  refresh.querySelector(".refresh-symbol").classList.remove("is-spinning");
}

function setupNavigation() {
  const sidebar = $("#sidebar"), backdrop = $("#mobileBackdrop");
  const open = () => { sidebar.classList.add("open"); backdrop.classList.add("visible"); };
  const close = () => { sidebar.classList.remove("open"); backdrop.classList.remove("visible"); };
  $("#openNav").addEventListener("click", open);
  $("#closeNav").addEventListener("click", close);
  backdrop.addEventListener("click", close);
  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", close));
}

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (weatherData) updateWeather(weatherData);
    if (earthquakeData.length) {
      drawDonut($("#magnitudeChart"), magnitudeGroups(earthquakeData));
      drawScatter($("#scatterChart"), earthquakeData.map((item) => ({ depth: Math.max(0, item.depth), magnitude: item.magnitude })));
    }
  }, 120);
});

$("#refreshButton").addEventListener("click", loadDashboard);
setupNavigation();
loadDashboard();
