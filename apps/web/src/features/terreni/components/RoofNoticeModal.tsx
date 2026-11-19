import { Button, Modal } from '@mantine/core';
import { HOUSE_NOTICE, type ProjectRow } from '@/features/terreni/shared';
import { Sketch } from '@/features/terreni/sketches';
import { Banner } from '@/features/terreni/components';

/**
 * Why a project has no phases, in the words of its notice: house roofs
 * wait for their own template once the roof phases are on; before that no
 * roof has phases yet.
 */
export const NoPhasesNotice = ({
  notice,
  className,
}: {
  notice?: string | null;
  className?: string;
}) =>
  notice === HOUSE_NOTICE ? (
    <Banner tone='warn' className={className}>
      <b>{HOUSE_NOTICE}.</b> Fazat e punës për kulme vlejnë për kulme me
      llamarinë trapezoidale ose panel sanduiç. Shtëpitë me tjegulla kanë sistem
      tjetër montimi dhe do të kenë fazat e veta.
    </Banner>
  ) : (
    <Banner tone='warn' className={className}>
      <b>Fazat e terrenit për kulme nuk janë ende në aplikacion.</b> Ky
      blueprint vlen vetëm për projekte në tokë. Fazat për kulme, fabrika dhe
      shtëpi dallojnë dhe do të ndërtohen veçmas, me dokumentin e inxhinierit
      për to.
    </Banner>
  );

/**
 * A project whose mount type has no phases: the notice the prototype shows
 * instead of a blueprint view.
 */
const RoofNoticeModal = ({
  project,
  onClose,
}: {
  project: ProjectRow | null;
  onClose: () => void;
}) => (
  <Modal
    opened={project !== null}
    onClose={onClose}
    size={520}
    title={
      project ? (
        <span className='block'>
          <span className='block text-lg font-extrabold text-default'>
            {project.title}
            {project.capacityLabel ? `, ${project.capacityLabel}` : ''}
          </span>
          <span className='mt-1 block text-xs font-medium text-secondary'>
            {project.mountTypeLabel}
          </span>
        </span>
      ) : (
        ''
      )
    }
  >
    <div className='mx-auto w-40'>
      <Sketch id='P1.3' template='toke-v1' className='tr-sketch' />
    </div>
    {project && <NoPhasesNotice notice={project.notice} className='mt-4' />}
    <div className='mt-5 flex justify-end'>
      <Button onClick={onClose} data-autofocus>
        Në rregull
      </Button>
    </div>
  </Modal>
);

export default RoofNoticeModal;
