/**
 * Kamus Acuan Label Informasi Nilai Gizi (BPOM Indonesia / Codex / EN)
 * Data murni (bukan logika) yang dipakai oleh parser lokal dan prompt OCR.
 */

export const TARGET_FIELDS = {
  sugar: {
    labelId: 'Gula',
    synonyms: [
      'gula total',
      'total gula',
      'total sugars',
      'total sugar',
      'added sugars',
      'gula tambahan',
      'gula cair',
      'sugars',
      'sugar',
      'gula',
    ],
    validUnits: ['g', 'mg'],
    defaultUnit: 'g',
    range: { min: 0, max: 200, allowZero: true },
  },
  sodium: {
    labelId: 'Natrium',
    synonyms: [
      'garam natrium',
      'natrium garam',
      'salt sodium',
      'sodium salt',
      'natrium',
      'sodium',
      'garam',
      'salt',
    ],
    validUnits: ['mg', 'g'],
    defaultUnit: 'mg',
    range: { min: 0, max: 10000, allowZero: true },
  },
  fat: {
    labelId: 'Lemak Total',
    synonyms: [
      'lemak total',
      'total lemak',
      'total fat',
      'total fats',
      'lemak',
      'fat',
    ],
    validUnits: ['g', 'mg'],
    defaultUnit: 'g',
    range: { min: 0, max: 100, allowZero: true },
  },
  servingSize: {
    labelId: 'Takaran Saji',
    synonyms: [
      'takaran saji',
      'ukuran saji',
      'serving size',
      'per serving',
    ],
    validUnits: ['ml', 'l', 'cl', 'fl oz'],
    defaultUnit: 'ml',
    range: { min: 10, max: 5000, allowZero: false },
  },
  servingsPerContainer: {
    labelId: 'Sajian per Kemasan',
    synonyms: [
      'jumlah sajian per kemasan',
      'sajian per kemasan',
      'serving per kemasan',
      'servings per container',
      'serving per container',
      'servings per pack',
      'servings per bottle',
      'servings per can',
      'servings per pouch',
    ],
    validUnits: [],
    defaultUnit: null,
    range: { min: 0, max: 1000, allowZero: false },
  },
};

/**
 * Baris pengecoh yang TIDAK BOLEH dipetakan ke field target.
 */
export const NON_TARGET_LABELS = [
  'asam lemak jenuh',
  'lemak jenuh',
  'saturated fat',
  'sat fat',
  'lemak trans',
  'trans fat',
  'lemak tak jenuh',
  'unsaturated fat',
  'kolesterol',
  'cholesterol',
  'karbohidrat total',
  'total carbohydrate',
  'total carbohydrates',
  'karbohidrat',
  'carbohydrate',
  'serat pangan',
  'dietary fiber',
  'fiber',
  'protein',
  'energi total',
  'energi',
  'energy',
  'kalori',
  'calories',
  'vitamin',
  'kalsium',
  'calcium',
  'zat besi',
  'iron',
];

export const COLUMN_HEADERS = {
  perServing: [
    'per sajian',
    'per serving',
    'per takaran saji',
    'jumlah per sajian',
    'amount per serving',
    'per kemasan',
    'per pack',
    'per botol',
  ],
  per100: [
    'per 100 ml',
    'per 100ml',
    '/100ml',
    '/ 100 ml',
    'per 100 g',
    'per 100g',
  ],
  percentDaily: [
    '% akg',
    '%akg',
    '% dv',
    '%dv',
    '% daily value',
    '% nilai harian',
    'akg',
  ],
};

export const HOUSEHOLD_CONTAINER_WORDS = [
  'botol',
  'gelas',
  'kaleng',
  'kotak',
  'sachet',
  'pouch',
  'cup',
  'sajian',
  'serving',
  'pack',
  'can',
  'bottle',
  'glass',
  'box',
  'bungkus',
];

export const EXTRA_NUTRIENT_SYNONYMS = {
  saturatedFat: ['asam lemak jenuh', 'lemak jenuh', 'saturated fat', 'sat fat'],
  carbs: ['karbohidrat total', 'total carbohydrate', 'total carbohydrates', 'karbohidrat', 'carbohydrate'],
  protein: ['protein'],
  energy: ['energi total', 'energi', 'energy', 'kalori', 'calories'],
};

export const INSIGNIFICANT_TOKENS = ['tr', 'trace', 'tidak signifikan', 'neg', 'nil', '-'];

export const PROMPT_REFERENCE_SUMMARY = [
  `Takaran saji: ${TARGET_FIELDS.servingSize.synonyms.join(', ')}`,
  `Sajian per kemasan: ${TARGET_FIELDS.servingsPerContainer.synonyms.join(', ')}`,
  `Gula: ${TARGET_FIELDS.sugar.synonyms.join(', ')}`,
  `Natrium: ${TARGET_FIELDS.sodium.synonyms.join(', ')}`,
  `Lemak total: ${TARGET_FIELDS.fat.synonyms.join(', ')}`,
  `Baris lain (salin apa adanya, jangan digabung ke field lain): ${NON_TARGET_LABELS.slice(0, 10).join(', ')}`,
].join('\n');
