import { useQuery } from '@tanstack/react-query';
import {
  createEmployee,
  createExternalParty,
  createRole,
  deleteEmployee,
  deleteExternalParty,
  deleteRole,
  getCompanyStructure,
  getEmployees,
  getRoles,
  updateEmployee,
  updateExternalParty,
  updateRole,
  type ExternalPartyPayload,
  type RolePayload,
} from '@/api/services';
import type { EmployeePayload } from '@/interfaces';
import { useApiMutation } from './useApiMutation';

export const useCompanyStructure = () =>
  useQuery({
    queryKey: ['company', 'structure'],
    queryFn: getCompanyStructure,
  });

/** Everyone, for "owner" / "assignee" pickers. */
/** `enabled` false keeps it idle (e.g. while its dialog is closed). */
export const useEmployees = (enabled = true) =>
  useQuery({
    queryKey: ['company', 'employees'],
    queryFn: getEmployees,
    enabled,
  });

export const useRoles = () =>
  useQuery({ queryKey: ['company', 'roles'], queryFn: getRoles });

// People and roles change who owns deals, phases and tasks, so every
// company edit refreshes the operational screens too.

export const useCreateEmployee = () =>
  useApiMutation({
    mutationFn: (payload: EmployeePayload) => createEmployee(payload),
    invalidate: 'operations',
    successMessage: 'Personi u shtua',
  });

export const useUpdateEmployee = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<EmployeePayload>;
    }) => updateEmployee(id, payload),
    invalidate: 'operations',
    successMessage: 'Personi u ndryshua',
  });

export const useDeleteEmployee = () =>
  useApiMutation({
    mutationFn: deleteEmployee,
    invalidate: 'operations',
    successMessage: 'Personi u hoq',
  });

export const useCreateRole = () =>
  useApiMutation({
    mutationFn: (payload: RolePayload) => createRole(payload),
    invalidate: 'operations',
    successMessage: 'Roli u shtua',
  });

export const useUpdateRole = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<RolePayload>;
    }) => updateRole(id, payload),
    invalidate: 'operations',
    successMessage: 'Roli u ndryshua',
  });

export const useDeleteRole = () =>
  useApiMutation({
    mutationFn: deleteRole,
    invalidate: 'operations',
    successMessage: 'Roli u hoq',
  });

export const useCreateExternalParty = () =>
  useApiMutation({
    mutationFn: (payload: ExternalPartyPayload) => createExternalParty(payload),
    invalidate: 'operations',
    successMessage: 'Pala e jashtme u shtua',
  });

export const useUpdateExternalParty = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<ExternalPartyPayload>;
    }) => updateExternalParty(id, payload),
    invalidate: 'operations',
    successMessage: 'Pala e jashtme u ndryshua',
  });

export const useDeleteExternalParty = () =>
  useApiMutation({
    mutationFn: deleteExternalParty,
    invalidate: 'operations',
    successMessage: 'Pala e jashtme u hoq',
  });
