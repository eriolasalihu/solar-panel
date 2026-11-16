import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useCustomsStock, useProjects, useStockProducts } from '@/api/queries';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { SITE_TYPE_LABELS } from '@/config';
import {
  cancelReleaseRequest,
  completeReleaseStep,
  createRelease,
  loadCustomsState,
  rejectReleaseRequest,
  reserveForProject,
  type RealCustomsInput,
} from '../api/customsApi';
import type { StepInput } from '../model/customsMath';
import { todayIso } from '../model/customsText';
import type {
  CustomsReservation,
  CustomsState,
  IsoDay,
  ProjectRef,
  ReleaseRequest,
} from '../model/types';

const CUSTOMS_KEY = ['stock', 'customs', 'board'] as const;
const INVALIDATE = [CUSTOMS_KEY] as const;

export interface ProjectChoice extends ProjectRef {
  /** The project's own deadline (its stage's due day), when it has one. */
  dueOn: IsoDay | null;
}

export interface CustomsData {
  state: CustomsState | null;
  projects: ProjectChoice[];
  today: IsoDay;
  isLoading: boolean;
  isError: boolean;
  /** When the numbers were last read (ms). */
  updatedAt: number;
}

/**
 * The customs stock for the three screens: the real products in customs
 * (with watts and supplier) and the real projects, joined with the
 * shipments, reservations and releases (mock in this round).
 */
export function useCustoms(): CustomsData {
  const rows = useCustomsStock();
  const products = useStockProducts();
  const projectList = useProjects();
  const today = todayIso();

  const projects = useMemo<ProjectChoice[]>(
    () =>
      (projectList.data ?? []).map((p) => ({
        id: p.id,
        title: p.title,
        kind: SITE_TYPE_LABELS[p.siteType]?.toLowerCase() ?? null,
        dueOn: p.stageDueAt ? p.stageDueAt.slice(0, 10) : null,
      })),
    [projectList.data],
  );

  const input = useMemo<RealCustomsInput | null>(() => {
    if (!rows.data) {
      return null;
    }
    const byId = new Map((products.data ?? []).map((p) => [p.id, p]));
    return {
      today,
      projects: projects.map(({ id, title, kind }) => ({ id, title, kind })),
      products: rows.data.map((row) => {
        const product = byId.get(row.product.id);
        return {
          id: row.product.id,
          name: row.product.name,
          sku: row.product.sku,
          watts: product?.powerWatts ?? null,
          supplier: product?.supplier?.name ?? null,
          quantity: row.quantity,
          lastAt: row.lastAt,
        };
      }),
    };
  }, [rows.data, products.data, projects, today]);

  // Waits for the projects and products too, so the picture is built once.
  const ready = input !== null && !products.isLoading && !projectList.isLoading;
  const board = useQuery({
    queryKey: [...CUSTOMS_KEY, input],
    queryFn: () => loadCustomsState(input as RealCustomsInput),
    enabled: ready,
    // When the real stock or the projects refresh, the key changes: keep
    // showing the last picture meanwhile, so an open form is not emptied.
    placeholderData: keepPreviousData,
  });

  return {
    state: board.data ?? null,
    projects,
    today,
    isLoading: rows.isLoading || (ready ? board.isLoading : !rows.isError),
    isError: rows.isError || board.isError,
    updatedAt: Math.max(rows.dataUpdatedAt, board.dataUpdatedAt),
  };
}

export const useCreateRelease = () =>
  useApiMutation({
    mutationFn: (request: ReleaseRequest) => createRelease(request),
    invalidate: INVALIDATE,
    offerUndo: false,
    successMessage: (release) => `Kërkesa ${release.number} u dërgua te Besi`,
  });

export const useCompleteStep = () =>
  useApiMutation({
    mutationFn: ({
      number,
      ...input
    }: { number: string } & Omit<StepInput, 'at'>) =>
      completeReleaseStep(number, input),
    invalidate: INVALIDATE,
    offerUndo: false,
    successMessage: 'Hapi u shënua si i kryer',
  });

export const useRejectRelease = () =>
  useApiMutation({
    mutationFn: ({ number, reason }: { number: string; reason: string }) =>
      rejectReleaseRequest(number, reason),
    invalidate: INVALIDATE,
    offerUndo: false,
    successMessage: 'Kërkesa u refuzua',
  });

export const useCancelRelease = () =>
  useApiMutation({
    mutationFn: (number: string) => cancelReleaseRequest(number),
    invalidate: INVALIDATE,
    offerUndo: false,
    successMessage: 'Kërkesa u anulua',
  });

export const useReserve = () =>
  useApiMutation({
    mutationFn: (
      reservation: Omit<CustomsReservation, 'id' | 'releaseNumber'>,
    ) => reserveForProject(reservation),
    invalidate: INVALIDATE,
    offerUndo: false,
    successMessage: 'Sasia u rezervua për projektin',
  });
