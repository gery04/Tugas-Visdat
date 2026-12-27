import { MONTHS, SCENARIOS, parseCSV, aggregate, forecast, validate, withRange } from './data.js';

const $ = selector => document.querySelector(selector);
const fmt = value => Math.round(value).toLocaleString('id-ID');
const pct = value => (value * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';
const fullMonth = month => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(month.year, month.month - 1)));
let months = [], validation, scenario = 'base';
let trendChart, barChart, pieChart;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

const forecastBoundary = {
  id: 'forecastBoundary',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: area, scales: { x } } = chart;
    if (!area) return;
    const boundary = x.getPixelForValue(11);
    ctx.save();
    ctx.fillStyle = '#8b5cf609';
    ctx.fillRect(boundary, area.top, area.right - boundary, area.bottom - area.top);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#76618e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(boundary, area.top); ctx.lineTo(boundary, area.bottom); ctx.stroke();
    ctx.setLineDash([]); ctx.font = '10px Instrument, Arial'; ctx.textAlign = 'right'; ctx.fillStyle = '#d0bbf1';
    ctx.fillText('Batas data · Des 2012', boundary - 8, area.top - 11);
    ctx.restore();
  },
};

function chartDefaults() {
  Chart.defaults.color = '#bdb5cf';
  Chart.defaults.font.family = 'Instrument, Arial, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.animation = motion.matches ? false : { duration: 650 };
  Chart.defaults.plugins.tooltip.backgroundColor = '#eeebf8';
  Chart.defaults.plugins.tooltip.titleColor = '#1e1b4b';
  Chart.defaults.plugins.tooltip.bodyColor = '#342956';
  Chart.defaults.plugins.tooltip.padding = 12;
  Chart.defaults.plugins.tooltip.displayColors = false;
}

function axes() {
  return {
    x: { grid: { display: false }, border: { display: false }, ticks: { color: '#b7aecb', maxRotation: 0 }, title: { display: true, text: 'Bulan', color: '#b7aecb', font: { size: 11 } } },
    y: { beginAtZero: true, border: { display: false }, grid: { color: '#39314d', drawTicks: false }, ticks: { padding: 9, maxTicksLimit: 5, callback: value => `${fmt(value / 1000)} rb` }, title: { display: true, text: 'Penyewaan', color: '#b7aecb', font: { size: 11 } } },
  };
}

function renderForecast() {
  const selected = SCENARIOS[scenario];
  const predictions = withRange(forecast(months, 3, selected.factor), validation.q90);
  $('#forecast-cards').innerHTML = predictions.map((p, i) => `<article class="forecast-card"><div class="forecast-card-top"><span class="forecast-month">${fullMonth(p)}</span><span class="forecast-tag">PROYEKSI ${String(i + 1).padStart(2, '0')}</span></div><div class="forecast-number">${fmt(p.cnt)}</div><div class="forecast-unit">penyewaan · ${selected.label.toLowerCase()}</div><div class="forecast-range"><span>Rentang empiris 90%*</span><strong>${fmt(p.low)} – ${fmt(p.high)}</strong></div></article>`).join('');
  $('#forecast-table').innerHTML = predictions.map(p => `<tr><th scope="row">${fullMonth(p)}</th><td>${fmt(p.cnt)}</td><td>${fmt(p.low)}</td><td>${fmt(p.high)}</td><td>${selected.label}</td></tr>`).join('');
  $('#scenario-summary').textContent = `Skenario ${selected.label.toLowerCase()}`;
  $('#scenario-note').textContent = ` · ${fmt(predictions.reduce((a, p) => a + p.cnt, 0))} penyewaan diproyeksikan pada Q1 2013.`;
  const history = months.filter(m => m.year === 2012);
  const labels = [...history, ...predictions].map(m => `${MONTHS[m.month - 1]} ${String(m.year).slice(-2)}`);
  const pad = Array(11).fill(null);
  const anchor = history.at(-1).cnt;
  const datasets = [
    { label: 'Batas bawah', data: [...pad, anchor, ...predictions.map(p => p.low)], borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: false },
    { label: 'Rentang empiris', data: [...pad, anchor, ...predictions.map(p => p.high)], borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: '-1', backgroundColor: '#8b5cf628' },
    { label: 'Aktual', data: [...history.map(m => m.cnt), null, null, null], borderColor: '#b8afd1', backgroundColor: '#b8afd1', borderWidth: 2, pointRadius: 2.5, pointHoverRadius: 5, tension: 0.25 },
    { label: 'Proyeksi', data: [...pad, anchor, ...predictions.map(p => p.cnt)], borderColor: '#a78bfa', backgroundColor: '#bda0ff', borderWidth: 2.5, borderDash: [6, 5], pointRadius: 3.5, pointHoverRadius: 6, tension: 0.15 },
  ];
  if (trendChart) { trendChart.data = { labels, datasets }; trendChart.update(motion.matches ? 'none' : undefined); }
  else trendChart = new Chart($('#trend-chart'), { type: 'line', data: { labels, datasets }, plugins: [forecastBoundary], options: { maintainAspectRatio: false, layout: { padding: { top: 26, right: 7 } }, scales: axes(), interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { filter: item => item.datasetIndex >= 2 && !(item.dataIndex === 11 && item.datasetIndex === 3), callbacks: { label: ctx => `${ctx.dataset.label}: ${fmt(ctx.parsed.y)} penyewaan`, afterBody: items => { const index = items[0]?.dataIndex - 12; return index >= 0 ? `Rentang: ${fmt(predictions[index].low)} – ${fmt(predictions[index].high)}` : ''; } } } } } });
}

