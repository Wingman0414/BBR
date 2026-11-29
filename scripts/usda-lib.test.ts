import { buildFoods, parseCsv } from './usda-lib.mjs';

describe('USDA import', () => {
  it('parses quoted CSV', () => {
    expect(parseCsv('a,b\r\n"x, ""y""",2\n')).toEqual([['a', 'b'], ['x, "y"', '2']]);
  });

  it('builds compact rows per 100 g with portions, skipping foods without core macros', () => {
    const rows = buildFoods({
      food: 'fdc_id,data_type,description\n"1","sr_legacy_food","Bananas, raw"\n"2","sr_legacy_food","Mystery"\n',
      foodNutrient: 'id,fdc_id,nutrient_id,amount\n1,1,1008,89\n2,1,1003,1.09\n3,1,1005,22.84\n4,1,1004,0.33\n5,1,1079,2.6\n6,2,1008,10\n7,1,1092,358\n8,1,1162,8.7\n',
      foodPortion: 'id,fdc_id,seq_num,amount,measure_unit_id,portion_description,modifier,gram_weight\n1,1,1,1,9999,,"medium (7"" to 7-7/8"" long)",118\n2,1,2,1,1000,,"sliced",150\n',
      measureUnit: 'id,name\n1000,cup\n9999,undetermined\n',
    });
    expect(rows).toEqual([[1, 'Bananas, raw', 89, 1.1, 22.8, 0.3, 2.6, null, null, null, [['1 medium (7" to 7-7/8" long)', 118], ['1 cup sliced', 150]], 358, null, null, null, null, null, 8.7, null, null, null, null, null]]);
  });
});
