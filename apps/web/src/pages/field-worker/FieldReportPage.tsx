import { Button, Text, Textarea, Title, UnstyledButton } from '@mantine/core';
import {
  IconArrowLeft,
  IconCloudDownload,
  IconRefresh,
  IconSend,
} from '@tabler/icons-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Callout,
  EmptyState,
  LoadState,
  UploadProgress,
} from '@/components/common';
import {
  CameraButtons,
  DraftPhotoGrid,
  DraftSaveStatus,
  NeedLines,
  PhaseTiles,
  ReportFieldInput,
  ReportSection,
  SentScreen,
  VoiceNote,
  ZonePicker,
} from '@/components/field';
import { FIELD_MAX_PHOTOS, FIELD_TEXT, fieldPhaseName } from '@/config';
import { useFieldReportForm, useOnline, type FieldReportDay } from '@/hooks';
import { FieldReportStatus, ReportFieldType } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { fieldReopenedBy, formatSavedAt } from '@/utils';

const TEXTAREA = {
  input: 'text-lg leading-relaxed',
};

const DAYS: { value: FieldReportDay; label: string }[] = [
  { value: 'today', label: 'Sot' },
  { value: 'yesterday', label: 'Dje' },
];

/** Scrolls a section into view (a missing answer, the error). */
const reveal = (id: string) =>
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/**
 * /terren/raporto/:projectId — the daily report on ONE screen, built
 * from the process template: phase (sketch tiles, only those in
 * progress), zone (block + rows), the phase's own fields, "Çka u krye
 * sot" (prefilled), photos (camera first, time + place automatic),
 * problems, needs, plan for tomorrow and an optional voice message.
 * Everything is kept on the phone as it is typed; a failed send keeps it
 * and offers "provo përsëri". `?report=` fixes a returned report.
 */
