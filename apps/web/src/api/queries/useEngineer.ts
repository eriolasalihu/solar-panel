import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import {
  advanceEngineerPhase,
  confirmMaterialPickup,
  createAgendaItem,
  addEngineerNotePhotos,
  createEngineerNote,
  deleteEngineerNote,
  deleteEngineerNotePhoto,
  createFieldReport,
  downloadOffer,
  getCalcSettings,
  getCalculations,
  getEngineerNotes,
  getEngineerProject,
  getEngineerProjects,
  getEngineerStock,
  getEngineerToday,
  getSolarCatalog,
  requestMaterial,
  reserveFromCalculation,
  saveCalcSettings,
  saveCalculation,
  updateEngineerNote,
  updateEngineerTask,
} from '@/api/services';
import { ENGINEER_TEXT, PHASE_LABELS } from '@/config';
import type {
  FieldReportPayload,
  ISolarCalculation,
  SolarCalculationPayload,
} from '@/interfaces';
import { forProject, pluralize } from '@/utils';
import { useApiMutation } from './useApiMutation';
import { useUploadProgress } from './useUploadProgress';

// Everything of the engineer's workspace lives under 'engineer': a change
// on one screen (a ticked item, a confirmed pickup) shows on the others.
// The same projects show in the projects workspace, so those refresh too;
// material requests also change the stock module.
const ENGINEER = [['engineer'], ['projects']] as const;
const ENGINEER_AND_STOCK = [...ENGINEER, ['stock']] as const;

const requestsSent = (count: number) =>
  `${pluralize(count, 'kërkesë u dërgua', 'kërkesa u dërguan')} te Besi.`;

export const useEngineerToday = () =>
  useQuery({ queryKey: ['engineer', 'today'], queryFn: getEngineerToday });

export const useEngineerProjects = () =>
  useQuery({
    queryKey: ['engineer', 'projects'],
    queryFn: getEngineerProjects,
  });

/** One project; idle while `id` is null. */
export const useEngineerProject = (id: number | null) =>
  useQuery({
    queryKey: ['engineer', 'project', id],
    queryFn: id === null ? skipToken : () => getEngineerProject(id),
  });

export const useEngineerStock = () =>
  useQuery({ queryKey: ['engineer', 'stock'], queryFn: getEngineerStock });

export const useSolarCatalog = () =>
  useQuery({ queryKey: ['engineer', 'catalog'], queryFn: getSolarCatalog });

export const useCalcSettings = () =>
  useQuery({ queryKey: ['engineer', 'settings'], queryFn: getCalcSettings });

/** A project's saved calculations (its offers). */
export const useCalculations = (projectId: number) =>
  useQuery({
    queryKey: ['engineer', 'calculations', projectId],
    queryFn: () => getCalculations(projectId),
  });

export const useUpdateEngineerTask = () =>
  useApiMutation({ mutationFn: updateEngineerTask, invalidate: ENGINEER });

export const useAdvanceEngineerPhase = () =>
  useApiMutation({
    mutationFn: advanceEngineerPhase,
    invalidate: ENGINEER,
    successMessage: (project) =>
      project.finished
        ? `${project.name} u dorëzua. Projekti u mbyll.`
        : `${project.name} kaloi te «${PHASE_LABELS[project.phase]}».`,
  });

/** The field report's upload, with its progress (0–100, null when idle). */
export function useCreateFieldReport() {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: (payload: FieldReportPayload) =>
      createFieldReport(payload, setProgress),
    onSettled: reset,
    invalidate: ENGINEER,
    successMessage: ENGINEER_TEXT.reportSent,
  });
  return { ...mutation, progress };
}

export const useRequestMaterial = () =>
  useApiMutation({
    mutationFn: requestMaterial,
    invalidate: ENGINEER_AND_STOCK,
    successMessage: (requests) => requestsSent(requests.length),
  });

export const useConfirmMaterialPickup = () =>
  useApiMutation({
    mutationFn: confirmMaterialPickup,
    invalidate: ENGINEER_AND_STOCK,
    successMessage: (request) =>
      `${request.itemName} u shkarkua nga depoja${forProject(request)}.`,
  });

export const useCreateAgendaItem = () =>
  useApiMutation({
    mutationFn: createAgendaItem,
    invalidate: ENGINEER,
    successMessage: (item) => `«${item.title}» u shtua në agjendë.`,
  });

export const useSaveCalcSettings = () =>
  useApiMutation({
    mutationFn: saveCalcSettings,
    invalidate: [['engineer']],
    successMessage: ENGINEER_TEXT.settingsSaved,
  });

/** A saved offer's PDF, fetched with the login. */
export const useOpenOffer = () => useApiMutation({ mutationFn: downloadOffer });

/**
 * Saves a calculation once per set of inputs: "Krijo ofertën PDF" then
 * "Rezervo materialin" on the same numbers reuse the same calculation.
 */
function useSaveCalculationOnce() {
  const last = useRef<{ key: string; calculation: ISolarCalculation } | null>(
    null,
  );
  return async (payload: SolarCalculationPayload) => {
    const key = JSON.stringify(payload);
    if (last.current?.key === key) return last.current.calculation;
    const calculation = await saveCalculation(payload);
    last.current = { key, calculation };
    return calculation;
  };
}

/**
 * "Kalkulo"'s two buttons: save the calculation, then fetch its offer PDF
 * or reserve its material. Saving it for a project closes the project's
 * "Kalkulimi i sistemit".
 */
export function useCalculationActions() {
  const save = useSaveCalculationOnce();
  const offer = useApiMutation({
    mutationFn: async (payload: SolarCalculationPayload) =>
      downloadOffer((await save(payload)).id),
    invalidate: ENGINEER,
  });
  const reserve = useApiMutation({
    mutationFn: async (payload: SolarCalculationPayload) =>
      reserveFromCalculation((await save(payload)).id),
    invalidate: ENGINEER_AND_STOCK,
    successMessage: (requests) => requestsSent(requests.length),
  });
  return { offer, reserve };
}

// ---------- Notebook ("Shënime") ----------

const NOTES = [['engineer', 'notes']] as const;

/** The writer's notes; the last list stays while a new search loads. */
export const useEngineerNotes = (search: string) =>
  useQuery({
    queryKey: ['engineer', 'notes', search],
    queryFn: () => getEngineerNotes(search),
    placeholderData: keepPreviousData,
  });

export const useCreateEngineerNote = () =>
  useApiMutation({
    mutationFn: createEngineerNote,
    invalidate: NOTES,
    successMessage: (note) =>
      note.body || note.title
        ? 'Shënimi u ruajt.'
        : 'Fotoja u ruajt si shënim. Shtypeni për t’i shtuar tekst.',
  });

export const useUpdateEngineerNote = () =>
  useApiMutation({
    mutationFn: updateEngineerNote,
    invalidate: NOTES,
  });

export const useDeleteEngineerNote = () =>
  useApiMutation({
    mutationFn: deleteEngineerNote,
    invalidate: NOTES,
    successMessage: 'Shënimi u fshi.',
  });

export const useAddEngineerNotePhotos = () =>
  useApiMutation({
    mutationFn: addEngineerNotePhotos,
    invalidate: NOTES,
  });

export const useDeleteEngineerNotePhoto = () =>
  useApiMutation({
    mutationFn: deleteEngineerNotePhoto,
    invalidate: NOTES,
  });
