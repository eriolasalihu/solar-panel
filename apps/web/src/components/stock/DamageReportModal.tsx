import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Select,
  Text,
  Textarea,
  TextInput,
  type MantineColor,
} from '@mantine/core';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateDamageReport } from '@/api/queries';
import { Callout, FormModal, UploadProgress } from '@/components/common';
import {
  DAMAGE_AFFECTS_STOCK,
  DAMAGE_LOCATIONS,
  DAMAGE_MAX_PHOTOS,
  DAMAGE_REPORT_STEPS,
  STOCK_ACTIONS,
  STOCK_TERMS,
} from '@/config';
import { useProjectPhotoUpload } from '@/hooks';
import {
  DamageLocation,
  type ProductCategory,
  type StockProductRef,
} from '@/interfaces';
import { damageReportSchema, type DamageReportFormValues } from '@/schema';
import { formatQuantity, parseCount, pluralize } from '@/utils';
import ChoiceCards from './ChoiceCards';
import DamagePhotoField from './DamagePhotoField';
import FormStep from './FormStep';
import ProductImage from './ProductImage';
import UnitSuffix from './UnitSuffix';

/** A product the report can be about, with how many are free now. */
type DamageProductOption = Omit<StockProductRef, 'sku'> & {
  sku?: string;
  category?: ProductCategory | null;
  free: number;
};

type DamageReportModalProps = {
  opened: boolean;
  onClose: () => void;
  products: DamageProductOption[];
  productsLoading?: boolean;
  /** The projects one can pick (open ones). */
  projects: { id: number; name: string }[];
  /** Shipments for "Në pranim"; the field is left out without any. */
  shipments?: { id: number; name: string }[];
  /** Preselected from where the form was opened. */
  productId?: number;
  projectId?: number;
  location?: DamageLocation;
  /** The Inxhinieri's navy; brand by default. */
  submitColor?: MantineColor;
};

const LOCATION_OPTIONS = Object.values(DamageLocation).map((value) => ({
  value,
  ...DAMAGE_LOCATIONS[value],
  tone: DAMAGE_AFFECTS_STOCK[value] ? ('primary' as const) : ('info' as const),
}));

const toFormValues = ({
  productId,
  projectId,
  location,
}: Pick<
  DamageReportModalProps,
  'productId' | 'projectId' | 'location'
>): DamageReportFormValues => ({
  productId: productId ? String(productId) : '',
  quantity: '',
  location: location ?? '',
  description: '',
  projectId: projectId ? String(projectId) : '',
  shipmentId: '',
});

/** "Rroni · 2 foto" style count of what goes with the report. */
const photosText = (count: number) =>
  count === 0 ? 'pa foto' : `me ${pluralize(count, 'foto', 'foto')}`;

