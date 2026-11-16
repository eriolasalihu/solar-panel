import { useMemo, useState } from 'react';
import type { CustomsRequestPrefill } from '@/routes/paths';
import { siteReceivers } from '../api/customsApi';
import {
  allocate,
  clampQuantity,
  customsSum,
  freeAfterRequest,
  kwpOf,
  requestLimit,
} from '../model/customsMath';
import type {
  CustomsProduct,
  CustomsState,
  CustomsSum,
  Destination,
  IsoDay,
  ReleaseRequest,
} from '../model/types';
import type { ProjectChoice } from './useCustoms';

/** The quantity buttons move in steps of 50. */
export const QUANTITY_STEP = 50;
export const QUICK_QUANTITIES = [100, 250, 500];

/** The people who may receive on site (mock in this round). */
export const RECEIVERS = siteReceivers();

interface FormValues {
  productId: number | null;
  quantity: number;
  destination: Destination;
  projectId: number | null;
  receiver: string | null;
  /** True: the project's own deadline; false: the picked day. */
  useProjectDate: boolean;
  pickedDate: string;
  reservationId: number | null;
}

export interface ReleaseForm {
  values: FormValues;
  product: CustomsProduct | null;
  project: ProjectChoice | null;
  /** The most this request may ask for. */
  limit: number;
  /** Free pieces of the chosen product left in customs after the request. */
  remaining: number;
  /** The project's own deadline, when it has one that has not passed. */
  deadline: IsoDay | null;
  kwp: number;
  /** Null when the product has no customs settings. */
  sum: CustomsSum | null;
  /** The shipments the goods come from, oldest first. */
  takenFrom: { shipment: string; quantity: number }[];
  neededOn: IsoDay | null;
  /** Free pieces per product, for the product cards. */
  freeOf: (productId: number) => number;
  /** Why the request cannot be sent yet; null when it can. */
  problem: string | null;
  setProduct: (productId: number) => void;
  setQuantity: (quantity: number) => void;
  stepQuantity: (direction: 1 | -1) => void;
  setDestination: (destination: Destination) => void;
  setProject: (projectId: number) => void;
  setReceiver: (receiver: string) => void;
  useProjectDeadline: () => void;
  pickDate: (day: string) => void;
  /** The request as it would be sent; null while something is missing. */
  toRequest: (by: ReleaseRequest['requestedBy']) => ReleaseRequest | null;
}

const start = (
  state: CustomsState,
  projects: ProjectChoice[],
  prefill: CustomsRequestPrefill,
  draft: ReleaseRequest | null,
): FormValues => {
  const hasPrefill = Object.keys(prefill).length > 0;
  if (!hasPrefill && draft) {
    return {
      productId: draft.productId,
      quantity: draft.quantity,
      destination: draft.destination,
      projectId: draft.project?.id ?? null,
      receiver: draft.receiver,
      useProjectDate: false,
      pickedDate: draft.neededOn ?? '',
      reservationId: draft.reservationId,
    };
  }
  const known = (id: number | undefined) =>
    state.products.some((p) => p.id === id) ? (id as number) : null;
  const productId =
    known(prefill.productId) ??
    state.products.find((p) => requestLimit(p.id, null, state) > 0)?.id ??
    state.products[0]?.id ??
    null;
  const projectId =
    projects.find((p) => p.id === prefill.projectId)?.id ?? null;
  const reservation = state.reservations.find(
    (r) =>
      r.id === prefill.reservationId &&
      r.productId === productId &&
      r.releaseNumber === null &&
      r.project.id === projectId &&
      (prefill.destination ?? 'site') === 'site',
  );
  const reservationId = reservation?.id ?? null;
  return {
    productId,
    quantity:
      productId === null
        ? 0
        : clampQuantity(
            prefill.quantity ?? 0,
            requestLimit(productId, reservationId, state),
          ),
    destination: prefill.destination ?? 'site',
    projectId,
    receiver: RECEIVERS[0] ?? null,
    // A reservation carries the day it is needed; else the project's own.
    useProjectDate: !reservation,
    pickedDate: reservation?.neededOn ?? '',
    reservationId,
  };
};

/**
 * The state of "Zhdogano dhe dërgo": what leaves customs and where it
 * goes, with the numbers that follow from it (kWp, what stays in customs,
 * the customs sum), recomputed on every change.
 */
