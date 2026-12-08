import { Box, Menu, UnstyledButton } from '@mantine/core';
import { apiFileUrl } from '@/utils';
import type { ProfileDocument } from '../../api/employeeProfile';
import { shortDay } from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { ACTION } from './docText';

/** "Shiko" opens the newest; several (annexes) get a small list. */
export const ViewAction = ({
  documents,
  canCancel,
  onCancel,
}: {
  documents: ProfileDocument[];
  canCancel: boolean;
  onCancel: (target: CancelTarget) => void;
}) => {
  if (documents.length === 1 && !canCancel) {
    return (
      <a
        href={apiFileUrl(documents[0]!.url)}
        target='_blank'
        rel='noreferrer'
        className={ACTION}
      >
        Shiko
      </a>
    );
  }
  return (
    <Menu position='bottom-end' withinPortal>
      <Menu.Target>
        <UnstyledButton className={ACTION}>Shiko</UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {documents.map((d) => (
          <Menu.Item
            key={d.id}
            component='a'
            href={apiFileUrl(d.url)}
            target='_blank'
            rel='noreferrer'
          >
            {d.name}
            <Box component='span' className='block text-xs text-secondary'>
              {shortDay(d.uploadedAt)}
            </Box>
          </Menu.Item>
        ))}
        {canCancel && (
          <>
            <Menu.Divider />
            {documents.map((d) => (
              <Menu.Item
                key={`x-${d.id}`}
                color='danger'
                onClick={() =>
                  onCancel({ what: 'document', id: d.id, name: d.name })
                }
              >
                Anulo «{d.name}»
              </Menu.Item>
            ))}
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );
};
