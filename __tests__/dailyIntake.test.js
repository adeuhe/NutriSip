import {
  getLocalDateKey,
  getItemSugarGrams,
  groupHistoryByDay,
  getDailyTotals,
  formatDayHeaderLabel,
} from '../src/services/dailyIntake';

describe('dailyIntake.js - Perhitungan gula harian & pengelompokan lokal', () => {
  test('getLocalDateKey menggunakan tanggal lokal perangkat (kasus 2026-12-15T18:30:00Z pada UTC+7 -> 2026-12-16)', () => {
    const utcIso = '2026-12-15T18:30:00Z';
    const utcMs = Date.parse(utcIso);
    const utcPlus7 = new Date(utcMs + 7 * 3600 * 1000);

    const spyYear = jest.spyOn(Date.prototype, 'getFullYear').mockImplementation(function () {
      return this.getTime() === utcMs ? utcPlus7.getUTCFullYear() : Date.prototype.getUTCFullYear.call(this);
    });
    const spyMonth = jest.spyOn(Date.prototype, 'getMonth').mockImplementation(function () {
      return this.getTime() === utcMs ? utcPlus7.getUTCMonth() : Date.prototype.getUTCMonth.call(this);
    });
    const spyDate = jest.spyOn(Date.prototype, 'getDate').mockImplementation(function () {
      return this.getTime() === utcMs ? utcPlus7.getUTCDate() : Date.prototype.getUTCDate.call(this);
    });

    try {
      expect(getLocalDateKey(utcIso)).toBe('2026-12-16');
    } finally {
      spyYear.mockRestore();
      spyMonth.mockRestore();
      spyDate.mockRestore();
    }

    expect(getLocalDateKey(null)).toBeNull();
    expect(getLocalDateKey('invalid-date')).toBeNull();
  });

  test('getItemSugarGrams memprioritaskan totalPackageSugar, fallback ke packageSize/servingSize, dan aman dari nilai invalid', () => {
    expect(getItemSugarGrams({ totalPackageSugar: 33, sugar: 9.2, servingSize: 240, packageSize: 360 })).toBe(33);
    expect(getItemSugarGrams({ sugar: 10, servingSize: 240, packageSize: 360 })).toBe(36);
    expect(getItemSugarGrams({ sugar: 8, servingSize: 250 })).toBe(20);
    expect(getItemSugarGrams({ sugar: 5 })).toBe(5);
    expect(getItemSugarGrams({ totalPackageSugar: -10 })).toBe(0);
    expect(getItemSugarGrams({ sugar: NaN, servingSize: -50 })).toBe(0);
    expect(getItemSugarGrams(null)).toBe(0);
  });

  test('groupHistoryByDay mengurutkan hari terbaru -> terlama dan item di dalam hari terbaru -> terlama', () => {
    const refDay1 = new Date(2026, 11, 15, 9, 0, 0).toISOString();
    const refDay1Later = new Date(2026, 11, 15, 14, 0, 0).toISOString();
    const refDay2 = new Date(2026, 11, 14, 11, 0, 0).toISOString();

    const groups = groupHistoryByDay(
      [
        { id: 'old-day', timestamp: refDay2, totalPackageSugar: 8 },
        { id: 'today-am', timestamp: refDay1, totalPackageSugar: 5 },
        { id: 'today-pm', timestamp: refDay1Later, totalPackageSugar: 15 },
        { id: 'bad-ts', timestamp: 'not-a-date', totalPackageSugar: 99 },
      ],
      50
    );

    expect(groups).toHaveLength(2);
    expect(groups[0].dateKey).toBe('2026-12-15');
    expect(groups[0].totalSugar).toBe(20);
    expect(groups[0].percentOfLimit).toBe(40);
    expect(groups[0].items.map(i => i.id)).toEqual(['today-pm', 'today-am']);

    expect(groups[1].dateKey).toBe('2026-12-14');
    expect(groups[1].totalSugar).toBe(8);
    expect(groups[1].percentOfLimit).toBe(16);
  });

  test('groupHistoryByDay menangani riwayat kosong', () => {
    expect(groupHistoryByDay([], 50)).toEqual([]);
    expect(groupHistoryByDay(null, 50)).toEqual([]);
  });

  test('getDailyTotals mengembalikan tepat N hari termasuk hari tanpa data bernilai 0', () => {
    const ref = new Date(2026, 11, 16, 12, 0, 0);
    const history = [
      { id: '1', timestamp: new Date(2026, 11, 16, 8, 0, 0).toISOString(), totalPackageSugar: 12 },
      { id: '2', timestamp: new Date(2026, 11, 14, 10, 0, 0).toISOString(), totalPackageSugar: 25 },
    ];

    const totals = getDailyTotals(history, 7, ref);
    expect(totals).toHaveLength(7);
    expect(totals[6].dateKey).toBe('2026-12-16');
    expect(totals[6].isToday).toBe(true);
    expect(totals[6].totalSugar).toBe(12);

    expect(totals[5].dateKey).toBe('2026-12-15');
    expect(totals[5].totalSugar).toBe(0);

    expect(totals[4].dateKey).toBe('2026-12-14');
    expect(totals[4].totalSugar).toBe(25);
  });

  test('formatDayHeaderLabel menghasilkan Hari ini, Kemarin, dan format Indonesia', () => {
    const ref = new Date(2026, 11, 16, 10, 0, 0);
    expect(formatDayHeaderLabel('2026-12-16', ref)).toBe('Hari ini');
    expect(formatDayHeaderLabel('2026-12-15', ref)).toBe('Kemarin');
    expect(formatDayHeaderLabel('2026-12-14', ref)).toBe('Senin, 14 Des 2026');
  });
});
