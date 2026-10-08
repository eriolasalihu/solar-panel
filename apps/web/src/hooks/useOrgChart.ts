import { useMemo, useState } from 'react';
import { Department, type ICompanyStructure } from '@/interfaces';

/**
 * The company structure split into the management row and the team row,
 * plus which person's panel is open.
 */
export function useOrgChart(data: ICompanyStructure | undefined) {
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { people, leaders, team } = useMemo(() => {
    const all = data?.people ?? [];
    return {
      people: all,
      leaders: all.filter((p) => p.department === Department.MANAGEMENT),
      team: all.filter((p) => p.department !== Department.MANAGEMENT),
    };
  }, [data]);

  // Until someone is clicked (or after they are removed), show whoever is
  // overloaded, since that's the point of the page, else the first person.
  const selected =
    people.find((p) => p.id === selectedId) ??
    people.find((p) => p.overloaded) ??
    people[0] ??
    null;

  return {
    people,
    leaders,
    team,
    parties: data?.externalParties ?? [],
    selected,
    select: setSelectedId,
  };
}
