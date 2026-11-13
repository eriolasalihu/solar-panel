import type { QueryClient } from '@tanstack/react-query';

// Projects, tasks, meetings and waiting items feed each other's screens:
// Overview counts, Company structure load, the weekly report,
// a project's profile. After any change, refresh all of them.
const OPERATION_KEYS = [
  'projects',
  'tasks',
  'dependencies',
  'meetings',
  'company',
  'reports',
  // Won projects and their value feed the finance summary.
  'finance',
  // A stage moved by hand shows on the project's Terreni header.
  'terreni',
];

export const invalidateOperations = (queryClient: QueryClient) =>
  Promise.all(
    OPERATION_KEYS.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