export function useReleaseForm(
  state: CustomsState,
  projects: ProjectChoice[],
  prefill: CustomsRequestPrefill,
  draft: ReleaseRequest | null,
  today: IsoDay,
): ReleaseForm {
  const [values, setValues] = useState<FormValues>(() =>
    start(state, projects, prefill, draft),
  );
  const patch = (change: Partial<FormValues>) =>
    setValues((current) => ({ ...current, ...change }));

  return useMemo(() => {
    const product =
      state.products.find((p) => p.id === values.productId) ?? null;
    const project = projects.find((p) => p.id === values.projectId) ?? null;
    const limit = product
      ? requestLimit(product.id, values.reservationId, state)
      : 0;
    const quantity = clampQuantity(values.quantity, limit);
    const settings = product ? state.settings[product.id] : undefined;
    const onSite = values.destination === 'site';
    // The project's own deadline only when it has one that has not
    // passed; else the picked day.
    const deadline =
      project?.dueOn && project.dueOn >= today ? project.dueOn : null;
    const byProject = values.useProjectDate && deadline !== null;
    // The reservation this request fulfils, while it still fits: a site
    // request for the reservation's own project.
    const reservation = state.reservations.find(
      (r) => r.id === values.reservationId && r.releaseNumber === null,
    );
    const fits = (destination: Destination, projectId: number | null) =>
      reservation !== undefined &&
      destination === 'site' &&
      reservation.project.id === projectId;
    const keepReservation = (
      destination: Destination,
      projectId: number | null,
    ) => (fits(destination, projectId) ? values.reservationId : null);
    const neededOn = byProject ? deadline : values.pickedDate || null;

    let problem: string | null = null;
    if (!product) {
      problem = 'Zgjidh produktin.';
    } else if (quantity === 0) {
      problem = 'Shkruaj sasinë që del nga dogana.';
    } else if (onSite && !project) {
      problem = 'Zgjidh projektin.';
    } else if (onSite && !values.receiver) {
      problem = 'Zgjidh kush e pranon në terren.';
    } else if (onSite && !neededOn) {
      problem = 'Zgjidh datën kur duhet në terren.';
    } else if (onSite && neededOn !== null && neededOn < today) {
      problem = 'Data kur duhet në terren ka kaluar. Zgjidh një datë tjetër.';
    }

    return {
      values: { ...values, quantity, useProjectDate: byProject },
      product,
      project,
      limit,
      remaining: product
        ? freeAfterRequest(product.id, quantity, values.reservationId, state)
        : 0,
      deadline,
      kwp: kwpOf(quantity, product?.watts ?? null),
      sum: settings ? customsSum(quantity, settings) : null,
      takenFrom: product ? allocate(product.id, quantity, state) : [],
      neededOn,
      freeOf: (productId) =>
        requestLimit(
          productId,
          productId === values.productId ? values.reservationId : null,
          state,
        ),
      problem,
      setProduct: (productId) => {
        // Another product: the reservation no longer applies, and the
        // quantity is kept, capped at what that product has free.
        const reservationId =
          productId === values.productId ? values.reservationId : null;
        patch({
          productId,
          reservationId,
          quantity: clampQuantity(
            quantity,
            requestLimit(productId, reservationId, state),
          ),
        });
      },
      setQuantity: (next) => patch({ quantity: clampQuantity(next, limit) }),
      stepQuantity: (direction) =>
        patch({
          quantity: clampQuantity(quantity + direction * QUANTITY_STEP, limit),
        }),
      // Away from the reservation's project or site: the request no
      // longer fulfils it, so its quantity is no longer this request's.
      setDestination: (destination) => {
        const reservationId = keepReservation(destination, values.projectId);
        patch({
          destination,
          reservationId,
          quantity: product
            ? clampQuantity(
                quantity,
                requestLimit(product.id, reservationId, state),
              )
            : 0,
        });
      },
      setProject: (projectId) => {
        const reservationId = keepReservation(values.destination, projectId);
        patch({
          projectId,
          reservationId,
          quantity: product
            ? clampQuantity(
                quantity,
                requestLimit(product.id, reservationId, state),
              )
            : 0,
        });
      },
      setReceiver: (receiver) => patch({ receiver }),
      useProjectDeadline: () => patch({ useProjectDate: true }),
      pickDate: (day) => patch({ useProjectDate: false, pickedDate: day }),
      toRequest: (by) =>
        product && quantity > 0
          ? {
              productId: product.id,
              quantity,
              destination: values.destination,
              project:
                onSite && project
                  ? { id: project.id, title: project.title, kind: project.kind }
                  : null,
              receiver: onSite ? values.receiver : null,
              neededOn: onSite ? neededOn : null,
              reservationId: values.reservationId,
              requestedBy: by,
            }
          : null,
    };
  }, [values, state, projects, today]);
}
