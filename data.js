export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const SCENARIOS = { conservative: { label: 'Konservatif', factor: 0.9 }, base: { label: 'Dasar', factor: 1 }, optimistic: { label: 'Optimistis', factor: 1.1 } };

export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const fields = lines.shift().split(',');
  if (!['dteday', 'cnt', 'casual', 'registered'].every(key => fields.includes(key))) throw new Error('Kolom dataset tidak lengkap.');
  const rows = lines.map(line => Object.fromEntries(line.split(',').map((value, i) => [fields[i], fields[i] === 'dteday' ? value : Number(value)])));
  if (rows.some(r => !/^\d{4}-\d{2}-\d{2}$/.test(r.dteday) || !Number.isFinite(r.cnt) || r.cnt < 0 || r.casual + r.registered !== r.cnt)) throw new Error('Dataset mengandung nilai tidak valid.');
  return rows;
}

export function aggregate(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.dteday.slice(0, 7);
    if (!groups.has(key)) groups.set(key, { key, year: +key.slice(0, 4), month: +key.slice(5), cnt: 0, casual: 0, registered: 0, days: 0 });
    const group = groups.get(key);
    for (const field of ['cnt', 'casual', 'registered']) group[field] += row[field];
    group.days++;
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

// Seasonal baseline: same month last year, scaled by the last 3 months' YoY growth.
// All parameters are calculated strictly before the forecast origin.
export function forecast(months, count = 3, factor = 1) {
  if (months.length < 15 || count > 12) throw new Error('Model membutuhkan minimal 15 bulan dan horizon maksimal 12 bulan.');
  const sum = values => values.reduce((a, b) => a + b.cnt, 0);
  const growth = sum(months.slice(-3)) / sum(months.slice(-15, -12));
  const last = months.at(-1);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(last.year, last.month + i, 1));
    return { key: date.toISOString().slice(0, 7), year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, cnt: months[months.length - 12 + i].cnt * growth * factor };
  });
}

export function validate(months) {
  const errors = [];
  for (let i = 15; i < months.length; i++) {
    const predicted = forecast(months.slice(0, i), 1)[0].cnt;
    errors.push(Math.abs(months[i].cnt - predicted) / months[i].cnt);
  }
  if (!errors.length) throw new Error('Data validasi belum cukup.');
  const sorted = [...errors].sort((a, b) => a - b);
  return { mape: errors.reduce((a, b) => a + b, 0) / errors.length, q90: sorted[Math.ceil(0.9 * sorted.length) - 1], count: errors.length };
}

export function withRange(predictions, q90) {
  return predictions.map(p => ({ ...p, low: Math.max(0, p.cnt * (1 - q90)), high: p.cnt * (1 + q90) }));
}
