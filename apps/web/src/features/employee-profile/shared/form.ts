import type { FormEvent } from 'react';

// What every profile dialog shares: the files they take, their open/close
// props and the submit wrapper. One place, so the dialogs cannot drift.

/** Contracts, annexes and certificates: PDF, photos or Word. */
export const ACCEPT =
  'application/pdf,image/jpeg,image/png,image/webp,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** A doctor's paper for an absence: PDF or a photo. */
export const PAPER_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';

export type Close = { opened: boolean; onClose: () => void };

/** Stops the page reload and runs the dialog's save. */
export const submit = (fn: () => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  fn();
};

export const trim = (v: string) => v.trim();
