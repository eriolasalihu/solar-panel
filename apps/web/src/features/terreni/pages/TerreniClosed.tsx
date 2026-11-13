import { IconLock } from '@tabler/icons-react';
import { EmptyState } from '@/components/common';

/** Level NONE (finance, sales…): the module is not theirs. */
const TerreniClosed = () => (
  <EmptyState icon={IconLock} title='Terreni nuk është i hapur për ju.'>
    Fazat e punës në tokë i shohin inxhinierët, logjistika dhe pronarët. Nëse ju
    duhet, kërkoni një rol Terreni nga administratori te Përdoruesit.
  </EmptyState>
);

export default TerreniClosed;