const FieldReportPage = () => {
  const { projectId: param } = useParams();
  const [search] = useSearchParams();
  const projectId = Number(param);
  const reportId = Number(search.get('report')) || null;
  const online = useOnline();
  const form = useFieldReportForm(projectId, reportId);
  const { draft, template, errors } = form;
  const { text } = draft;

  if (form.sentNow) return <SentScreen report={form.sentNow} />;

  const send = () => {
    const problem = form.send();
    if (problem) reveal(problem);
  };

  const ready = !form.loading && form.project !== null;

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex items-start gap-2'>
        <Button
          component={Link}
          to={ROUTE_PATHS.TERREN}
          variant='subtle'
          color='navy'
          h={48}
          px={8}
          aria-label='Kthehu te projektet'
        >
          <IconArrowLeft size={28} />
        </Button>
        <div className='min-w-0'>
          <Title
            order={1}
            className='text-2xl font-bold leading-tight text-navy-fg'
          >
            {!form.editing
              ? 'Raporti i ditës'
              : form.editing.status === FieldReportStatus.RETURNED
                ? 'Rregullo raportin'
                : 'Ndrysho raportin'}
          </Title>
          {form.project && (
            <Text className='text-lg text-secondary'>{form.project.title}</Text>
          )}
        </div>
      </div>

      <LoadState
        loading={form.loading}
        error={form.loadError ? FIELD_TEXT.loadError : null}
        empty={
          !form.loading && !form.project ? (
            <EmptyState title='Projekti nuk u gjet'>
              Ky projekt nuk është në listën tënde. Kthehu te projektet.
            </EmptyState>
          ) : form.editMissing ? (
            <EmptyState title='Raporti nuk u gjet'>
              Ky raport nuk mund të ndryshohet më. Shiko «Raportet e mia».
            </EmptyState>
          ) : form.phases.length === 0 ? (
            <EmptyState title='Asnjë fazë në punë'>
              Asnjë fazë e këtij projekti nuk është në punë sot. Fol me
              inxhinierin.
            </EmptyState>
          ) : null
        }
      >
        {ready && (
          <div className='flex flex-col gap-4'>
            {/* A reopened report is RETURNED with the reason as its note:
                shown like any return, with who reopened it. */}
            {form.editing?.reviewNote && (
              <Callout
                tone='danger'
                title={
                  fieldReopenedBy(form.editing)
                    ? `U rihap nga ${fieldReopenedBy(form.editing)}:`
                    : 'Inxhinieri shkruan:'
                }
              >
                <span className='text-lg'>{form.editing.reviewNote}</span>
              </Callout>
            )}

            {!form.editing && (
              <div
                role='radiogroup'
                aria-label='Raporti për'
                className='flex items-center gap-2'
              >
                <span className='text-lg font-semibold text-secondary'>
                  Raporti për:
                </span>
                {DAYS.map(({ value, label }) => (
                  <UnstyledButton
                    key={value}
                    role='radio'
                    aria-checked={form.day === value}
                    onClick={() => form.setDay(value)}
                    className={`min-h-12 rounded-xl px-5 text-lg font-bold ring-2 ${
                      form.day === value
                        ? 'bg-navy text-on-navy ring-navy'
                        : 'bg-surface text-default ring-line'
                    }`}
                  >
                    {label}
                  </UnstyledButton>
                ))}
              </div>
            )}

            <ReportSection
              id='phase'
              title='Faza'
              hint={
                form.phase
                  ? fieldPhaseName(form.phase)
                  : 'Prek fazën ku punuat sot.'
              }
              error={errors['phase']}
            >
              <PhaseTiles
                phases={form.phases}
                value={form.phase}
                onChange={form.pickPhase}
              />
            </ReportSection>

            {form.phase && !template && (
              <Callout tone='danger' title={FIELD_TEXT.loadError} />
            )}

            {template && draft.ready && (
              <>
                {/* The phone had nothing, the server had the text: say so,
                    since the photos (kept on the old phone) aren't back. */}
                {draft.restoredAt && (
                  <Callout tone='info' icon={IconCloudDownload} role='status'>
                    <span className='text-base'>
                      U rikthye drafti i ruajtur më{' '}
                      {formatSavedAt(draft.restoredAt)}.
                      {draft.files.length === 0 &&
                        ' Fotot mbeten në telefonin ku u bënë: shtoji përsëri nëse duhen.'}
                    </span>
                  </Callout>
                )}

                {form.project && form.project.layoutBlocks.length > 0 && (
                  <ReportSection
                    id='zone'
                    title='Ku punuat?'
                    hint='Blloku dhe rreshtat, si në plan.'
                    error={errors['zone']}
                  >
                    <ZonePicker
                      blocks={form.project.layoutBlocks}
                      value={text.zone}
                      onChange={(zone) => draft.update({ zone })}
                    />
                  </ReportSection>
                )}

                {form.fields.length > 0 && (
                  <ReportSection
                    id='fields'
                    title='Numrat e sotëm'
                    error={errors['fields']}
                  >
                    <div className='flex flex-col gap-6'>
                      {form.fields.map((field) => (
                        <ReportFieldInput
                          key={field.key}
                          field={field}
                          value={text.values[field.key]}
                          onChange={(value) => draft.setValue(field.key, value)}
                          total={
                            field.key === form.progressField?.key
                              ? form.total
                              : null
                          }
                          files={draft.files.filter(
                            (f) => f.fieldKey === field.key,
                          )}
                          onAddFiles={(files) =>
                            field.type === ReportFieldType.FILE
                              ? form.addDocuments(field.key, files)
                              : void form.addPhotos('PHOTO', field.key, files)
                          }
                          onRemoveFile={draft.removeFile}
                          photosFull={form.photosFull('PHOTO')}
                        />
                      ))}
                    </div>
                  </ReportSection>
                )}

                <ReportSection
                  id='work'
                  title='Çka u krye sot'
                  hint={
                    text.workDoneTouched
                      ? undefined
                      : 'Plotësohet vetë nga numri. Mund ta ndryshosh.'
                  }
                  error={errors['work']}
                >
                  <Textarea
                    aria-label='Çka u krye sot'
                    autosize
                    minRows={2}
                    size='lg'
                    value={form.workDone}
                    onChange={(e) => form.setWorkDone(e.currentTarget.value)}
                    placeholder='p.sh. 86 shtylla të ngulura në rreshtat 10–14'
                    classNames={TEXTAREA}
                  />
                </ReportSection>

                <ReportSection
                  id='photos'
                  title='Foto'
                  hint={
                    form.editing?.photos.length
                      ? `${form.editing.photos.length} foto të dërguara më parë mbeten. Shto ato që mungojnë.`
                      : `3–5 foto të punës. Ora dhe vendi ruhen vetë. (${draft.filesOf('PHOTO').length} nga ${FIELD_MAX_PHOTOS})`
                  }
                >
                  <DraftPhotoGrid
                    files={draft.filesOf('PHOTO')}
                    onRemove={draft.removeFile}
                  />
                  <CameraButtons
                    onFiles={(files) =>
                      void form.addPhotos('PHOTO', null, files)
                    }
                    disabled={form.photosFull('PHOTO')}
                    label={
                      draft.filesOf('PHOTO').length ? 'Shto foto' : 'Bëj foto'
                    }
                  />
                  {form.preparing && (
                    <Text className='text-base text-secondary'>
                      Duke përgatitur fotot…
                    </Text>
                  )}
                </ReportSection>

                <ReportSection
                  id='problems'
                  title='Probleme'
                  hint='Nëse s’ka, lëre bosh.'
                >
                  <Textarea
                    aria-label='Probleme'
                    autosize
                    minRows={2}
                    size='lg'
                    value={text.problems}
                    onChange={(e) =>
                      draft.update({ problems: e.currentTarget.value })
                    }
                    placeholder='p.sh. 2 shtylla me gur në rreshtin 12'
                    classNames={TEXTAREA}
                  />
                  <DraftPhotoGrid
                    files={draft.filesOf('PROBLEM_PHOTO')}
                    onRemove={draft.removeFile}
                  />
                  <CameraButtons
                    onFiles={(files) =>
                      void form.addPhotos('PROBLEM_PHOTO', null, files)
                    }
                    disabled={form.photosFull('PROBLEM_PHOTO')}
                    label='Foto problemi'
                  />
                </ReportSection>

                <ReportSection id='needs' title='Çka nevojitet'>
                  <Textarea
                    aria-label='Çka nevojitet'
                    autosize
                    minRows={2}
                    size='lg'
                    value={text.needs}
                    onChange={(e) =>
                      draft.update({ needs: e.currentTarget.value })
                    }
                    placeholder='p.sh. Makinë shpimi nesër; 2 shtylla rezervë'
                    classNames={TEXTAREA}
                  />
                  <NeedLines
                    lines={text.needLines}
                    onChange={(needLines) => draft.update({ needLines })}
                  />
                </ReportSection>

                <ReportSection id='plan' title='Plani për nesër'>
                  <Textarea
                    aria-label='Plani për nesër'
                    autosize
                    minRows={1}
                    size='lg'
                    value={text.planTomorrow}
                    onChange={(e) =>
                      draft.update({ planTomorrow: e.currentTarget.value })
                    }
                    placeholder='p.sh. Rreshtat 15–20'
                    classNames={TEXTAREA}
                  />
                </ReportSection>

                <ReportSection
                  id='voice'
                  title='Mesazh me zë'
                  hint='Opsional: thuaje me fjalë çka s’shkruhet lehtë.'
                >
                  <VoiceNote saved={draft.voice} onSave={draft.setVoice} />
                </ReportSection>

                <section
                  id='send'
                  aria-label='Dërgo raportin'
                  className='flex scroll-mt-24 flex-col gap-3 pb-2'
                >
                  {form.failed && (
                    <Callout tone='danger' role='alert' title={form.failed}>
                      <span className='text-base'>
                        Raporti mbetet i ruajtur në këtë telefon.
                      </span>
                    </Callout>
                  )}
                  {!online && !form.failed && (
                    <Callout tone='warning' title='Pa internet'>
                      <span className='text-base'>
                        Raporti ruhet në telefon. Dërgoje kur të kesh sinjal.
                      </span>
                    </Callout>
                  )}
                  <UploadProgress percent={form.progress} />
                  <Button
                    size='xl'
                    h={68}
                    fullWidth
                    color={form.failed ? 'danger' : 'brand'}
                    loading={form.sending}
                    disabled={form.preparing}
                    onClick={send}
                    leftSection={
                      form.failed ? (
                        <IconRefresh size={28} aria-hidden />
                      ) : (
                        <IconSend size={28} aria-hidden />
                      )
                    }
                    className='text-xl'
                  >
                    {form.failed
                      ? 'Provo përsëri'
                      : form.editing
                        ? 'Dërgo përsëri'
                        : 'Dërgo raportin'}
                  </Button>
                  <DraftSaveStatus
                    server={draft.server}
                    serverAt={draft.serverAt}
                    savedAt={text.savedAt}
                  />
                </section>
              </>
            )}
          </div>
        )}
      </LoadState>
    </div>
  );
};

export default FieldReportPage;
