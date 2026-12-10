import {
  Box,
  Button,
  Chip,
  Collapse,
  Group,
  Select,
  Textarea,
  TextInput,
} from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Controller } from 'react-hook-form';
import { useEmployees, usePartners } from '@/api/queries';
import { DayInput, FormModal } from '@/components/common';
import {
  GRID_CONNECTION_OPTIONS,
  PROJECT_ACTIONS,
  SITE_TYPE_OPTIONS,
} from '@/config';
import { useProjectForm } from '@/hooks';
import type { IProjectDetail } from '@/interfaces';
import { ClientField } from '@/components/projects';

type ProjectFormModalProps = {
  opened: boolean;
  onClose: () => void;
  /** Set when editing. */
  project?: IProjectDetail;
};

/**
 * "Projekt i ri" / "Ndrysho të dhënat": a few plain questions first; the
 * rest ("Më shumë të dhëna") stays folded when creating and open when
 * editing.
 */
const ProjectFormModal = ({
  opened,
  onClose,
  project,
}: ProjectFormModalProps) => {
  const { data: partners = [] } = usePartners(opened);
  const { data: employees = [] } = useEmployees(opened);
  const [moreOpen, setMoreOpen] = useState(Boolean(project));
  const { form, summary, submit, saving } = useProjectForm({
    project,
    opened,
    onClose,
    clientName: (id) => partners.find((p) => String(p.id) === id)?.name,
  });
  const {
    control,
    register,
    formState: { errors },
  } = form;

  useEffect(() => {
    if (opened) setMoreOpen(Boolean(project));
  }, [opened, project]);

  const day = (
    name: 'stageDueAt' | 'startDate' | 'endDate',
    label: string,
    description?: string,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DayInput
          label={label}
          description={description}
          clearable
          value={field.value}
          onChange={field.onChange}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={project ? PROJECT_ACTIONS.edit : PROJECT_ACTIONS.newProject}
      onSubmit={(e) => void submit(e)}
      submitLabel={project ? PROJECT_ACTIONS.save : PROJECT_ACTIONS.create}
      summary={summary}
      loading={saving}
    >
      <TextInput
        size='md'
        label='Si quhet projekti?'
        placeholder='p.sh. Hala tregtare, Prishtinë'
        withAsterisk
        {...register('title')}
        error={errors.title?.message}
      />
      <ClientField form={form} allowNew={!project} />
      <Controller
        control={control}
        name='siteType'
        render={({ field }) => (
          <Box role='group' aria-labelledby='site-type-label'>
            <span
              id='site-type-label'
              className='mb-2 block text-base font-medium text-default'
            >
              Çfarë objekti është?
            </span>
            <Chip.Group
              value={field.value}
              onChange={(value) => field.onChange(value)}
            >
              <Group gap='xs'>
                {SITE_TYPE_OPTIONS.map((option) => (
                  <Chip key={option.value} value={option.value} size='md'>
                    {option.label}
                  </Chip>
                ))}
              </Group>
            </Chip.Group>
          </Box>
        )}
      />
      <TextInput
        size='md'
        label='Ku ndodhet?'
        placeholder='p.sh. Fushë Kosovë'
        autoComplete='address-level2'
        {...register('location')}
        error={errors.location?.message}
      />
      <Box className='grid gap-5 sm:grid-cols-2'>
        <TextInput
          size='md'
          label='Sa kW (përafërsisht)?'
          inputMode='decimal'
          rightSection='kW'
          rightSectionWidth={48}
          {...register('capacityKw')}
          error={errors.capacityKw?.message}
        />
        <Controller
          control={control}
          name='managerId'
          render={({ field }) => (
            <Select
              size='md'
              label='Drejtuesi i projektit'
              description='Fazat e planit marrin secila përgjegjësin e vet.'
              searchable
              clearable
              placeholder='Zgjidhni personin'
              data={employees.map((e) => ({
                value: String(e.id),
                label: e.fullName,
              }))}
              value={field.value || null}
              onChange={(value) => field.onChange(value ?? '')}
            />
          )}
        />
      </Box>
      {/* A new project takes its dates from the plan (step 2, «Fazat dhe
          përgjegjësit»), not from one deadline here. */}
      {project &&
        day('stageDueAt', 'Afati i fazës', 'Kur duhet të përfundojë kjo fazë.')}

      <Button
        variant='subtle'
        size='md'
        className='self-start'
        aria-expanded={moreOpen}
        aria-controls='project-more-fields'
        rightSection={
          <IconChevronDown
            size={20}
            aria-hidden
            className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`}
          />
        }
        onClick={() => setMoreOpen((open) => !open)}
      >
        Më shumë të dhëna
      </Button>
      <Collapse in={moreOpen} id='project-more-fields'>
        <Box className='flex flex-col gap-5'>
          <Box className='grid gap-5 sm:grid-cols-2'>
            <TextInput
              size='md'
              label='Përshkrimi i objektit'
              placeholder='p.sh. hala tregtare'
              {...register('siteDescription')}
              error={errors.siteDescription?.message}
            />
            <TextInput
              size='md'
              label='Konsumi mujor'
              inputMode='numeric'
              rightSection='kWh'
              rightSectionWidth={56}
              {...register('monthlyConsumptionKwh')}
              error={errors.monthlyConsumptionKwh?.message}
            />
            <TextInput
              size='md'
              label='Personi i kontaktit'
              autoComplete='name'
              {...register('contactName')}
              error={errors.contactName?.message}
            />
            <TextInput
              size='md'
              type='tel'
              inputMode='tel'
              autoComplete='tel'
              label='Telefoni i kontaktit'
              {...register('contactPhone')}
              error={errors.contactPhone?.message}
            />
          </Box>
          <Textarea
            size='md'
            label='Çatia'
            placeholder='p.sh. Panel sandwich, 1 200 m², pa hije'
            autosize
            minRows={2}
            {...register('roofDescription')}
            error={errors.roofDescription?.message}
          />
          <Box className='grid gap-5 sm:grid-cols-2'>
            <TextInput
              size='md'
              label='Panelet'
              placeholder='p.sh. 96 × 550 W'
              {...register('panels')}
              error={errors.panels?.message}
            />
            <TextInput
              size='md'
              label='Invertori'
              placeholder='p.sh. On-grid, trefazor'
              {...register('inverter')}
              error={errors.inverter?.message}
            />
            <Controller
              control={control}
              name='connection'
              render={({ field }) => (
                <Select
                  size='md'
                  label='Lidhja me rrjetin'
                  allowDeselect={false}
                  data={GRID_CONNECTION_OPTIONS}
                  value={field.value}
                  onChange={(value) => value && field.onChange(value)}
                />
              )}
            />
            <TextInput
              size='md'
              label='Bateria'
              inputMode='decimal'
              rightSection='kWh'
              rightSectionWidth={56}
              {...register('batteryKwh')}
              error={errors.batteryKwh?.message}
            />
            <TextInput
              size='md'
              label='Kush e instalon?'
              placeholder='p.sh. Ekipi i kontraktorit'
              {...register('installer')}
              error={errors.installer?.message}
            />
            <TextInput
              size='md'
              label='Vlera e projektit'
              inputMode='decimal'
              rightSection='€'
              rightSectionWidth={40}
              {...register('valueEur')}
              error={errors.valueEur?.message}
            />
            {day('startDate', 'Fillimi')}
            {day('endDate', 'Dorëzimi')}
          </Box>
          <Textarea
            size='md'
            label='Shënime'
            autosize
            minRows={2}
            {...register('notes')}
            error={errors.notes?.message}
          />
        </Box>
      </Collapse>
    </FormModal>
  );
};

export default ProjectFormModal;
