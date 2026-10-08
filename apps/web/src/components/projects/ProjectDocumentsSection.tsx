import { ActionIcon, Box, Button, Text, UnstyledButton } from '@mantine/core';
import { IconFileText, IconFileUpload, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteProjectFile, useProjectFiles } from '@/api/queries';
import { ConfirmModal, LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions } from '@/hooks';
import type { IProjectFile } from '@/interfaces';
import { apiFileUrl, fileTypeLabel, formatDate } from '@/utils';

/** "Dokumentet": offer, contract, scheme…; a tap opens one in a new tab. */
const ProjectDocumentsSection = () => {
  const { project, open } = useProjectActions();
  const { data = [], isLoading, isError } = useProjectFiles(project.id);
  // Report photos are shown with their report.
  const files = data.filter((file) => file.reportId === null);
  const remove = useDeleteProjectFile();
  const [deleting, setDeleting] = useState<IProjectFile | null>(null);

  return (
    <Panel
      title='Dokumentet'
      action={
        <Button
          size='md'
          variant='light'
          fullWidth
          leftSection={<IconFileUpload size={20} aria-hidden />}
          onClick={() => open({ kind: 'document' })}
        >
          {PROJECT_ACTIONS.uploadDocument}
        </Button>
      }
    >
      <LoadState
        loading={isLoading}
        error={isError ? PROJECT_LOAD_ERRORS.files : null}
        empty={
          files.length === 0 &&
          'Ende nuk ka dokumente. Ngarkoni ofertën, kontratën ose skemën.'
        }
      >
        <Box component='ul' className='-mx-2 flex flex-col'>
          {files.map((file) => (
            <Box
              component='li'
              key={file.id}
              className='flex items-center gap-1'
            >
              <UnstyledButton
                component='a'
                href={apiFileUrl(file.url)}
                target='_blank'
                rel='noopener noreferrer'
                className='flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <IconFileText
                  size={30}
                  className='shrink-0 text-primary-fg'
                  aria-hidden
                />
                <Box className='min-w-0'>
                  <Text className='truncate text-base font-medium text-default'>
                    {file.name}
                  </Text>
                  <Text className='text-sm text-secondary'>
                    {[
                      file.category,
                      fileTypeLabel(file.name),
                      formatDate(file.createdAt, 'dd.MM'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Box>
              </UnstyledButton>
              <ActionIcon
                size={44}
                variant='subtle'
                color='danger'
                aria-label={`Fshi «${file.name}»`}
                onClick={() => setDeleting(file)}
              >
                <IconTrash size={20} />
              </ActionIcon>
            </Box>
          ))}
        </Box>
      </LoadState>
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi dokumentin'
        confirmLabel='Fshi'
        message={`Të fshihet «${deleting?.name ?? ''}»? Kjo nuk kthehet mbrapsht.`}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </Panel>
  );
};

export default ProjectDocumentsSection;
