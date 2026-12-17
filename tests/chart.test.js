import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineChart } from '../js/chart.js';

const tagsIn = (svg) => [...svg.matchAll(/<text class="tag" x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)]
  .map((m) => ({ x: Number(m[1]), y: Number(m[2]), text: m[3] }));

const week = (value, tag, key = false) => ({ value, label: 'x', tag, key });

test('every point carries its number when there is room', () => {
  const points = [week(100, '6'), week(100, '7'), week(100, '8'), week(105, '6'), week(105, '7')];
  const { svg } = lineChart(points, { width: 340 });
  assert.deepEqual(tagsIn(svg).map((t) => t.text), ['6', '7', '8', '6', '7']);
});

test('when the points are crowded only the key ones keep their number', () => {
  const points = Array.from({ length: 40 }, (_, i) => week(100 + i, String(i), i === 0 || i === 20 || i === 39));
  const { svg } = lineChart(points, { width: 340 });
  assert.deepEqual(tagsIn(svg).map((t) => t.text), ['0', '20', '39']);
});

test('the number over the highest point stays inside the chart', () => {
  const { svg } = lineChart([week(100, '6'), week(140, '9')], { width: 340 });
  for (const tag of tagsIn(svg)) assert.ok(tag.y >= 12, `número en y=${tag.y}`);
});

test('a chart with numbers has one that follows the touched point', () => {
  const { svg, tagYs } = lineChart([week(100, '6'), week(105, '7')], { width: 340 });
  assert.match(svg, /class="focus-tag"/);
  assert.equal(tagYs.length, 2);
});

test('a chart without numbers draws none', () => {
  const { svg } = lineChart([{ value: 100, label: 'a' }, { value: 110, label: 'b' }], { width: 340 });
  assert.equal(tagsIn(svg).length, 0);
  assert.doesNotMatch(svg, /focus-tag/);
});
