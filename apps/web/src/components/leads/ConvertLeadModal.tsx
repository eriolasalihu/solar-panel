import {
  Button,
  Checkbox,
  Group,
  List,
  Modal,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconAddressBook,
  IconCheck,
  IconLayoutColumns,
  IconUsers,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useConvertLead } from '@/api/queries';
import { Card } from '@/components/common';
import { STAGE_BY_KEY } from '@/config';
import { ProjectStage, type ILead } from '@/interfaces';

type ConvertLeadModalProps = {
  lead?: ILead;
  onClose: () => void;
};

const defaultTitle = (lead: ILead) => {
  const name = lead.company?.trim() || lead.fullName;
  return lead.estimatedKw
    ? `${lead.estimatedKw} kW – ${name}`
    : `Sistem solar – ${name}`;
};

// Confirms what converting will create, so nothing happens by surprise.
const ConvertLeadModal = ({ lead, onClose }: ConvertLeadModalProps) => {
  const convertLead = useConvertLead();
  const [createProject, setCreateProject] = useState(true);
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (lead) {
      setCreateProject(true);
      setTitle(defaultTitle(lead));
    }
  }, [lead]);

  if (!lead) return null;
  const partnerName = lead.company?.trim() || lead.fullName;

  return (
    <Modal
      opened={Boolean(lead)}
      onClose={onClose}
      title='Konverto në partner'
      centered
    >
      <Text className='text-sm text-secondary'>Kjo do të krijojë:</Text>
      <List
        mt='xs'
        spacing='xs'
        size='sm'
        icon={<IconCheck size={16} className='text-success-fg' />}
      >
        <List.Item icon={<IconUsers size={16} className='text-primary-fg' />}>
          Partnerin <b>{partnerName}</b>
        </List.Item>
        {lead.company && (
          <List.Item
            icon={<IconAddressBook size={16} className='text-success-fg' />}
          >
            Kontaktin <b>{lead.fullName}</b> (kryesor)
          </List.Item>
        )}
        {createProject && (
          <List.Item
            icon={<IconLayoutColumns size={16} className='text-primary-fg' />}
          >
            Një projekt te faza{' '}
            <b>{STAGE_BY_KEY[ProjectStage.REQUEST].label}</b> te Projektet, me
            listën e kontrollit gati
          </List.Item>
        )}
      </List>

      <Card muted padding='none' className='mt-5 p-3'>
        <Checkbox
          label='Hap edhe një projekt te Projektet'
          checked={createProject}
          onChange={(e) => setCreateProject(e.currentTarget.checked)}
        />
        {createProject && (
          <TextInput
            mt='sm'
            label='Titulli i projektit'
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
        )}
      </Card>

      <Group justify='flex-end' mt='lg'>
        <Button variant='default' onClick={onClose}>
          Anulo
        </Button>
        <Button
          color='success'
          loading={convertLead.isPending}
          onClick={() =>
            convertLead.mutate(
              {
                id: lead.id,
                payload: {
                  createProject,
                  projectTitle: createProject
                    ? title.trim() || undefined
                    : undefined,
                },
              },
              { onSuccess: onClose },
            )
          }
        >
          Konverto
        </Button>
      </Group>
    </Modal>
  );
};

export default ConvertLeadModal;
