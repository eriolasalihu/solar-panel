import { Box, Select, Text, TextInput } from '@mantine/core';
import type { ProjectChoice } from '../hooks/useCustoms';
import { RECEIVERS, type ReleaseForm } from '../hooks/useReleaseForm';
import { dayMonth, DESTINATIONS } from '../model/customsText';
import type { IsoDay } from '../model/types';
import { Choice, FormCard } from './FormCard';

interface WhereCardProps {
  form: ReleaseForm;
  projects: ProjectChoice[];
  today: IsoDay;
}

const LABEL = 'mb-1.5 text-sub font-medium text-secondary';
/** Up to this many projects show as chips; more become a searchable list. */
const PROJECT_CHIPS = 6;

/** Card 2: the destination and, for a site, the project, receiver and day. */
const WhereCard = ({ form, projects, today }: WhereCardProps) => {
  const { values, deadline } = form;
  return (
    <FormCard number={2} title='Ku shkon?'>
      <Box
        role='radiogroup'
        aria-label='Destinacioni'
        className='grid gap-3 md:grid-cols-3'
      >
        {DESTINATIONS.map(({ value, label, hint }) => (
          <Choice
            key={value}
            selected={values.destination === value}
            onSelect={() => form.setDestination(value)}
          >
            <Text className='text-lead font-bold text-default'>{label}</Text>
            <Text className='mt-0.5 text-caption text-secondary'>{hint}</Text>
          </Choice>
        ))}
      </Box>

      {values.destination === 'site' && (
        <Box className='mt-4 grid gap-4 md:grid-cols-3'>
          <Box>
            <Text className={LABEL} id='customs-project-label'>
              Projekti
            </Text>
            {projects.length === 0 && (
              <Text className='text-sub text-secondary'>
                Ende nuk ka projekte. Zgjidhni një depo.
              </Text>
            )}
            {projects.length > PROJECT_CHIPS ? (
              <Select
                aria-labelledby='customs-project-label'
                placeholder='Zgjidh projektin'
                searchable
                data={projects.map((p) => ({
                  value: String(p.id),
                  label: p.title,
                }))}
                value={
                  values.projectId === null ? null : String(values.projectId)
                }
                onChange={(v) => v && form.setProject(Number(v))}
              />
            ) : (
              <Box
                role='radiogroup'
                aria-labelledby='customs-project-label'
                className='flex flex-wrap gap-2'
              >
                {projects.map((p) => (
                  <Choice
                    key={p.id}
                    kind='chip'
                    selected={values.projectId === p.id}
                    onSelect={() => form.setProject(p.id)}
                  >
                    {p.title}
                    {p.kind && ` · ${p.kind}`}
                  </Choice>
                ))}
              </Box>
            )}
          </Box>

          <Box>
            <Text className={LABEL} id='customs-receiver-label'>
              Kush e pranon në terren
            </Text>
            <Box
              role='radiogroup'
              aria-labelledby='customs-receiver-label'
              className='flex flex-wrap gap-2'
            >
              {RECEIVERS.map((name) => (
                <Choice
                  key={name}
                  kind='chip'
                  selected={values.receiver === name}
                  onSelect={() => form.setReceiver(name)}
                >
                  {name}
                </Choice>
              ))}
            </Box>
          </Box>

          <Box>
            <Text className={LABEL} id='customs-date-label'>
              Duhet në terren deri
            </Text>
            <Box
              role='radiogroup'
              aria-labelledby='customs-date-label'
              className='flex flex-wrap gap-2'
            >
              {deadline && (
                <Choice
                  kind='chip'
                  selected={values.useProjectDate}
                  onSelect={form.useProjectDeadline}
                >
                  {dayMonth(deadline)} · afati i projektit
                </Choice>
              )}
              <Choice
                kind='chip'
                selected={!values.useProjectDate}
                onSelect={() => form.pickDate(values.pickedDate)}
              >
                Zgjidh datën
              </Choice>
            </Box>
            {!values.useProjectDate && (
              <TextInput
                type='date'
                aria-label='Data kur duhet në terren'
                className='mt-2'
                min={today}
                value={values.pickedDate}
                onChange={(e) => form.pickDate(e.currentTarget.value)}
              />
            )}
          </Box>
        </Box>
      )}
    </FormCard>
  );
};

export default WhereCard;
