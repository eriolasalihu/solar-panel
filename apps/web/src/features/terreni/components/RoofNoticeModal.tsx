import { Button, Modal } from '@mantine/core';
import type { ProjectRow } from '@/features/terreni/shared';
import { Sketch } from '@/features/terreni/sketches';
import { Banner } from '@/features/terreni/components';

/**
 * A roof / factory / house project has no ground phases: the notice the
 * prototype shows instead of a blueprint view.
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
      <Sketch id='P1.3' className='tr-sketch' />
    </div>
    <Banner tone='warn' className='mt-4'>
      <b>Fazat e terrenit për kulme nuk janë ende në aplikacion.</b> Ky
      blueprint vlen vetëm për projekte në tokë. Fazat për kulme, fabrika dhe
      shtëpi dallojnë dhe do të ndërtohen veçmas, me dokumentin e inxhinierit
      për to.
    </Banner>
    <div className='mt-5 flex justify-end'>
      <Button onClick={onClose} data-autofocus>
        Në rregull
      </Button>
    </div>
  </Modal>
);

export default RoofNoticeModal;
