import { ownerKartelaEnabled } from './owner-kartela-flag';

describe('ownerKartelaEnabled', () => {
  const before = process.env.OWNER_KARTELA;
  afterEach(() => {
    if (before === undefined) delete process.env.OWNER_KARTELA;
    else process.env.OWNER_KARTELA = before;
  });

  it('is off by default', () => {
    delete process.env.OWNER_KARTELA;
    expect(ownerKartelaEnabled()).toBe(false);
  });

  it.each(['1', 'true', 'ON', ' yes '])('is on for %p', (value) => {
    process.env.OWNER_KARTELA = value;
    expect(ownerKartelaEnabled()).toBe(true);
  });

  it.each(['0', 'false', 'off', ''])('is off for %p', (value) => {
    process.env.OWNER_KARTELA = value;
    expect(ownerKartelaEnabled()).toBe(false);
  });
});
