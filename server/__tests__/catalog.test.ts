import { describe, it, expect } from 'vitest';
import {
  matchCatalogItem,
  validateQuantity,
  OFFICIAL_CATALOG,
} from '../catalog';

describe('matchCatalogItem', () => {
  it('matches an exact official name', () => {
    const result = matchCatalogItem('سمن 55 جم');
    expect(result.matched).toBe(true);
    expect(result.catalogItem?.piecesPerCarton).toBe(36);
  });

  it('matches سمن 350 جم', () => {
    const result = matchCatalogItem('سمن 350 جم');
    expect(result.matched).toBe(true);
    expect(result.catalogItem?.piecesPerCarton).toBe(12);
  });

  it('matches زيت ذرة 700 مللي', () => {
    const result = matchCatalogItem('زيت ذرة 700 مللي');
    expect(result.matched).toBe(true);
    expect(result.catalogItem?.piecesPerCarton).toBe(6);
  });

  it('matches with slight variation (extra spaces)', () => {
    const result = matchCatalogItem('  سمن  55  جم  ');
    expect(result.matched).toBe(true);
  });

  it('rejects an unknown product', () => {
    const result = matchCatalogItem('حليب طازج 1 لتر');
    expect(result.matched).toBe(false);
    expect(result.warning).toBeTruthy();
  });

  it('rejects an empty name', () => {
    const result = matchCatalogItem('');
    expect(result.matched).toBe(false);
    expect(result.warning).toBeTruthy();
  });

  it('rejects a completely unrelated name', () => {
    const result = matchCatalogItem('أرز بسمتي 5 كجم');
    expect(result.matched).toBe(false);
    expect(result.warning).toContain('غير موجود');
  });

  it('matches زيت الممتاز 4.5 لتر', () => {
    const result = matchCatalogItem('زيت الممتاز 4.5 لتر');
    expect(result.matched).toBe(true);
    expect(result.catalogItem?.isNew).toBe(true);
    expect(result.catalogItem?.piecesPerCarton).toBe(4);
  });

  it('every catalog item matches itself', () => {
    for (const item of OFFICIAL_CATALOG) {
      const result = matchCatalogItem(item.name);
      expect(result.matched, `Expected "${item.name}" to match`).toBe(true);
    }
  });
});

describe('validateQuantity', () => {
  it('accepts a valid integer', () => {
    const result = validateQuantity(5);
    expect(result.value).toBe(5);
    expect(result.warning).toBeUndefined();
  });

  it('accepts zero', () => {
    const result = validateQuantity(0);
    expect(result.value).toBe(0);
    expect(result.warning).toBeUndefined();
  });

  it('rejects a decimal like 18.0055', () => {
    const result = validateQuantity(18.0055);
    expect(result.value).toBeUndefined();
    expect(result.warning).toBeTruthy();
    expect(result.warning).toContain('عشرية');
  });

  it('rejects NaN', () => {
    const result = validateQuantity(NaN);
    expect(result.value).toBeUndefined();
    expect(result.warning).toBeTruthy();
  });

  it('rejects Infinity', () => {
    const result = validateQuantity(Infinity);
    expect(result.value).toBeUndefined();
    expect(result.warning).toBeTruthy();
  });

  it('rejects a negative quantity', () => {
    const result = validateQuantity(-3);
    expect(result.value).toBeUndefined();
    expect(result.warning).toBeTruthy();
    expect(result.warning).toContain('سالبة');
  });
});
