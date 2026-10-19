import {
  Button,
  Modal,
  Select,
  SimpleGrid,
  Textarea,
  TextInput,
} from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { useEffect, useState } from 'react';
import { useCreateEmployee, useUpdateEmployee } from '@/api/queries';
import { DEPARTMENT_OPTIONS } from '@/config';
import { useIsMobile } from '@/hooks';
import { Department, type IStructurePerson } from '@/interfaces';

type PersonFormModalProps = {
  opened: boolean;
  person?: IStructurePerson;
  onClose: () => void;
};

const PersonFormModal = ({ opened, person, onClose }: PersonFormModalProps) => {
  const isMobile = useIsMobile();
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee();
  const [values, setValues] = useState({
    fullName: '',
    role: '',
    department: Department.OPERATIONS as Department,
    email: '',
    phone: '',
    responsibilities: '',
  });
  const [errors, setErrors] = useState<{
    fullName?: string;
    role?: string;
    email?: string;
  }>({});

  useEffect(() => {
    if (!opened) return;
    setValues({
      fullName: person?.fullName ?? '',
      role: person?.role ?? '',
      department: person?.department ?? Department.OPERATIONS,
      email: person?.email ?? '',
      phone: person?.phone ?? '',
      responsibilities: person?.responsibilities ?? '',
    });
    setErrors({});
  }, [opened, person]);

  const set = (key: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));

  const submit = () => {
    const next: typeof errors = {};
    if (!values.fullName.trim()) next.fullName = 'Emri është i detyrueshëm';
    if (!values.role.trim()) {
      next.role = 'Një titull i shkurtër, p.sh. Inxhinier';
    }
    if (values.email.trim() && !/^\S+@\S+\.\S+$/.test(values.email.trim())) {
      next.email = 'Email i pavlefshëm';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = {
      fullName: values.fullName.trim(),
      role: values.role.trim(),
      department: values.department,
      email: values.email.trim() || null,
      phone: values.phone.trim() || null,
      responsibilities: values.responsibilities.trim() || null,
    };
    if (person) {
      updateEmployee.mutate({ id: person.id, payload }, { onSuccess: onClose });
    } else {
      createEmployee.mutate(payload, { onSuccess: onClose });
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={person ? `Ndrysho ${person.fullName}` : 'Shto një person'}
      size='lg'
      centered
      fullScreen={isMobile}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Emri'
            withAsterisk
            value={values.fullName}
            onChange={(e) => set('fullName')(e.currentTarget.value)}
            error={errors.fullName}
          />
          <TextInput
            label='Titulli'
            withAsterisk
            placeholder='p.sh. Pronar, Inxhinier, Shitje'
            value={values.role}
            onChange={(e) => set('role')(e.currentTarget.value)}
            error={errors.role}
          />
          <Select
            label='Departamenti'
            allowDeselect={false}
            data={DEPARTMENT_OPTIONS}
            value={values.department}
            onChange={(v) => v && set('department')(v)}
          />
          <TextInput
            label='Email-i'
            description='Nevojitet për të marrë raportin'
            value={values.email}
            onChange={(e) => set('email')(e.currentTarget.value)}
            error={errors.email}
          />
          <TextInput
            label='Telefoni'
            value={values.phone}
            onChange={(e) => set('phone')(e.currentTarget.value)}
          />
        </SimpleGrid>
        <Textarea
          mt='sm'
          label='Puna e përditshme'
          placeholder='Çfarë bën në të vërtetë, me fjalët e veta'
          autosize
          minRows={2}
          value={values.responsibilities}
          onChange={(e) => set('responsibilities')(e.currentTarget.value)}
        />
        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createEmployee.isPending || updateEmployee.isPending}
          >
            {person ? 'Ruaj' : 'Shto person'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default PersonFormModal;
