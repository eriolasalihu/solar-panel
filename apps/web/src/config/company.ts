import { IconAlertTriangle } from '@tabler/icons-react';
import { Department, DependencyType } from '@/interfaces';
import type { StatusLook, Tone } from './tones';

export const DEPARTMENT_LABELS: Record<Department, string> = {
  [Department.MANAGEMENT]: 'Menaxhimi',
  [Department.SALES]: 'Shitja',
  [Department.PROCUREMENT]: 'Prokurimi',
  [Department.OPERATIONS]: 'Operacionet',
  [Department.FINANCE]: 'Financa',
  [Department.MARKETING]: 'Marketingu',
};

export const DEPARTMENT_OPTIONS = Object.values(Department).map((value) => ({
  value,
  label: DEPARTMENT_LABELS[value],
}));

export const DEPENDENCY_TYPE_LABELS: Record<DependencyType, string> = {
  [DependencyType.INTERNAL]: 'I brendshëm',
  [DependencyType.EXTERNAL]: 'I jashtëm',
};

/** Outside waits (customs, grid operator…) stand out from internal ones. */
export const DEPENDENCY_TYPE_TONES: Record<DependencyType, Tone> = {
  [DependencyType.INTERNAL]: 'info',
  [DependencyType.EXTERNAL]: 'warning',
};

/** A person holding too many roles or leading too many phases. */
export const OVERLOADED_LOOK: StatusLook = {
  label: 'I mbingarkuar',
  tone: 'warning',
  icon: IconAlertTriangle,
};
