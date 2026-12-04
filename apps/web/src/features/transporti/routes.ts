// The Transporti addresses (docs/transporti). The project's tab lives at
// /projects/:id?tab=transport and Besi's board at /stock?stoku=transporti;
// the request, the return and the plan are pages; the two phone screens
// have their own.

export const TRANSPORTI_PATHS = {
  LOAD: '/transporti/:id/ngarko',
  RECEIVE: '/transporti/:id/prano',
  TRIP: '/transporti/:id',
  DOCUMENT: '/transporti/:id/dokument/:doc',
  /** The field reporter's receipt, inside the reporter's app. */
  FIELD_RECEIVE: '/raportuesi/transporti/:id/prano',
  /** The field reporter's «Kthe material», own project. */
  FIELD_RETURN: '/raportuesi/transporti/projekti/:projectId/kthe',
  PLAN: '/transporti/kerkesat/:id/planifiko',
  REQUEST: '/projects/:projectId/transporti/kerko',
  RETURN: '/projects/:projectId/transporti/kthe',
} as const;

export const loadPath = (id: number) => `/transporti/${id}/ngarko`;
export const receivePath = (id: number) => `/transporti/${id}/prano`;
export const planPath = (requestId: number) =>
  `/transporti/kerkesat/${requestId}/planifiko`;
export const requestPath = (projectId: number) =>
  `/projects/${projectId}/transporti/kerko`;
export const returnPath = (projectId: number) =>
  `/projects/${projectId}/transporti/kthe`;
export const projectTransportPath = (projectId: number) =>
  `/projects/${projectId}?tab=transport`;
export const boardPath = () => '/stock?stoku=transporti';
export const tripPath = (id: number) => `/transporti/${id}`;
export type TripDocument = 'fletedergesa' | 'porosia';
export const documentPath = (id: number, doc: TripDocument) =>
  `/transporti/${id}/dokument/${doc}`;
export const fieldReceivePath = (id: number) =>
  `/raportuesi/transporti/${id}/prano`;
export const fieldReturnPath = (projectId: number) =>
  `/raportuesi/transporti/projekti/${projectId}/kthe`;
