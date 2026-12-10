import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useCreateProject, useUpdateProject } from '@/api/queries';
import { SITE_TYPE_LABELS, STAGE_BY_KEY } from '@/config';
import {
  GridConnection,
  PartnerType,
  ProjectStage,
  SiteType,
  type IProjectDetail,
  type ProjectPayload,
} from '@/interfaces';
import { fazatPlanPath } from '@/features/fazat/routes';
import { useTerreniMe } from '@/features/terreni/queries';
import { projectPath } from '@/routes/paths';
import { projectSchema, type ProjectFormValues } from '@/schema';
import { emptyToNull, formatKw, parseCount, parseDecimal } from '@/utils';

const text = (value: string | null) => value ?? '';
const numberText = (value: number | null) =>
  value == null ? '' : String(value);

const toFormValues = (project?: IProjectDetail): ProjectFormValues => ({
  title: text(project?.title ?? null),
  clientMode: 'existing',
  partnerId: project ? String(project.client.id) : '',
  newClientName: '',
  newClientType: PartnerType.RESIDENTIAL,
  newClientPhone: '',
  siteType: project?.siteType ?? SiteType.HOME,
  siteDescription: text(project?.siteDescription ?? null),
  location: text(project?.location ?? null),
  capacityKw: numberText(project?.capacityKw ?? null),
  batteryKwh: numberText(project?.batteryKwh ?? null),
  valueEur: numberText(project?.valueEur ?? null),
  managerId: project?.manager ? String(project.manager.id) : '',
  stageDueAt: project?.stageDueAt ?? null,
  contactName: text(project?.contactName ?? null),
  contactPhone: text(project?.contactPhone ?? null),
  monthlyConsumptionKwh: numberText(project?.monthlyConsumptionKwh ?? null),
  roofDescription: text(project?.roofDescription ?? null),
  panels: text(project?.panels ?? null),
  inverter: text(project?.inverter ?? null),
  connection: project?.connection ?? GridConnection.ON_GRID,
  installer: text(project?.installer ?? null),
  startDate: project?.startDate ?? null,
  endDate: project?.endDate ?? null,
  notes: text(project?.notes ?? null),
});

/** The client part: an existing partner, or a new one created with it. */
const clientPayload = (
  v: ProjectFormValues,
): Pick<ProjectPayload, 'partnerId' | 'newClient'> =>
  v.clientMode === 'new'
    ? {
        newClient: {
          name: v.newClientName.trim(),
          type: v.newClientType,
          phone: emptyToNull(v.newClientPhone),
        },
      }
    : { partnerId: Number(v.partnerId) };

const toPayload = (v: ProjectFormValues): ProjectPayload => ({
  ...clientPayload(v),
  title: v.title.trim(),
  siteType: v.siteType,
  siteDescription: emptyToNull(v.siteDescription),
  location: emptyToNull(v.location),
  capacityKw: parseDecimal(v.capacityKw),
  batteryKwh: parseDecimal(v.batteryKwh),
  valueEur: parseDecimal(v.valueEur),
  managerId: v.managerId ? Number(v.managerId) : null,
  stageDueAt: v.stageDueAt,
  contactName: emptyToNull(v.contactName),
  contactPhone: emptyToNull(v.contactPhone),
  monthlyConsumptionKwh: parseCount(v.monthlyConsumptionKwh),
  roofDescription: emptyToNull(v.roofDescription),
  panels: emptyToNull(v.panels),
  inverter: emptyToNull(v.inverter),
  connection: v.connection,
  installer: emptyToNull(v.installer),
  startDate: v.startDate,
  endDate: v.endDate,
  notes: emptyToNull(v.notes),
});

/**
 * The create / edit project form: its values, a live sentence saying
 * what will be saved, and the submit. A new project opens its profile
 * right after it is created.
 */
export function useProjectForm({
  project,
  opened,
  onClose,
  clientName,
}: {
  /** Set when editing. */
  project?: IProjectDetail;
  opened: boolean;
  onClose: () => void;
  /** Looks up the picked partner's name for the summary. */
  clientName: (partnerId: string) => string | undefined;
}) {
  const navigate = useNavigate();
  // The owner goes on to step 2, «Fazat dhe përgjegjësit».
  const planOwner = useTerreniMe().access === 'ADMIN';
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: toFormValues(project),
  });
  const { reset, watch, handleSubmit } = form;

  useEffect(() => {
    if (opened) reset(toFormValues(project));
  }, [opened, project, reset]);

  const v = watch();
  const client =
    v.clientMode === 'new' ? v.newClientName.trim() : clientName(v.partnerId);
  const kw = parseDecimal(v.capacityKw);
  const details = [
    client && `për ${client}`,
    SITE_TYPE_LABELS[v.siteType].toLowerCase(),
    v.location.trim() && `në ${v.location.trim()}`,
    kw !== null && `rreth ${formatKw(kw)}`,
  ]
    .filter(Boolean)
    .join(', ');
  const name = v.title.trim() ? `«${v.title.trim()}»` : 'projekti';
  const summary = project
    ? `Do të ruhen ndryshimet e ${name}.`
    : `Do të krijohet ${name}${details ? `, ${details}` : ''}. Fillon te faza 1: ${STAGE_BY_KEY[ProjectStage.REQUEST].label}.${planOwner ? ' Pastaj, hapi 2: fazat dhe përgjegjësit.' : ''}`;

  const submit = handleSubmit((values) => {
    const payload = toPayload(values);
    if (project) {
      updateProject.mutate({ id: project.id, payload }, { onSuccess: onClose });
    } else {
      createProject.mutate(payload, {
        onSuccess: (created) => {
          onClose();
          void navigate(
            planOwner ? fazatPlanPath(created.id) : projectPath(created.id),
          );
        },
      });
    }
  });

  return {
    form,
    summary,
    submit,
    saving: createProject.isPending || updateProject.isPending,
  };
}
