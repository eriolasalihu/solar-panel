// "Zhbëj" (undo): every change a logged-in user makes (one request = one
// action) can be undone with one click, as long as nobody changed the same
// data afterwards — then the undo is refused and nothing changes.
//
// GET  /undo        → IUndoAction[]  the current user's last actions (newest
//                     first, at most 20, the last 7 days), undone ones included
// POST /undo/:id    → IUndoResult    undoes that action, all or nothing
//                     409 { message } when it can't (Albanian, says why)
//
// Every response to a POST/PATCH/PUT/DELETE that changed data carries the
// header "X-Undo-Id: <id>" (the action just made), so the app can offer
// "Zhbëj" right away.

export interface IUndoAction {
  id: number;
  /** What was done, in words: "Shtoi produktin «Panel 550 W»". */
  label: string;
  /** "3 ndryshime" — how many records it touched. */
  detail: string;
  /** ISO time. */
  createdAt: string;
  /** Set when already undone (ISO time). */
  undoneAt: string | null;
  /** Can it be undone now? */
  undoable: boolean;
  /** Why not, in Albanian (null when undoable). */
  reason: string | null;
}

export interface IUndoResult {
  id: number;
  label: string;
  /** How many records were put back. */
  restored: number;
}
