import {
  Checkbox,
  NumberInput,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useEffect, useState, type FormEvent } from 'react';
import { FormModal } from '@/components/common';
import type { ProductRef } from '../api/transporti';
import { useSavePacking } from '../queries';

interface Props {
  product: ProductRef;
  opened: boolean;
  onClose: () => void;
}

/**
 * A product's packing list (blueprint rule 1): pieces per pallet, the
 * weight of a pallet, whether two may stand on each other. From the
 * maker's packing list, once per product.
 */
const PackingModal = ({ product, opened, onClose }: Props) => {
  const save = useSavePacking();
  const [pieces, setPieces] = useState<number | string>('');
  const [kg, setKg] = useState<number | string>('');
  const [stackable, setStackable] = useState(false);
  const [handling, setHandling] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  useEffect(() => {
    if (!opened) return;
    setPieces(product.packing.piecesPerPallet ?? '');
    setKg(product.packing.palletWeightKg ?? '');
    setStackable(product.packing.palletStackable ?? false);
    setHandling((product.handling ?? []).join('\n'));
    setManualUrl(product.manualUrl ?? '');
  }, [opened, product]);

  const lines = handling
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const urlOk =
    manualUrl.trim() === '' || /^https?:\/\//.test(manualUrl.trim());
  const valid =
    typeof pieces === 'number' &&
    typeof kg === 'number' &&
    lines.length <= 6 &&
    lines.every((l) => l.length <= 160) &&
    urlOk;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (typeof pieces !== 'number' || typeof kg !== 'number') return;
    save.mutate(
      {
        productId: product.id,
        input: {
          piecesPerPallet: pieces,
          palletWeightKg: kg,
          palletStackable: stackable,
          handling: lines,
          manualUrl: manualUrl.trim() || null,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={`Paketimi · ${product.name}`}
      submitLabel='Ruaj paketimin'
      onSubmit={submit}
      loading={save.isPending}
      disabled={!valid}
    >
      <Text className='text-sm text-secondary'>
        Nga packing list-i i prodhuesit. Me të, kërkesat bëhen në paleta dhe
        aplikacioni numëron peshën dhe kamionët.
      </Text>
      <NumberInput
        label='Copë në një paletë'
        value={pieces}
        onChange={setPieces}
        min={1}
        allowDecimal={false}
        required
      />
      <NumberInput
        label='Pesha e një palete (kg)'
        value={kg}
        onChange={setKg}
        min={1}
        allowDecimal={false}
        required
      />
      <Checkbox
        label='Dy paleta mund të qëndrojnë njëra mbi tjetrën në kamion'
        checked={stackable}
        onChange={(e) => setStackable(e.currentTarget.checked)}
      />
      <Textarea
        label='Si trajtohet te kamioni (nga manuali i prodhuesit)'
        description='Tre deri katër rreshta të shkurtër, një për rresht. Shfaqen te ngarkimi dhe pranimi.'
        placeholder={
          'Pirunët të paktën ¾ e thellësisë së paletës\nMë së shumti dy paleta në lartësi në kamion\nPër vinç: rrip najloni, jo kavo çeliku'
        }
        value={handling}
        onChange={(e) => setHandling(e.currentTarget.value)}
        autosize
        minRows={3}
        error={
          lines.length > 6
            ? 'Më së shumti gjashtë rreshta.'
            : lines.some((l) => l.length > 160)
              ? 'Një rresht është shumë i gjatë.'
              : undefined
        }
      />
      <TextInput
        label='Linku i manualit të prodhuesit'
        placeholder='https://…'
        value={manualUrl}
        onChange={(e) => setManualUrl(e.currentTarget.value)}
        error={urlOk ? undefined : 'Linku duhet të fillojë me http.'}
      />
    </FormModal>
  );
};

export default PackingModal;
