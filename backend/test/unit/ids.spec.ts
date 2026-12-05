import { newReference, newSecret, normalizeCode, normalizeReference } from '../../src/common/ids';

describe('ids (FR-REP-040)', () => {
  it('reference looks like BE-XXXX-XXXX and is not sequential', () => {
    const refs = new Set(Array.from({ length: 200 }, () => newReference()));
    expect(refs.size).toBe(200);
    for (const r of refs) expect(r).toMatch(/^BE-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  });

  it('secret has 20 chars (100 bits >= 80)', () => {
    const s = newSecret();
    expect(normalizeCode(s)).toHaveLength(20);
    expect(s).toMatch(/^([0-9A-Z]{5}-){3}[0-9A-Z]{5}$/);
  });

  it('normalises user input', () => {
    expect(normalizeReference('be 7k2m 4q9x')).toBe('BE-7K2M-4Q9X');
    expect(normalizeCode(' ab-12 cd ')).toBe('AB12CD');
  });
});
