import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseCSV, aggregate, forecast, validate, withRange } from '../data.js';
const rows = parseCSV(await readFile(new URL('../data/day.csv', import.meta.url), 'utf8'));
const months = aggregate(rows);
test('Snapshot UCI memiliki 731 hari unik dan 24 bulan berurutan', () => {
  assert.equal(rows.length, 731); assert.equal(new Set(rows.map(r => r.dteday)).size, 731);
  assert.equal(months.length, 24); assert.equal(months[0].key, '2011-01'); assert.equal(months.at(-1).key, '2012-12');
  assert.equal(months.reduce((sum, m) => sum + m.cnt, 0), 3292679);
});
test('Agregasi bulanan dan pie mempertahankan total sumber', () => {
  for (const year of [2011, 2012]) {
    const selected = months.filter(m => m.year === year);
    const total = selected.reduce((sum, m) => sum + m.cnt, 0);
    assert.equal(total, rows.filter(r => r.dteday.startsWith(String(year))).reduce((sum, r) => sum + r.cnt, 0));
    assert.equal(total, selected.reduce((sum, m) => sum + m.casual + m.registered, 0));
    assert.equal(selected.reduce((sum, m) => sum + m.days, 0), year === 2012 ? 366 : 365);
  }
});
test('Model mengikuti rumus musiman dan skenario tanpa mengubah data', () => {
  const baseline = forecast(months);
  assert.deepEqual(baseline.map(p => p.key), ['2013-01', '2013-02', '2013-03']);
  const expected = months[12].cnt * months.slice(-3).reduce((s, m) => s + m.cnt, 0) / months.slice(-15, -12).reduce((s, m) => s + m.cnt, 0);
  assert.ok(Math.abs(baseline[0].cnt - expected) < 1e-8);
  assert.equal(forecast(months, 3, 1.1)[0].cnt, baseline[0].cnt * 1.1);
  assert.equal(months.length, 24);
});
test('Validasi rolling memakai hanya masa lalu dan 9 observasi terpisah', () => {
  const manual = months.slice(15).map((m, i) => Math.abs(m.cnt - forecast(months.slice(0, i + 15), 1)[0].cnt) / m.cnt);
  const stats = validate(months);
  assert.equal(stats.count, 9); assert.equal(stats.mape, manual.reduce((a, b) => a + b, 0) / 9);
  assert.equal(stats.q90, Math.max(...manual));
  for (const p of withRange(forecast(months), stats.q90)) assert.ok(p.low >= 0 && p.low <= p.cnt && p.cnt <= p.high);
});
test('Parser menolak total tidak konsisten dan kolom hilang', () => {
  assert.throws(() => parseCSV('dteday,cnt,casual,registered\n2012-01-01,10,8,9'));
  assert.throws(() => parseCSV('month,value\nJan,10'));
});
