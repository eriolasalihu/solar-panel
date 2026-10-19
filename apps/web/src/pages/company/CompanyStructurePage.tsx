import { Box, Button, Group, Skeleton } from '@mantine/core';
import { IconPlus, IconUserPlus, IconUsersGroup } from '@tabler/icons-react';
import { useEffect, useId, useState } from 'react';
import {
  useCompanyStructure,
  useDeleteEmployee,
  useDeleteExternalParty,
} from '@/api/queries';
import {
  Callout,
  ConfirmModal,
  DpPageHeader,
  EmptyState,
  SectionHeader,
} from '@/components/common';
import {
  PartyCard,
  PartyFormModal,
  PeopleRow,
  PersonFormModal,
  PersonPanel,
  RolesModal,
} from '@/components/company';
import { useOpenParam, useOrgChart } from '@/hooks';
import type {
  IExternalParty,
  IStructurePerson,
  PartyFormState,
  PersonFormState,
} from '@/interfaces';
import { pluralize } from '@/utils';

const PERSON_PANEL_ID = 'personi';

const CompanyStructurePage = () => {
  const { data, isLoading, isError } = useCompanyStructure();
  const deleteEmployee = useDeleteEmployee();
  const deleteParty = useDeleteExternalParty();
  const { people, leaders, team, parties, selected, select } =
    useOrgChart(data);

  const [rolesOpen, setRolesOpen] = useState(false);
  const [personForm, setPersonForm] = useState<PersonFormState>({
    opened: false,
  });
  const [partyForm, setPartyForm] = useState<PartyFormState>({
    opened: false,
  });
  const [removingPerson, setRemovingPerson] = useState<IStructurePerson>();
  const [removingParty, setRemovingParty] = useState<IExternalParty>();

  // `?person=` (from the search) opens that person's panel.
  const [linkedId, setLinkedId] = useOpenParam('person');
  useEffect(() => {
    if (!linkedId || isLoading) return;
    select(linkedId);
    setLinkedId(null);
    document
      .getElementById(PERSON_PANEL_ID)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [linkedId, isLoading, select, setLinkedId]);

  const partiesHeadingId = useId();
  const onSelect = (person: IStructurePerson) => select(person.id);

  return (
    <>
      <DpPageHeader
        title='Struktura e kompanisë'
        description={
          data
            ? `${pluralize(people.length, 'person', 'persona')}, ${pluralize(data.roleCount, 'rol', 'role')}. Klikoni një person për të parë çfarë mban.`
            : 'Kush mban cilin rol dhe çfarë mban secili person.'
        }
        action={
          <Group gap='xs'>
            <Button
              variant='default'
              leftSection={<IconUsersGroup size={16} />}
              onClick={() => setRolesOpen(true)}
            >
              Rolet
            </Button>
            <Button
              leftSection={<IconUserPlus size={16} />}
              onClick={() => setPersonForm({ opened: true })}
            >
              Shto person
            </Button>
          </Group>
        }
      />

      {isError && (
        <Callout tone='danger' role='alert' className='mt-4'>
          Struktura e kompanisë nuk u ngarkua. A po punon nestjs-api?
        </Callout>
      )}

      <Box className='mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]'>
        <Box className='min-w-0'>
          {isLoading ? (
            <Skeleton height={320} />
          ) : people.length === 0 ? (
            <EmptyState>
              Ende nuk ka persona. Shtoni ekipin, pastaj caktoni rolet.
            </EmptyState>
          ) : (
            <>
              {leaders.length > 0 && (
                <PeopleRow
                  people={leaders}
                  selectedId={selected?.id}
                  onSelect={onSelect}
                  centerSingle
                />
              )}
              {leaders.length > 0 && team.length > 0 && (
                <Box
                  className='mx-auto my-3 h-8 w-px bg-line-strong'
                  aria-hidden
                />
              )}
              {team.length > 0 && (
                <PeopleRow
                  people={team}
                  selectedId={selected?.id}
                  onSelect={onSelect}
                />
              )}
            </>
          )}

          <Box
            component='section'
            aria-labelledby={partiesHeadingId}
            className='mt-10'
          >
            <SectionHeader
              id={partiesHeadingId}
              title='Palë të jashtme me kontratë'
              size='sm'
              action={
                <Button
                  variant='subtle'
                  leftSection={<IconPlus size={16} />}
                  onClick={() => setPartyForm({ opened: true })}
                >
                  Shto
                </Button>
              }
            />
            <Box className='mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
              {parties.map((party) => (
                <PartyCard
                  key={party.id}
                  party={party}
                  onEdit={() => setPartyForm({ opened: true, party })}
                  onDelete={() => setRemovingParty(party)}
                />
              ))}
            </Box>
          </Box>
        </Box>

        <Box className='min-w-0'>
          {selected && (
            <Box
              id={PERSON_PANEL_ID}
              className='scroll-mt-24 xl:sticky xl:top-[90px]'
            >
              <PersonPanel
                person={selected}
                onEdit={() => setPersonForm({ opened: true, person: selected })}
                onDelete={() => setRemovingPerson(selected)}
              />
            </Box>
          )}
        </Box>
      </Box>

      <PersonFormModal
        opened={personForm.opened}
        person={personForm.person}
        onClose={() => setPersonForm({ opened: false })}
      />
      <RolesModal opened={rolesOpen} onClose={() => setRolesOpen(false)} />
      <PartyFormModal
        opened={partyForm.opened}
        party={partyForm.party}
        onClose={() => setPartyForm({ opened: false })}
      />
      <ConfirmModal
        opened={Boolean(removingPerson)}
        title='Hiq personin'
        message={`Të hiqet ${removingPerson?.fullName}? Rolet e tij/saj mbeten vakante dhe projektet, detyrat dhe çështjet në pritje mbeten pa përgjegjës.`}
        confirmLabel='Fshi'
        loading={deleteEmployee.isPending}
        onClose={() => setRemovingPerson(undefined)}
        onConfirm={() =>
          removingPerson &&
          deleteEmployee.mutate(removingPerson.id, {
            onSettled: () => setRemovingPerson(undefined),
          })
        }
      />
      <ConfirmModal
        opened={Boolean(removingParty)}
        title='Fshi palën e jashtme'
        message={`Të fshihet "${removingParty?.name}"? Hiqet edhe nga fazat ku ishte caktuar.`}
        confirmLabel='Fshi'
        loading={deleteParty.isPending}
        onClose={() => setRemovingParty(undefined)}
        onConfirm={() =>
          removingParty &&
          deleteParty.mutate(removingParty.id, {
            onSettled: () => setRemovingParty(undefined),
          })
        }
      />
    </>
  );
};

export default CompanyStructurePage;
