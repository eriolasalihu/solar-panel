import { useNavigate } from 'react-router-dom';
import type { FazaNeedView } from '@/features/terreni/shared/terreni-fazat';
import { planPath, requestPath, tripPath } from '@/features/transporti/routes';
import { customsReleasePath, customsRequestPath } from '@/routes/paths';
import { Btn } from './ui';

/**
 * Where a supply is moved forward: the linked trip or customs release, or,
 * for material with nothing linked yet, «Zhdogano dhe dërgo» and
 * «Kërko transport» with the project filled in.
 */
const SupplyActions = ({
  need,
  projectId,
}: {
  need: FazaNeedView;
  projectId: number;
}) => {
  const navigate = useNavigate();
  const go = (to: string) => void navigate(to);
  if (need.state === 'GATI') return null;
  const src = need.source;
  if (src?.type === 'transport') {
    const late = need.timing === 'vonon' || need.timing === 'rrezikon';
    return (
      <>
        {(!src.tripId || late) && (
          <Btn onClick={() => go(planPath(src.id))}>
            {src.tripId ? 'Planifiko më herët' : 'Planifiko transportin'}
          </Btn>
        )}
        {src.tripId && (
          <Btn onClick={() => go(tripPath(src.tripId as number))}>
            {`Hap udhëtimin ${src.number}`}
          </Btn>
        )}
      </>
    );
  }
  if (src?.type === 'customs') {
    return (
      <Btn onClick={() => go(customsReleasePath(src.number))}>
        {`Hap ${src.number} te Doganori`}
      </Btn>
    );
  }
  if (need.kind !== 'MATERIAL') return null;
  return (
    <>
      <Btn
        onClick={() =>
          go(customsRequestPath({ projectId, destination: 'site' }))
        }
      >
        Zhdogano dhe dërgo
      </Btn>
      <Btn onClick={() => go(requestPath(projectId))}>Kërko transport</Btn>
    </>
  );
};

export default SupplyActions;
