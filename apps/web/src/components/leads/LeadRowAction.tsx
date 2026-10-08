import { Button, Tooltip } from '@mantine/core';
import { IconArrowRight, IconUserCheck } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { LeadStatus, type ILead } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';

type LeadRowActionProps = {
  lead: ILead;
  onConvert: (lead: ILead) => void;
};

// A converted lead links to the partner it became; an open one can be
// converted; a lost one has nothing to do.
const LeadRowAction = ({ lead, onConvert }: LeadRowActionProps) => {
  if (lead.status === LeadStatus.CONVERTED) {
    return lead.partner ? (
      <Tooltip label='U konvertua në këtë partner'>
        <Button
          component={Link}
          to={ROUTE_PATHS.PARTNERS}
          size='compact-xs'
          variant='light'
          color='success'
          leftSection={<IconUserCheck size={12} aria-hidden />}
          className='max-w-[140px]'
        >
          {lead.partner.name}
        </Button>
      </Tooltip>
    ) : null;
  }
  if (lead.status === LeadStatus.LOST) return null;
  return (
    <Button
      size='compact-xs'
      variant='light'
      color='success'
      rightSection={<IconArrowRight size={12} />}
      onClick={() => onConvert(lead)}
    >
      Konverto
    </Button>
  );
};

export default LeadRowAction;
