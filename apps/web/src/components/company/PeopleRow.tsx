import { Box } from '@mantine/core';
import type { IStructurePerson } from '@/interfaces';
import { PersonCard } from '@/components/company';

type PeopleRowProps = {
  people: IStructurePerson[];
  selectedId: number | undefined;
  onSelect: (person: IStructurePerson) => void;
  /** Put a lone person (the owner) in the middle column. */
  centerSingle?: boolean;
  /** With the employee profile on: each name links to the profile. */
  profileHrefOf?: (personId: number) => string;
  /** People marked "Larguar" on their profile. */
  leftIds?: ReadonlySet<number>;
  /** "Në pushim deri …" per person (null: at work). */
  awayUntilOf?: (personId: number) => string | null;
};

// Both rows use the same column grid, so every card is the same width.
const PeopleRow = ({
  people,
  selectedId,
  onSelect,
  centerSingle = false,
  profileHrefOf,
  leftIds,
  awayUntilOf,
}: PeopleRowProps) => {
  const single = centerSingle && people.length === 1;
  return (
    <Box
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${people.length >= 3 || single ? 'xl:grid-cols-3' : ''}`}
    >
      {people.map((p) => (
        <Box
          key={p.id}
          className={
            single
              ? 'sm:col-span-2 sm:mx-auto sm:w-[calc(50%-0.5rem)] xl:col-span-1 xl:col-start-2 xl:w-full'
              : undefined
          }
        >
          <PersonCard
            person={p}
            selected={p.id === selectedId}
            onSelect={() => onSelect(p)}
            profileHref={profileHrefOf?.(p.id)}
            left={leftIds?.has(p.id)}
            awayUntil={awayUntilOf?.(p.id) ?? null}
          />
        </Box>
      ))}
    </Box>
  );
};

export default PeopleRow;