function renderActual() {
  const year = +$('#year').value;
  const selected = months.filter(m => m.year === year);
  document.querySelectorAll('.selected-year').forEach(el => el.textContent = year);
  const peak = selected.reduce((a, b) => a.cnt > b.cnt ? a : b);
  $('#bar-insight').innerHTML = `<strong>${fullMonth(peak)}</strong> mencatat puncak: <strong>${fmt(peak.cnt)} penyewaan.</strong>`;
  const barData = { labels: MONTHS, datasets: [{ label: 'Penyewaan', data: selected.map(m => m.cnt), backgroundColor: selected.map(m => m.month === peak.month ? '#bda0ff' : '#7760b4'), hoverBackgroundColor: '#cdb5ff', borderRadius: 4, maxBarThickness: 25 }] };
  if (barChart) { barChart.data = barData; barChart.update(motion.matches ? 'none' : undefined); }
  else barChart = new Chart($('#bar-chart'), { type: 'bar', data: barData, options: { maintainAspectRatio: false, scales: axes(), plugins: { tooltip: { callbacks: { label: ctx => `${fmt(ctx.parsed.y)} penyewaan` } } } } });
  const registered = selected.reduce((a, m) => a + m.registered, 0), casual = selected.reduce((a, m) => a + m.casual, 0);
  const pieData = { labels: ['Terdaftar', 'Kasual'], datasets: [{ data: [registered, casual], backgroundColor: ['#9c79ef', '#f3b85b'], borderColor: '#1b1933', borderWidth: 4, hoverOffset: motion.matches ? 0 : 5 }] };
  if (pieChart) { pieChart.data = pieData; pieChart.update(motion.matches ? 'none' : undefined); }
  else pieChart = new Chart($('#pie-chart'), { type: 'pie', data: pieData, options: { maintainAspectRatio: false, layout: { padding: 5 }, plugins: { tooltip: { callbacks: { label: ctx => `${fmt(ctx.parsed)} penyewaan (${pct(ctx.parsed / (registered + casual))})` } } } } });
  $('#pie-legend').innerHTML = [['Terdaftar', registered, ''], ['Kasual', casual, 'casual']].map(([label, value, cls]) => `<div class="legend-row"><div class="legend-name"><i class="legend-dot ${cls}"></i>${label}</div><div class="legend-value">${pct(value / (registered + casual))}<small>${fmt(value)} sewa</small></div></div>`).join('');
  $('#actual-table').innerHTML = selected.map(m => `<tr><th scope="row">${MONTHS[m.month - 1]} ${year}</th><td>${fmt(m.registered)}</td><td>${fmt(m.casual)}</td><td>${fmt(m.cnt)}</td><td>${fmt(m.cnt / m.days)}</td></tr>`).join('');
  const params = new URLSearchParams(); params.set('year', year); params.set('scenario', scenario);
  history.replaceState(null, '', `?${params}${location.hash}`);
}

function downloadCSV() {
  const year = +$('#year').value;
  const lines = ['jenis,bulan,terdaftar,kasual,total,batas_bawah,batas_atas,skenario'];
  for (const m of months.filter(m => m.year === year)) lines.push(`aktual,${m.key},${m.registered},${m.casual},${m.cnt},,,`);
  for (const p of withRange(forecast(months, 3, SCENARIOS[scenario].factor), validation.q90)) lines.push(`proyeksi,${p.key},,,${Math.round(p.cnt)},${Math.round(p.low)},${Math.round(p.high)},${SCENARIOS[scenario].label}`);
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `pedalcast-${year}-${scenario}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function load() {
  $('#error').hidden = true; $('#status').hidden = false; $('#dashboard').hidden = true;
  try {
    if (typeof Chart === 'undefined') throw new Error('Chart.js tidak tersedia.');
    const response = await fetch('data/day.csv');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseCSV(await response.text());
    months = aggregate(rows);
    if (rows.length !== 731 || months.length !== 24) throw new Error('Dataset tidak sesuai snapshot UCI.');
    validation = validate(months);
    $('#mape').textContent = pct(validation.mape);
    chartDefaults();
    // Chart.js needs a visible container to determine its initial dimensions.
    $('#dashboard').hidden = false;
    renderForecast(); renderActual();
    $('#status').hidden = true;
  } catch (error) {
    console.error('PedalCast:', error);
    for (const chart of [trendChart, barChart, pieChart]) chart?.destroy();
    trendChart = barChart = pieChart = undefined;
    $('#dashboard').hidden = true; $('#status').hidden = true; $('#error').hidden = false;
  }
}

const params = new URLSearchParams(location.search);
if (['2011', '2012'].includes(params.get('year'))) $('#year').value = params.get('year');
if (Object.hasOwn(SCENARIOS, params.get('scenario'))) scenario = params.get('scenario');
$(`input[name="scenario"][value="${scenario}"]`).checked = true;
document.querySelectorAll('input[name="scenario"]').forEach(input => input.addEventListener('change', () => { scenario = input.value; renderForecast(); renderActual(); }));
$('#year').addEventListener('change', renderActual);
$('#download').addEventListener('click', downloadCSV);
$('#retry').addEventListener('click', load);
motion.addEventListener('change', () => { Chart.defaults.animation = motion.matches ? false : { duration: 650 }; for (const chart of [trendChart, barChart, pieChart]) if (chart) { chart.options.animation = Chart.defaults.animation; chart.update('none'); } });
const sections = [...document.querySelectorAll('.nav-link')].map(link => ({ link, target: document.querySelector(link.hash) }));
function updateNav() {
  const current = [...sections].reverse().find(({ target }) => target.getBoundingClientRect().top <= 160) || sections[0];
  for (const { link } of sections) { link.classList.toggle('active', link === current.link); if (link === current.link) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current'); }
}
window.addEventListener('scroll', updateNav, { passive: true }); updateNav();
await load();
updateNav();
