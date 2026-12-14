import { describe, expect, it } from 'vitest';
import { editDistance, stem, toWords, typoDistance } from './searchText';

describe('toWords', () => {
  it('splits on anything that is not a letter or number, and remembers where each word was', () => {
    const text = "PayPal’s sign-in — 2 cafés";
    const words = toWords(text);
    expect(words.map((word) => word.text)).toEqual(['paypal', 'sign', 'in', '2', 'cafes']);
    expect(words.map((word) => text.slice(word.start, word.end))).toEqual(['PayPal’s', 'sign', 'in', '2', 'cafés']);
  });

  it('reads Hebrew and Arabic', () => {
    expect(toWords('שלום مرحبا').map((word) => word.text)).toEqual(['שלום', 'مرحبا']);
  });
});

describe('stem', () => {
  it.each([
    ['release releases released releasing'],
    ['deploy deploys deployed deploying deployment deployments'],
    ['payment payments'],
    ['pay pays paid paying'],
    ['migrate migrated migrating migration migrations'],
    ['translate translated translation translations'],
    ['connect connected connection connections'],
    ['implement implemented implementation'],
    ['verify verified verifies verification'],
    ['stop stopped stopping'],
    ['use used uses using'],
    ['crash crashes crashed'],
    ['try tries tried'],
    ['build builds built building'],
    ['company companies'],
    ['format formats formatted'],
    ['make makes made making'],
    ['code codes coded coding'],
    ['add adds added adding'],
    ['site sites'],
    ['copy copies copied copying'],
    ['closes close closed closing'],
  ])('gives %s one form', (forms) => {
    expect(new Set(forms.split(' ').map(stem)).size).toBe(1);
  });

  it.each([
    ['server', 'serve'],
    ['evening', 'even'],
    ['setting', 'set'],
    ['string', 'str'],
    ['status', 'statu'],
    ['news', 'new'],
    ['format', 'form'],
    ['site', 'sit'],
    ['care', 'car'],
    ['production', 'products'],
    ['supplier', 'support'],
  ])('keeps %s apart from %s', (a, b) => {
    expect(stem(a)).not.toBe(stem(b));
  });

  it('leaves short words, numbers and other alphabets as they are', () => {
    expect(['ci', 'is', 'v2', 'app001', 'שלום'].map(stem)).toEqual(['ci', 'is', 'v2', 'app001', 'שלום']);
  });
});

describe('editDistance', () => {
  it('counts a swap of two neighbours as one mistake', () => {
    expect(editDistance('kindel', 'kindle')).toBe(1);
  });

  it('counts added, dropped and replaced letters', () => {
    expect([editDistance('paypall', 'paypal'), editDistance('amzon', 'amazon'), editDistance('shup', 'shop'), editDistance('shop', 'shop')]).toEqual([1, 1, 1, 0]);
    expect(editDistance('', 'shop')).toBe(4);
  });
});

describe('typoDistance', () => {
  it.each([
    ['kindel', 'kindle'],
    ['amzon', 'amazon'],
    ['paypall', 'paypal'],
    ['approvel', 'approval'],
    ['storfornt', 'storefront'],
  ])('takes %s for %s', (typed, word) => {
    expect(typoDistance(typed, word)).not.toBeNull();
  });

  it.each([
    ['hiring', 'hiding'],
    ['lag', 'log'],
    ['refund', 'found'],
    ['invoice', 'invoke'],
  ])('takes %s for a word of its own, not for %s', (typed, word) => {
    expect(typoDistance(typed, word)).toBeNull();
  });
});
