import { ActionIcon, Box, Button, Text, UnstyledButton } from '@mantine/core';
import { IconFileText, IconFileUpload, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteProjectFile, useProjectFiles } from '@/api/queries';
import { ConfirmModal, LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useStageFilter } from '@/hooks';
import type { IProjectFile } from '@/interfaces';
import { apiFileUrl, fileTypeLabel, formatDate } from '@/utils';

/** "Dokumentet": offer, contract, scheme…; a tap opens one in a new tab. */
const ProjectDocumentsSection = () => {
  const { project, open } = useProjectActions();
  const { data = [], isLoading, isError } = useProjectFiles(project.id);
  // Report photos are shown with their report.
  const stage = useStageFilter();
  const files = data.filter(
    (file) => file.reportId === null && stage.inStage(file.createdAt),
  );
  const remove = useDeleteProjectFile();
  const [deleting, setDeleting] = useState<IProjectFile | null>(null);

  return (
    <Panel
      title='Dokumentet'
      compact
      action={
        <Button
          size='sm'
          variant='light'
          leftSection={<IconFileUpload size={16} aria-hidden />}
          onClick={() => open({ kind: 'document' })}
        >
          {PROJECT_ACTIONS.uploadDocument}
        </Button>
      }
    >
      <LoadState
        loading={isLoading || stage.loading}
        error={isError ? PROJECT_LOAD_ERRORS.files : null}
        empty={
          files.length === 0 &&
          (stage.active
            ? stage.emptyText
            : 'Ende nuk ka dokumente. Ngarkoni ofertën, kontratën ose skemën.')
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
                className='flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <IconFileText
                  size={22}
                  className='shrink-0 text-primary-fg'
                  aria-hidden
                />
                <Box className='min-w-0'>
                  <Text className='truncate text-sm font-medium text-default'>
                    {file.name}
                  </Text>
                  <Text className='text-xs text-secondary'>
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
                size={32}
                variant='subtle'
                color='danger'
                aria-label={`Fshi «${file.name}»`}
                onClick={() => setDeleting(file)}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Box>
          ))}
        </Box>
      </LoadState>
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi dokumentin'
        confirmLabel='Fshi'
        message={`Të fshihet «${deleting?.name ?? ''}»? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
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
