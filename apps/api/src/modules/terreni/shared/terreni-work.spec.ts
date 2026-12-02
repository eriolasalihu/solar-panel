import { reportWorkPhrases, stepTag, workPhrases } from './terreni-progress';

describe('the work in a few words (canvas p. 1, 4, 7)', () => {
  it('finds the word that tells siblings apart', () => {
    expect(stepTag('Lidhjet e kabllove AC në inverterë')).toBe('AC');
    expect(stepTag('Shtrirja e kabllove DC me gypa mbrojtës')).toBe('DC');
    expect(stepTag('Montimi i X-ave të gjatë')).toBeNull();
    expect(stepTag('Montimi i Beams')).toBeNull();
    expect(stepTag(null)).toBeNull();
  });

  it('shares the unit between AC and DC', () => {
    expect(
      workPhrases([
        {
          qty: 3,
          unit: 'inverterë',
          title: 'Lidhjet e kabllove AC në inverterë',
          nr: '8.10.1',
        },
        {
          qty: 3,
          unit: 'inverterë',
          title: 'Lidhjet e kabllove DC në inverterë',
          nr: '8.10.2',
        },
      ]),
    ).toEqual(['+3 AC · +3 DC inverterë']);
  });

  it('one line per unit, and the nr only when two read alike', () => {
    expect(
      workPhrases([
        { qty: 28, unit: 'pila', title: 'Ngulitja e pilave', nr: '8.3.1' },
        { qty: 4, unit: 'tabela', title: 'Montimi i Beams', nr: '8.3.2' },
      ]),
    ).toEqual(['+28 pila', '+4 tabela']);
    expect(
      workPhrases([
        { qty: 4, unit: 'tabela', title: 'Montimi i Beams', nr: '8.3.2' },
        { qty: 2, unit: 'tabela', title: 'Montimi i purlinave', nr: '8.3.3' },
      ]),
    ).toEqual(['+4 tabela (8.3.2)', '+2 tabela (8.3.3)']);
    expect(
      workPhrases([
        { qty: 37.5, unit: 'm', title: 'Shtrirja e kabllove AC', nr: '8.7.3' },
      ]),
    ).toEqual(['+37,5 m AC']);
  });

  it('keeps ✓ steps and roof places as they were written', () => {
    expect(
      reportWorkPhrases([
        {
          label: '✓ 8.10.3',
          stepTitle: 'Kontrolli',
          unitCode: null,
          qtyDelta: 0,
        },
        {
          label: '+114 U-profila · 7.2.1 · Fusha B',
          stepTitle: 'Montimi i U-Profilave',
          unitCode: 'U-profila',
          qtyDelta: 114,
          fieldLabel: 'B',
        },
        {
          label: '+104 panele',
          stepTitle: null,
          unitCode: 'panele',
          qtyDelta: 104,
        },
      ]),
    ).toEqual(['✓ 8.10.3', '+114 U-profila · 7.2.1 · Fusha B', '+104 panele']);
  });
});
