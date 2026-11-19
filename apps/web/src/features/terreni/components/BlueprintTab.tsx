import { IconBuildingArch } from '@tabler/icons-react';
import { Fragment } from 'react';
import { cx } from '@/components/common';
import {
  FREE_SLOT_TAG,
  isRoofTemplate,
  type ProjectDetail,
  type TemplatePhaseView,
  type TemplateView,
} from '@/features/terreni/shared';
import {
  Banner,
  Eyebrow,
  SketchBox,
  Tag,
  TCard,
  TCardHeader,
} from '@/features/terreni/components';

const Node = ({
  phase,
  detail,
  onPick,
}: {
  phase: TemplatePhaseView;
  detail: ProjectDetail;
  onPick: (code: string) => void;
}) => {
  const status = detail.phases.find((p) => p.code === phase.code)?.progress
    .status;
  return (
    <button
      type='button'
      onClick={() => onPick(phase.code)}
      className={cx(
        'inline-flex items-center gap-[7px] rounded-[10px] border py-1.5 pl-1.5 pr-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
        status === 'kryer'
          ? 'border-success-soft bg-success-soft text-success-fg'
          : status === 'ne_pune'
            ? 'border-primary/40 bg-primary-soft text-primary-fg'
            : status === 'nuk_aplikohet'
              ? 'border-dashed border-line opacity-50'
              : 'border-line bg-surface text-default',
      )}
    >
      <SketchBox id={phase.code} className='h-[22px] w-[30px] rounded-[5px]' />
      {phase.nr} {phase.shortTitle}
    </button>
  );
};

const Arrow = () => (
  <span aria-hidden className='text-sm text-tertiary'>
    →
  </span>
);

