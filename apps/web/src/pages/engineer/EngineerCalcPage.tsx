import { ActionIcon, Box, Button, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconArrowLeft,
  IconFileTypePdf,
  IconHelpCircle,
  IconPackage,
  IconSettings,
} from '@tabler/icons-react';
import { DpPageHeader, LoadState } from '@/components/common';
import {
  CalcEquipment,
  CalcFormulasSheet,
  CalcInputForm,
  CalcResultCard,
  CalcSettingsModal,
  CalcWarnings,
  OfferDownload,
  ProjectPickerSheet,
  StepLabel,
} from '@/components/engineer';
import {
  ENGINEER_BUTTON,
  ENGINEER_PHASE_COUNT,
  ENGINEER_TEXT,
  ROOF_TYPE_LABELS,
} from '@/config';
import { useEngineerCalc } from '@/hooks';
import { phasesDone } from '@/utils';

// "Kalkulo": six inputs, then the system, its yearly figures and the
// offer's price, all from the 13 formulas (src/utils/solarCalc.ts), live
// on the phone. The offer PDF and the reservation save it on the server.
const EngineerCalcPage = () => {
  const calc = useEngineerCalc();
  const [settingsOpen, settings] = useDisclosure();
  const [formulasOpen, formulas] = useDisclosure();
  const { facts, result, catalog, project, actions, params } = calc;

  return (
    <>
      <DpPageHeader
        title='Kalkulo'
        className='mb-6'
        action={
          <ActionIcon
            size={44}
            radius='xl'
            variant='subtle'
            aria-label='Cilësimet'
            {...ENGINEER_BUTTON.inkText}
            onClick={settings.open}
          >
            <IconSettings size={22} />
          </ActionIcon>
        }
      />

      {!facts ? (
        <>
          <StepLabel step={1} />
          <LoadState loading={false} error={calc.loadError} empty={null}>
            <CalcInputForm
              form={calc.form}
              onSubmit={(e) => void calc.calculate(e)}
              clientOptions={calc.clientOptions}
              cityYields={calc.cityYields}
              loading={calc.loading}
            />
          </LoadState>
        </>
      ) : (
        <>
          <StepLabel step={2} />
          <Text className='-mt-1 text-lg font-semibold text-default'>
            {facts.client} · {facts.city} · {ROOF_TYPE_LABELS[facts.roofType]}
          </Text>
          <Text className='mb-4 text-base text-secondary'>
            {project ? `Projekti: ${project.name}` : 'Pa projekt të lidhur'}
          </Text>
          <LoadState
            loading={calc.loading}
            error={calc.loadError}
            empty={result ? null : 'Stoku nuk ka asnjë panel. Shtoje te Stoku.'}
          >
            {result && catalog && params && (
              <Box className='flex flex-col gap-4'>
                <CalcResultCard result={result} roofAreaM2={facts.roofAreaM2} />
                <CalcEquipment
                  catalog={catalog}
                  result={result}
                  panelId={calc.panelId}
                  onPanel={calc.setPanelId}
                  inverterId={calc.inverterId}
                  onInverter={calc.setInverterId}
                />
                <CalcWarnings warnings={result.warnings} />

                <Button
                  size='lg'
                  fullWidth
                  leftSection={<IconFileTypePdf size={22} aria-hidden />}
                  loading={actions.creatingOffer}
                  onClick={actions.createOffer}
                  {...ENGINEER_BUTTON.ink}
                >
                  Krijo ofertën PDF
                </Button>
                <Box className='-mt-2'>
                  <OfferDownload
                    file={actions.offerFile}
                    blocked={actions.offerBlocked}
                  />
                </Box>
                <Button
                  size='lg'
                  fullWidth
                  variant='default'
                  leftSection={<IconPackage size={22} aria-hidden />}
                  loading={actions.reserving && !actions.picking}
                  onClick={actions.reserveMaterial}
                >
                  Rezervo materialin
                </Button>
                {!project && (
                  <Text className='-mt-2 text-base text-secondary'>
                    {ENGINEER_TEXT.reserveAsksProject}
                  </Text>
                )}
                <Box className='flex flex-wrap justify-between gap-2'>
                  <Button
                    size='md'
                    variant='subtle'
                    leftSection={<IconArrowLeft size={20} aria-hidden />}
                    onClick={calc.back}
                    {...ENGINEER_BUTTON.inkText}
                  >
                    Ndrysho të dhënat
                  </Button>
                  <Button
                    size='md'
                    variant='subtle'
                    leftSection={<IconHelpCircle size={20} aria-hidden />}
                    onClick={formulas.open}
                    {...ENGINEER_BUTTON.inkText}
                  >
                    Si llogaritet?
                  </Button>
                </Box>
                <Text className='text-sm text-secondary'>
                  {ENGINEER_TEXT.calcFootnote}
                </Text>

                <CalcFormulasSheet
                  opened={formulasOpen}
                  onClose={formulas.close}
                  result={result}
                  input={facts}
                  params={params}
                  progress={
                    project
                      ? {
                          done: phasesDone(project),
                          total: ENGINEER_PHASE_COUNT,
                        }
                      : null
                  }
                />
              </Box>
            )}
          </LoadState>
        </>
      )}

      <ProjectPickerSheet
        opened={actions.picking}
        onClose={actions.closePicker}
        projects={calc.projects}
        currentId={null}
        onPick={actions.reserveFor}
        description={ENGINEER_TEXT.reservePickProject}
        busy={actions.reserving}
      />
      <CalcSettingsModal opened={settingsOpen} onClose={settings.close} />
    </>
  );
};

export default EngineerCalcPage;
