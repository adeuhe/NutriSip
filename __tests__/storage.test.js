import AsyncStorage from '@react-native-async-storage/async-storage';
import { storageService } from '../src/services/storage';

describe('FASE 4: storage.js - Ketahanan Data & Korupsi AsyncStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('Memulihkan dengan aman ketika userProfile di AsyncStorage korup (JSON invalid / bukan object)', async () => {
    await AsyncStorage.setItem('@nutrisip_user_profile', '{invalid-json');
    expect(await storageService.getUserProfile()).toBeNull();

    await AsyncStorage.setItem('@nutrisip_user_profile', '"just-a-string"');
    expect(await storageService.getUserProfile()).toBeNull();

    await AsyncStorage.setItem('@nutrisip_user_profile', 'null');
    expect(await storageService.getUserProfile()).toBeNull();
  });

  test('Memulihkan dengan aman ketika scanHistory di AsyncStorage korup (null / object / JSON invalid)', async () => {
    await AsyncStorage.setItem('@nutrisip_scan_history', '{broken');
    const res1 = await storageService.getScanHistory();
    expect(Array.isArray(res1)).toBe(true);

    await AsyncStorage.setItem('@nutrisip_scan_history', 'null');
    const res2 = await storageService.getScanHistory();
    expect(Array.isArray(res2)).toBe(true);

    await AsyncStorage.setItem('@nutrisip_scan_history', '{"not":"an-array"}');
    const res3 = await storageService.getScanHistory();
    expect(Array.isArray(res3)).toBe(true);
  });

  test('Menyaring item korup (null / tanpa id) di dalam array scanHistory', async () => {
    await AsyncStorage.setItem(
      '@nutrisip_scan_history',
      JSON.stringify([null, { productName: 'Tanpa ID' }, { id: 'ok-1', productName: 'Valid' }])
    );
    const res = await storageService.getScanHistory();
    expect(Array.isArray(res)).toBe(true);
    expect(res.every(item => item && typeof item === 'object' && item.id)).toBe(true);
  });

  test('Menambahkan, menghapus, dan mengosongkan riwayat dengan benar', async () => {
    const initial = await storageService.getScanHistory();
    expect(initial).toEqual([]);

    const added = await storageService.addScanItem({ id: 'new-1', productName: 'Test Drink' });
    expect(added[0].id).toBe('new-1');

    const afterDel = await storageService.deleteScanItem('new-1');
    expect(afterDel.find(i => i.id === 'new-1')).toBeUndefined();

    const cleared = await storageService.clearScanHistory();
    expect(cleared).toEqual([]);
  });

  test('Memulai riwayat kosong dan menghapus data dummy dari semua akun', async () => {
    expect(await storageService.getScanHistory()).toEqual([]);
    expect(await storageService.getScanHistory('account-1')).toEqual([]);

    const actualScan = { id: 'drink-scan-123', productName: 'Teh Hasil Scan' };
    const legacyDummy = { id: 'sample-1', productName: 'Minuman Contoh' };
    await AsyncStorage.setItem(
      '@nutrisip_scan_history',
      JSON.stringify([legacyDummy, actualScan])
    );
    await AsyncStorage.setItem(
      '@nutrisip_scan_history_account-1',
      JSON.stringify([legacyDummy, actualScan])
    );

    expect(await storageService.getScanHistory()).toEqual([actualScan]);
    expect(await storageService.getScanHistory('account-1')).toEqual([actualScan]);
    expect(JSON.parse(await AsyncStorage.getItem('@nutrisip_scan_history'))).toEqual([actualScan]);
    expect(JSON.parse(await AsyncStorage.getItem('@nutrisip_scan_history_account-1'))).toEqual([actualScan]);
  });

  test('Menolak profil atau item riwayat tidak valid dan menyimpan dark mode + clearAllData', async () => {
    expect(await storageService.saveUserProfile(null)).toBe(false);
    expect(await storageService.saveUserProfile('invalid')).toBe(false);
    expect(await storageService.saveUserProfile({ name: 'Budi', isConfigured: true })).toBe(true);

    expect(await storageService.getDarkMode()).toBe(false);
    await storageService.saveDarkMode(true);
    expect(await storageService.getDarkMode()).toBe(true);

    const before = await storageService.getScanHistory();
    const afterInvalid = await storageService.addScanItem(null);
    expect(afterInvalid.length).toBe(before.length);

    expect(await storageService.clearAllData()).toBe(true);
    expect(await storageService.getUserProfile()).toBeNull();
    expect(await storageService.getDarkMode()).toBe(false);

    await storageService.saveUserProfile({ name: 'Test', isConfigured: true });
    expect(await storageService.clearUserProfile()).toBe(true);
    expect(await storageService.getUserProfile()).toBeNull();
  });

  test('Menangani kegagalan AsyncStorage (storage penuh / error) dengan aman tanpa crash', async () => {
    const origSet = AsyncStorage.setItem;
    const origRemove = AsyncStorage.removeItem;
    const origGet = AsyncStorage.getItem;

    AsyncStorage.setItem = jest.fn(async () => {
      throw new Error('Disk full');
    });
    AsyncStorage.removeItem = jest.fn(async () => {
      throw new Error('Remove error');
    });
    AsyncStorage.getItem = jest.fn(async () => {
      throw new Error('Read error');
    });

    expect(await storageService.saveUserProfile({ name: 'Budi' })).toBe(false);
    expect(await storageService.clearUserProfile()).toBe(false);
    expect(await storageService.getDarkMode()).toBe(false);
    expect(await storageService.saveDarkMode(true)).toBe(false);
    expect(await storageService.addScanItem({ id: 'x' })).toEqual([]);
    expect(await storageService.deleteScanItem('x')).toEqual([]);
    expect(await storageService.clearScanHistory()).toEqual([]);
    expect(await storageService.clearAllData()).toBe(false);

    AsyncStorage.setItem = origSet;
    AsyncStorage.removeItem = origRemove;
    AsyncStorage.getItem = origGet;
  });
});
