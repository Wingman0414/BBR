#!/usr/bin/env node
/**
 * Downloads USDA FoodData Central SR Legacy (public domain) and writes
 * public/data/usda-foods.json. Run in CI (GitHub Actions) or anywhere with
 * internet access:  node scripts/build-usda-foods.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildFoods } from './usda-lib.mjs';

const URL = process.env.USDA_SR_URL ?? 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip';
const dir = mkdtempSync(join(tmpdir(), 'usda-'));
const zip = join(dir, 'sr.zip');

console.log(`Downloading ${URL}`);
const res = await fetch(URL);
if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
execFileSync('unzip', ['-q', '-o', zip, '-d', dir]);

/** Finds a CSV anywhere in the extracted tree. */
function find(name) {
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) stack.push(p);
      else if (e === name) return readFileSync(p, 'utf8');
    }
  }
  throw new Error(`${name} not found in download`);
}

const rows = buildFoods({
  food: find('food.csv'),
  foodNutrient: find('food_nutrient.csv'),
  foodPortion: find('food_portion.csv'),
  measureUnit: find('measure_unit.csv'),
});
mkdirSync('public/data', { recursive: true });
const out = {
  source: 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central: SR Legacy, 2018. fdc.nal.usda.gov. Public domain (CC0 1.0).',
  url: URL,
  builtAt: new Date().toISOString(),
  fields: ['fdcId', 'name', 'kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sugarG', 'satFatG', 'sodiumMg', 'portions'],
  per: '100 g',
  foods: rows,
};
writeFileSync('public/data/usda-foods.json', JSON.stringify(out));
console.log(`Wrote ${rows.length} foods`);