const PhaseTable = ({ phases }: { phases: TemplatePhaseView[] }) => (
  <div className='overflow-x-auto'>
    <table className='w-full min-w-[640px] border-collapse text-[13px]'>
      <colgroup>
        <col className='w-[60px]' />
        <col />
        <col className='w-[120px]' />
        <col className='w-[36%]' />
      </colgroup>
      <thead>
        <tr className='text-left text-[11.5px] font-semibold text-secondary'>
          <th className='whitespace-nowrap border-b border-line px-3 py-2.5'>
            Nr
          </th>
          <th className='whitespace-nowrap border-b border-line px-3 py-2.5'>
            Faza / nënfaza · përgjegjësi
          </th>
          <th className='whitespace-nowrap border-b border-line px-3 py-2.5'>
            Njësia
          </th>
          <th className='whitespace-nowrap border-b border-line px-3 py-2.5'>
            Kontrolli i inxhinierit
          </th>
        </tr>
      </thead>
      <tbody>
        {phases.map((phase) => (
          <Fragment key={phase.code}>
            <tr className='bg-surface-muted font-bold'>
              <td className='border-b border-line px-3 py-2.5 align-top font-mono text-xs font-normal text-secondary'>
                {phase.nr}
                <div className='mt-0.5 text-xs font-normal text-secondary'>
                  ref. {phase.ref}
                </div>
              </td>
              <td className='border-b border-line px-3 py-2.5 align-top'>
                <div className='flex items-start gap-2.5'>
                  <SketchBox
                    id={phase.code}
                    className='h-[42px] w-[56px] shrink-0 rounded-md'
                  />
                  <div>
                    <div>
                      {phase.title}{' '}
                      {phase.optionKey && (
                        <Tag kind='opt'>
                          {phase.documentNote ?? 'opsionale'}
                        </Tag>
                      )}
                    </div>
                    {phase.subtitle && (
                      <div className='mt-0.5 text-xs font-normal text-secondary'>
                        {phase.subtitle}
                      </div>
                    )}
                    <div className='mt-1 text-xs font-normal text-secondary'>
                      <span className='font-medium'>
                        {phase.responsibleDefault}
                      </span>{' '}
                      {phase.responsibleIsProposal && <Tag kind='prop'>P</Tag>}
                    </div>
                    {phase.documentRemark && (
                      <div className='mt-0.5 text-xs font-normal text-secondary'>
                        {phase.documentRemark}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className='border-b border-line px-3 py-2.5 align-top'>
                {phase.unit
                  ? (phase.unit.label ?? phase.unit.code)
                  : (phase.reportingUnitText ??
                    (phase.steps.length ? 'lista e hapave' : 'tërësi'))}
              </td>
              <td className='border-b border-line px-3 py-2.5 align-top'>
                <ul className='m-0 list-disc pl-4 text-xs font-medium text-secondary'>
                  {phase.checks
                    .filter((c) => c.status !== 'fshire')
                    .map((check) => (
                      <li key={check.id} className='my-0.5'>
                        {check.text}
                        {check.status === 'propozim' && (
                          <>
                            {' '}
                            <Tag kind='prop'>P</Tag>
                          </>
                        )}
                      </li>
                    ))}
                </ul>
              </td>
            </tr>
            {phase.steps
              .filter((step) => !step.isGuide)
              .map((step) => (
                <tr key={step.code}>
                  <td className='border-b border-line px-3 py-2.5 align-top font-mono text-xs text-secondary'>
                    {step.nr}
                    <div className='mt-0.5 text-xs'>{step.ref}</div>
                  </td>
                  <td className='border-b border-line px-3 py-2.5 align-top text-default'>
                    {step.title}
                    {step.documentNote ? (
                      <>
                        {' '}
                        <Tag kind='opt'>{step.documentNote}</Tag>
                      </>
                    ) : step.optionKey ? (
                      <>
                        {' '}
                        <Tag kind='opt'>varet nga opsioni</Tag>
                      </>
                    ) : null}
                    {step.isQuestion && (
                      <>
                        {' '}
                        <Tag kind='ask' />
                      </>
                    )}
                    {step.conditionTag && (
                      <>
                        {' '}
                        <Tag kind='cond'>{step.conditionTag}</Tag>
                      </>
                    )}
                    {step.isEngineerCheck && (
                      <>
                        {' '}
                        <Tag kind='ctl' />
                      </>
                    )}
                    {step.isEditableSlot && (
                      <>
                        {' '}
                        <Tag kind='opt'>
                          {step.howTo ? FREE_SLOT_TAG : 'editueshme'}
                        </Tag>
                      </>
                    )}
                  </td>
                  <td className='border-b border-line px-3 py-2.5 align-top text-secondary'>
                    {step.unit ? step.unit.code : '✓ hap'}
                  </td>
                  <td className='border-b border-line px-3 py-2.5' />
                </tr>
              ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  </div>
);

/**
 * The "Fazat e punës" tab: the blueprint as the engineer wrote it — the
 * flow of the 19 phases with the gate, then the two reference tables.
 * Read-only.
 */
const BlueprintTab = ({
  template,
  detail,
  onPick,
}: {
  template: TemplateView;
  detail: ProjectDetail;
  onPick: (code: string) => void;
}) => {
  const para = template.phases.filter((p) => p.section === 'para');
  const terren = template.phases.filter((p) => p.section === 'terren');
  // The roof template (kulm-v1): its own numbers and notes.
  const roof = isRoofTemplate(template.code);
  return (
    <div className='flex flex-col gap-4'>
      <TCard className='flex flex-col gap-3.5 px-5 py-5'>
        <div>
          <Eyebrow>Blueprint · {template.name}</Eyebrow>
          <h3 className='mt-1 text-lg font-bold text-default'>
            Fazat e punës, siç i ka shkruar inxhinieri — të renditura për
            ekzekutim
          </h3>
          <div className='mt-1.5 text-sm text-secondary'>
            {roof ? (
              <>
                Burimi: {template.source}. Fazat 1–6 bëhen në zyrë ose me palë
                të jashtme; faza 7 është e gjithë puna në kulm, e ndarë në 7
                faza (7a–7g). Vlejnë për kulme me llamarinë trapezoidale ose
                panel sanduiç.
              </>
            ) : (
              <>
                Burimi: {template.source}. Fazat 1–7 bëhen në zyrë ose me palë
                të jashtme; faza 8 është e gjithë puna në terren, e ndarë në 12
                faza (8a–8l). Fazat për kulme, fabrika dhe shtëpi ndërtohen
                veçmas.
              </>
            )}
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[12.5px] text-secondary'>
          <span>
            <Tag kind='prop'>Propozim / P</Tag> nuk është në dokument —
            miratohet nga Rroni
          </span>
          {roof ? (
            <span>
              <Tag kind='ask' /> pyetje e hapur për inxhinierin
            </span>
          ) : (
            <span>
              <Tag kind='opt'>në rast nevoje</Tag> ndizet / fiket për projekt
            </span>
          )}
          <span>
            <Tag kind='ctl' /> hap kontrolli i shkruar nga inxhinieri
          </span>
          <span>
            <Tag kind='opt'>{roof ? FREE_SLOT_TAG : 'editueshme'}</Tag> vend i
            lirë (“Etj.”) në dokument
          </span>
        </div>
        <div className='flex flex-wrap items-center gap-1.5'>
          {para.map((phase, i) => (
            <span key={phase.code} className='contents'>
              <Node phase={phase} detail={detail} onPick={onPick} />
              {i < para.length - 1 && <Arrow />}
            </span>
          ))}
          <Arrow />
          <span className='inline-flex items-center gap-1.5 rounded-[10px] bg-warning-soft px-2.5 py-1.5 text-[11.5px] font-bold text-warning-fg'>
            <IconBuildingArch size={14} aria-hidden /> porta e terrenit
          </span>
          <Arrow />
          {terren.map((phase, i) => (
            <span key={phase.code} className='contents'>
              <Node phase={phase} detail={detail} onPick={onPick} />
              {i < terren.length - 1 && <Arrow />}
            </span>
          ))}
        </div>
      </TCard>

      <TCard padding={false}>
        <div className='px-5 pt-[18px]'>
          <TCardHeader
            title={
              roof
                ? 'A · Para terrenit (fazat 1–6)'
                : 'A · Para terrenit (fazat 1–7)'
            }
            sub='Pika kontrolli me dokumentin që prodhojnë'
          />
        </div>
        <div className='mt-2.5'>
          <PhaseTable phases={para} />
        </div>
      </TCard>
      <TCard padding={false}>
        <div className='px-5 pt-[18px]'>
          <TCardHeader
            title={
              roof
                ? 'B · Në terren — Implementimi i projektit solar në kulm (7a–7g)'
                : 'B · Në terren — Implementimi i projektit solar në tokë (8a–8l)'
            }
            sub='Raportohen çdo ditë me sasi dhe lista kontrolli'
          />
        </div>
        <div className='mt-2.5'>
          <PhaseTable phases={terren} />
        </div>
      </TCard>
      {roof ? (
        <Banner tone='warn'>
          <b>Shënime nga leximi i dokumentit:</b> pika 7b.iii përsërit titullin
          e 7b.ii (“Vendosja e fundoreve”) dhe është lënë si në dokument, me
          etiketën Pyetje; pika “Etj.” (7f.v) është vend i lirë. Fazat 6, 7a, 7d
          dhe 7g kanë hapa të propozuar, sepse dokumenti nuk i ndan në nënfaza.
          Asgjë nuk është hequr dhe asnjë fazë nuk është shtuar — kontrollet,
          hapat, përgjegjësit, varësitë dhe rreziqet janë propozime për miratim.
        </Banner>
      ) : (
        <Banner tone='warn'>
          <b>Shënime nga leximi i dokumentit:</b> pika 6e është bosh; pikat
          “Etj.” (6d, 8k.v) janë lënë si vende të lira editueshme; “në rast
          nevoje” del te 7b, 8a.i, 8b dhe 8i dhe është kthyer në opsione
          projekti. Asgjë nuk është hequr dhe asnjë fazë nuk është shtuar —
          vetëm kontrollet, përgjegjësit, varësitë dhe rreziqet janë propozime
          për miratim.
        </Banner>
      )}
    </div>
  );
};

export default BlueprintTab;
