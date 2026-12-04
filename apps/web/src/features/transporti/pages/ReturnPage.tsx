import {
  Anchor,
  Box,
  Button,
  FileButton,
  NumberInput,
  SegmentedControl,
  Select,
  Text,
  Textarea,
} from '@mantine/core';
import { IconCamera, IconTrash } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link, useMatch, useNavigate, useParams } from 'react-router-dom';
import { DayInput, DpPageHeader, LoadState, Panel } from '@/components/common';
import { STOCK_UNIT_LABELS } from '@/config/stock';
import { ChoiceCard, Stepper } from '@/features/transporti/components';
import type { LineCondition } from '../api/transporti';
import {
  useAskReturn,
  useTransportCatalog,
  useTransportiField,
  useTransportiMe,
  useUploadRequestPhoto,
} from '../queries';
import { projectTransportPath, TRANSPORTI_PATHS } from '../routes';

interface Draft {
  productId: number;
  quantity: number;
  condition: LineCondition;
}

/**
 * «Kthe material» (Projekti board, KR-120): what goes back to the depot
 * (good, or damaged), the empty pallets, which depot and by when. Nothing
 * is reserved; Besi puts it on a truck that goes there anyway.
 */
const ReturnPage = () => {
  const projectId = Number(useParams().projectId);
  const navigate = useNavigate();
  // The field reporter opens it from /raportuesi, for the own project.
  const field = useMatch(TRANSPORTI_PATHS.FIELD_RETURN) !== null;
  const office = useTransportiMe();
  const fieldMe = useTransportiField();
  const on = field ? fieldMe.on : office.on;
  const back = field ? '/raportuesi' : projectTransportPath(projectId);
  const upload = useUploadRequestPhoto();
  const [photos, setPhotos] = useState<File[]>([]);
  const valid = Number.isInteger(projectId) && projectId > 0;
  const catalog = useTransportCatalog(projectId, valid && on);
  const askReturn = useAskReturn(projectId);
  const data = catalog.data;

  const [lines, setLines] = useState<Draft[]>([]);
  const [emptyPallets, setEmptyPallets] = useState(0);
  const [toId, setToId] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<'none' | 'day'>('none');
  const [neededBy, setNeededBy] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [clientKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (data && toId === null && data.warehouses[0]) {
      setToId(String(data.warehouses[0].id));
    }
  }, [data, toId]);

  const product = (id: number) => data?.products.find((p) => p.id === id);
  const canSend =
    !!data &&
    !!toId &&
    (lines.length > 0 || emptyPallets > 0) &&
    lines.every((l) => l.quantity > 0) &&
    // §7 Projektet: material goes back with a photo and its quantity.
    (lines.length === 0 || photos.length > 0) &&
    (deadline === 'none' || (!!neededBy && neededBy >= data.today));

  const send = () => {
    if (!canSend || !toId) return;
    askReturn.mutate(
      {
        lines: lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          condition: l.condition,
        })),
        emptyPallets: emptyPallets || null,
        toWarehouseId: Number(toId),
        neededBy: deadline === 'day' ? neededBy : null,
        note: note.trim() || null,
        clientKey,
      },
      {
        onSuccess: (request) => {
          void (async () => {
            for (const file of photos) {
              await upload
                .mutateAsync({ requestId: request.id, file })
                .catch(() => undefined);
            }
            void navigate(back);
          })();
        },
      },
    );
  };

  return (
    <Box className='flex flex-col gap-5'>
      <LoadState
        loading={catalog.isLoading}
        error={
          !on && !catalog.isLoading
            ? 'Transporti nuk është aktiv.'
            : catalog.isError
              ? 'Projekti nuk u gjet.'
              : null
        }
        empty={null}
      >
        {data && (
          <>
            <DpPageHeader
              eyebrow={
                field ? (
                  <Anchor
                    component={Link}
                    to='/raportuesi'
                    className='text-secondary'
                  >
                    ← {data.project.title}
                  </Anchor>
                ) : (
                  <>
                    <Anchor
                      component={Link}
                      to='/projects'
                      className='text-secondary'
                    >
                      Projektet
                    </Anchor>
                    {' · '}
                    <Anchor
                      component={Link}
                      to={projectTransportPath(projectId)}
                      className='text-secondary'
                    >
                      {data.project.title} · Transporti
                    </Anchor>
                  </>
                )
              }
              title='Kthe material'
              description='Çka kthehet në depo: paleta bosh, material që tepron ose i dëmtuar.'
              action={
                <Button
                  size='md'
                  disabled={!canSend}
                  loading={askReturn.isPending || upload.isPending}
                  onClick={send}
                >
                  Dërgo kërkesën te Besi
                </Button>
              }
            />

            <Box className='grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]'>
              <Panel title='Çka kthehet'>
                <Box className='flex flex-col gap-3'>
                  <Box className='flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center'>
                    <Stepper
                      label='Paleta bosh'
                      unit='paleta'
                      value={emptyPallets}
                      onChange={setEmptyPallets}
                    />
                    <Text className='text-sm font-semibold text-default'>
                      Paleta bosh
                    </Text>
                  </Box>
                  {lines.map((l, index) => {
                    const p = product(l.productId);
                    if (!p) return null;
                    return (
                      <Box
                        key={`${l.productId}-${l.condition}`}
                        className='flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-end'
                      >
                        <Box className='min-w-0 flex-1'>
                          <Text className='text-sm font-semibold text-default'>
                            {p.name}
                          </Text>
                          <SegmentedControl
                            size='xs'
                            className='mt-1'
                            value={l.condition}
                            onChange={(v) =>
                              setLines((all) =>
                                all.map((x, i) =>
                                  i === index
                                    ? { ...x, condition: v as LineCondition }
                                    : x,
                                ),
                              )
                            }
                            data={[
                              { value: 'MIRE', label: 'Të mira' },
                              { value: 'DEMTUAR', label: 'Të dëmtuara' },
                            ]}
                          />
                        </Box>
                        <NumberInput
                          label={`Sasia (${STOCK_UNIT_LABELS[p.unit]})`}
                          className='sm:w-36'
                          min={1}
                          allowDecimal={false}
                          value={l.quantity}
                          onChange={(v) =>
                            setLines((all) =>
                              all.map((x, i) =>
                                i === index
                                  ? {
                                      ...x,
                                      quantity: typeof v === 'number' ? v : 0,
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                        <Button
                          variant='subtle'
                          color='neutral'
                          aria-label={`Hiq ${p.name}`}
                          onClick={() =>
                            setLines((all) => all.filter((_, i) => i !== index))
                          }
                        >
                          <IconTrash size={16} aria-hidden />
                        </Button>
                      </Box>
                    );
                  })}
                  <Select
                    placeholder='Shto material që kthehet…'
                    data={data.products
                      .filter((p) => p.inProject)
                      .concat(data.products.filter((p) => !p.inProject))
                      .map((p) => ({
                        value: String(p.id),
                        label: `${p.name}${p.inProject ? ' · i projektit' : ''}`,
                      }))}
                    value={null}
                    searchable
                    onChange={(v) =>
                      v &&
                      setLines((all) => [
                        ...all,
                        {
                          productId: Number(v),
                          quantity: 1,
                          condition: 'MIRE',
                        },
                      ])
                    }
                    nothingFoundMessage='Asnjë produkt'
                  />
                </Box>
              </Panel>

              <Box className='flex flex-col gap-5'>
                <Panel title='Ku dhe kur' compact>
                  <Box className='flex flex-col gap-3'>
                    <Select
                      label='Në depon'
                      data={data.warehouses.map((w) => ({
                        value: String(w.id),
                        label: w.name,
                      }))}
                      value={toId}
                      onChange={setToId}
                    />
                    <ChoiceCard
                      selected={deadline === 'none'}
                      onClick={() => setDeadline('none')}
                      title='Pa afat'
                      note='Besi e bashkon me kamionin e radhës që vjen këtu.'
                    />
                    <ChoiceCard
                      selected={deadline === 'day'}
                      onClick={() => setDeadline('day')}
                      title='Deri një ditë'
                      note='Kur vendi duhet liruar.'
                    />
                    {deadline === 'day' && (
                      <DayInput
                        label='Deri'
                        value={neededBy}
                        onChange={setNeededBy}
                        minDate={data.today}
                      />
                    )}
                    <Textarea
                      label='Shënim'
                      value={note}
                      onChange={(e) => setNote(e.currentTarget.value)}
                      autosize
                      minRows={2}
                    />
                  </Box>
                </Panel>
                <Panel
                  title='Foto'
                  description='Foto e asaj që kthehet: duhet kur kthehet material.'
                  compact
                >
                  <Box className='flex flex-col gap-2'>
                    <FileButton
                      accept='image/*'
                      multiple
                      onChange={(files) =>
                        setPhotos((all) => [...all, ...files].slice(0, 6))
                      }
                    >
                      {(props) => (
                        <Button
                          {...props}
                          variant='light'
                          leftSection={<IconCamera size={16} />}
                          className='self-start'
                        >
                          Bëj foto
                        </Button>
                      )}
                    </FileButton>
                    {photos.map((f, i) => (
                      <Box
                        key={`${f.name}-${i}`}
                        className='flex items-center justify-between gap-2 text-sm text-default'
                      >
                        <Text className='truncate text-sm'>{f.name}</Text>
                        <Button
                          size='compact-xs'
                          variant='subtle'
                          color='danger'
                          onClick={() =>
                            setPhotos((all) => all.filter((_, j) => j !== i))
                          }
                        >
                          Hiqe
                        </Button>
                      </Box>
                    ))}
                    {lines.length > 0 && photos.length === 0 && (
                      <Text className='text-xs text-secondary'>
                        Pa foto kërkesa nuk dërgohet.
                      </Text>
                    )}
                  </Box>
                </Panel>
                <Panel title='Çka ndodh pastaj' compact>
                  <Box
                    component='ol'
                    className='flex list-decimal flex-col gap-1 pl-5 text-sm text-default'
                  >
                    <li>
                      Besi e bashkon me një kamion që shkon te objekti, ose
                      cakton një kthim më vete
                    </li>
                    <li>
                      Pranuesi ia dorëzon shoferit dhe e numëron në telefon
                    </li>
                    <li>
                      Besi e numëron në depo: të mirat në stokun e lirë, të
                      dëmtuarat te “Dëmtuar”
                    </li>
                  </Box>
                </Panel>
              </Box>
            </Box>
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default ReturnPage;
