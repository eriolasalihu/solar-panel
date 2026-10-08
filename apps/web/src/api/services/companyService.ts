import { apiClient } from '@/api/client';
import type {
  EmployeePayload,
  ICompanyRole,
  ICompanyStructure,
  IEmployee,
  IExternalParty,
} from '@/interfaces';

export async function getCompanyStructure(): Promise<ICompanyStructure> {
  const { data } = await apiClient.get<ICompanyStructure>('/company/structure');
  return data;
}

export async function getEmployees(): Promise<IEmployee[]> {
  const { data } = await apiClient.get<IEmployee[]>('/employees');
  return data;
}

export async function createEmployee(payload: EmployeePayload) {
  const { data } = await apiClient.post<IEmployee>('/employees', payload);
  return data;
}

export async function updateEmployee(
  id: number,
  payload: Partial<EmployeePayload>,
) {
  const { data } = await apiClient.patch<IEmployee>(
    `/employees/${id}`,
    payload,
  );
  return data;
}

export async function deleteEmployee(id: number): Promise<void> {
  await apiClient.delete(`/employees/${id}`);
}

export async function getRoles(): Promise<ICompanyRole[]> {
  const { data } = await apiClient.get<ICompanyRole[]>('/roles');
  return data;
}

export type RolePayload = Pick<
  ICompanyRole,
  'name' | 'description' | 'employeeId'
>;

export async function createRole(payload: RolePayload) {
  const { data } = await apiClient.post<ICompanyRole>('/roles', payload);
  return data;
}

export async function updateRole(id: number, payload: Partial<RolePayload>) {
  const { data } = await apiClient.patch<ICompanyRole>(`/roles/${id}`, payload);
  return data;
}

export async function deleteRole(id: number): Promise<void> {
  await apiClient.delete(`/roles/${id}`);
}

export type ExternalPartyPayload = Pick<
  IExternalParty,
  'name' | 'description' | 'managedById'
>;

export async function createExternalParty(payload: ExternalPartyPayload) {
  const { data } = await apiClient.post<IExternalParty>(
    '/external-parties',
    payload,
  );
  return data;
}

export async function updateExternalParty(
  id: number,
  payload: Partial<ExternalPartyPayload>,
) {
  const { data } = await apiClient.patch<IExternalParty>(
    `/external-parties/${id}`,
    payload,
  );
  return data;
}

export async function deleteExternalParty(id: number): Promise<void> {
  await apiClient.delete(`/external-parties/${id}`);
}
