import { useRoles } from './useRoles';

/**
 * Tasks on "Sot" for the signed-in person: the owners (by their title
 * "Pronar") and admins give tasks to the team; everyone with an employee
 * record has their own. The API enforces the same rule.
 */
export function useTaskAccess() {
  const { canAssignTasks, employeeId } = useRoles();
  return { canAssign: canAssignTasks, employeeId };
}