// "Raporto mall të dëmtuar": anyone with request rights reports damaged
// goods with photos; the stock manager decides what happens. Units found
// in the warehouse (on arrival or on the shelf) stop being usable at once,
// so they can't be more than the free ones.
const DamageReportModal = ({
  opened,
  onClose,
  products,
  productsLoading,
  projects,
  shipments = [],
  productId: presetProductId,
  projectId: presetProjectId,
  location: presetLocation,
  submitColor,
}: DamageReportModalProps) => {
  const create = useCreateDamageReport();
  const photos = useProjectPhotoUpload(DAMAGE_MAX_PHOTOS);
  const { clear: clearPhotos } = photos;

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<DamageReportFormValues>({
    resolver: zodResolver(damageReportSchema),
    defaultValues: toFormValues({}),
  });

  useEffect(() => {
    if (!opened) return;
    reset(
      toFormValues({
        productId: presetProductId,
        projectId: presetProjectId,
        location: presetLocation,
      }),
    );
    clearPhotos();
  }, [
    opened,
    presetProductId,
    presetProjectId,
    presetLocation,
    reset,
    clearPhotos,
  ]);

  const [productId, quantityText, location, projectId] = watch([
    'productId',
    'quantity',
    'location',
    'projectId',
  ]);
  const product = products.find((p) => String(p.id) === productId);
  const quantity = parseCount(quantityText);
  const affectsStock = location !== '' && DAMAGE_AFFECTS_STOCK[location];
  const overFree =
    affectsStock &&
    product !== undefined &&
    quantity !== null &&
    quantity > product.free;
  const project = projects.find((p) => String(p.id) === projectId);

  const summary =
    product && quantity && location
      ? `Do të raportoni ${formatQuantity(quantity, product.unit)} ${product.name} të dëmtuara (${DAMAGE_LOCATIONS[location].phrase}${
          project ? `, ${project.name}` : ''
        }), ${photosText(photos.photos.length)}. ${
          affectsStock
            ? 'Nuk mund të merren nga depoja derisa menaxheri të vendosë.'
            : 'Stoku në depo nuk ndryshon; menaxheri vendos çka bëhet.'
        }`
      : 'Zgjidhni produktin, shkruani sa copë janë dhe ku u gjetën.';

  const onSubmit = (v: DamageReportFormValues) => {
    if (overFree) {
      setError('quantity', {
        message: `Në depo nuk ka kaq copë të lira për t’i shënuar si të dëmtuara (të lira: ${formatQuantity(product.free, product.unit)}).`,
      });
      return;
    }
    if (v.location === '') return;
    create.mutate(
      {
        productId: Number(v.productId),
        quantity: Number(v.quantity),
        location: v.location,
        description: v.description.trim(),
        projectId: v.projectId ? Number(v.projectId) : null,
        shipmentId:
          v.location === DamageLocation.ARRIVAL && v.shipmentId
            ? Number(v.shipmentId)
            : null,
        photos: photos.files,
      },
      { onSuccess: onClose },
    );
  };

  const byId = new Map(products.map((p) => [String(p.id), p]));

  const [stepProduct, stepWhere, stepWhat, stepPhotos] = DAMAGE_REPORT_STEPS;

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={STOCK_ACTIONS.reportDamage}
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      submitLabel='Dërgo raportin'
      submitColor={submitColor}
      summary={summary}
      summaryInFooter
      loading={create.isPending}
      disabled={photos.preparing}
    >
      <FormStep step={1} title={stepProduct}>
        <Controller
          control={control}
          name='productId'
          render={({ field }) => (
            <Select
              size='md'
              label='Cili produkt është dëmtuar?'
              description='Shkruani emrin për ta gjetur më shpejt.'
              withAsterisk
              searchable
              placeholder={
                productsLoading
                  ? 'Duke u ngarkuar…'
                  : 'Shkruani emrin ose zgjidhni'
              }
              nothingFoundMessage='Nuk u gjet asnjë produkt'
              data={products.map((p) => ({
                value: String(p.id),
                label: p.sku ? `${p.name} · ${p.sku}` : p.name,
              }))}
              renderOption={({ option }) => {
                const p = byId.get(option.value);
                return (
                  <Box className='flex items-center gap-3 py-1'>
                    <ProductImage
                      imageUrl={p?.imageUrl}
                      name={option.label}
                      category={p?.category}
                      size='md'
                    />
                    <Box className='min-w-0'>
                      <Text className='text-base'>{option.label}</Text>
                      {p && (
                        <Text className='text-sm text-secondary'>
                          {STOCK_TERMS.free}: {formatQuantity(p.free, p.unit)}
                        </Text>
                      )}
                    </Box>
                  </Box>
                );
              }}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
              error={errors.productId?.message}
            />
          )}
        />
        {product && (
          <Box className='flex items-center gap-3 rounded-xl bg-surface-muted p-3 ring-1 ring-line'>
            <ProductImage
              imageUrl={product.imageUrl}
              name={product.name}
              category={product.category}
              size='xl'
              credit={product.imageCredit}
              zoomable
            />
            <Box className='min-w-0'>
              <Text className='text-lg font-semibold text-default'>
                {product.name}
              </Text>
              <Text className='text-base text-secondary'>
                {STOCK_TERMS.free}:{' '}
                <strong>{formatQuantity(product.free, product.unit)}</strong>
              </Text>
            </Box>
          </Box>
        )}
      </FormStep>

      <FormStep step={2} title={stepWhere}>
        <TextInput
          size='md'
          label='Sa copë janë të dëmtuara?'
          description={
            affectsStock && product
              ? `Në depo janë të lira ${formatQuantity(product.free, product.unit)}: aq mund të shënoni.`
              : 'Shkruani vetëm numrin.'
          }
          withAsterisk
          inputMode='numeric'
          rightSection={<UnitSuffix unit={product?.unit} />}
          rightSectionWidth={64}
          className='sm:max-w-xs'
          {...register('quantity')}
          error={errors.quantity?.message}
        />
        {overFree && !errors.quantity && (
          <Callout tone='warning' title='Kujdes'>
            Në depo janë të lira vetëm{' '}
            {formatQuantity(product.free, product.unit)}. Nuk mund të shënoni më
            shumë si të dëmtuara.
          </Callout>
        )}

        <Controller
          control={control}
          name='location'
          render={({ field }) => (
            <ChoiceCards
              label='Ku u gjet?'
              options={LOCATION_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.location?.message}
              columns={2}
              dense
            />
          )}
        />

        <Controller
          control={control}
          name='projectId'
          render={({ field }) => (
            <Select
              size='md'
              label={
                location === DamageLocation.SITE
                  ? 'Në cilin projekt?'
                  : 'Për cilin projekt? (nuk është e detyrueshme)'
              }
              description={
                location === DamageLocation.SITE
                  ? 'Objekti ku u gjet malli i dëmtuar.'
                  : 'Lëreni bosh nëse nuk ka lidhje me një projekt.'
              }
              withAsterisk={location === DamageLocation.SITE}
              searchable
              clearable
              placeholder='Pa projekt'
              nothingFoundMessage='Nuk u gjet asnjë projekt i hapur'
              data={projects.map((p) => ({
                value: String(p.id),
                label: p.name,
              }))}
              value={field.value || null}
              onChange={(v) => field.onChange(v ?? '')}
              error={errors.projectId?.message}
            />
          )}
        />

        {location === DamageLocation.ARRIVAL && shipments.length > 0 && (
          <Controller
            control={control}
            name='shipmentId'
            render={({ field }) => (
              <Select
                size='md'
                label='Me cilën dërgesë erdhi? (nuk është e detyrueshme)'
                searchable
                clearable
                placeholder='Pa dërgesë'
                nothingFoundMessage='Nuk u gjet asnjë dërgesë'
                data={shipments.map((s) => ({
                  value: String(s.id),
                  label: s.name,
                }))}
                value={field.value || null}
                onChange={(v) => field.onChange(v ?? '')}
              />
            )}
          />
        )}
      </FormStep>

      <FormStep step={3} title={stepWhat}>
        <Textarea
          size='md'
          label='Çka është dëmtuar?'
          description='P.sh. xhami i plasaritur, kutia e shtypur, kablloja e prerë.'
          withAsterisk
          autosize
          minRows={3}
          {...register('description')}
          error={errors.description?.message}
        />
      </FormStep>

      <FormStep step={4} title={stepPhotos}>
        <DamagePhotoField photos={photos} />
        <UploadProgress percent={create.progress} />
      </FormStep>
    </FormModal>
  );
};

export default DamageReportModal;
