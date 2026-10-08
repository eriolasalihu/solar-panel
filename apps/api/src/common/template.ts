// Fills {{placeholders}} in a template. Unknown placeholders are left as-is
// so a missing value is visible instead of silently disappearing.
export const fillTemplate = (
  text: string,
  values: Record<string, string | number | null | undefined>,
) =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined || value === null || value === ''
      ? match
      : String(value);
  });

/** Placeholders a template can use, with what they mean (shown in the UI). */
export const TEMPLATE_FIELDS: Record<string, string> = {
  companyName: 'Emri i kompanisë suaj',
  today: 'Data e sotme',
  dealTitle: 'Titulli i projektit',
  partnerName: 'Emri i partnerit (klientit)',
  location: 'Vendndodhja e projektit',
  capacityKw: 'Madhësia e sistemit në kW',
  valueEur: 'Vlera e projektit',
  phase: 'Faza aktuale',
  ownerName: 'Përgjegjësi i projektit',
  senderName: 'Ju (personi që dërgon)',
  waitingFor: 'Kë po presim',
  detail: 'Çfarë po presim',
  since: 'Në pritje që nga (data)',
  daysWaiting: 'Ditë në pritje',
};
