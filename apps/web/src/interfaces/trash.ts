// "Koshi" (trash): anything deleted in the app can be put back for 30 days.
// Built on the undo record: a delete request's ChangeSet keeps the full
// rows it deleted (cascaded ones too) and the files go to the disk trash.
//
// GET  /trash               → ITrashItem[]  deletions of the last 30 days,
//                             newest first: your own; a stock ADMIN sees
//                             everyone's. Restored ones are included.
// POST /trash/:id/restore   → ITrashRestoreResult, or 409 { message } when
//                             it can't (e.g. a name/code taken since, or what
//                             it belonged to is gone). All or nothing.

export interface ITrashItem {
  /** The deleting action (ChangeSet) id. */
  id: number;
  /** What was deleted: "Fshiu projektin «Hala tregtare»". */
  label: string;
  /** "3 regjistrime" — how many rows come back (with what was attached). */
  detail: string;
  deletedAt: string;
  deletedBy: { id: number; fullName: string } | null;
  /** deletedAt + 30 days. */
  expiresAt: string;
  restoredAt: string | null;
  restorable: boolean;
  /** Why not (Albanian), when not restorable. */
  reason: string | null;
}

export interface ITrashRestoreResult {
  id: number;
  label: string;
  restored: number;
}
