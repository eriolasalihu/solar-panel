import { Box, Button } from '@mantine/core';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Callout, DpPageHeader, LoadState } from '@/components/common';
import {
  clearReleaseDraft,
  releaseDraft,
  saveReleaseDraft,
} from '@/components/stock/customs/api/customsApi';
import {
  CustomsCard,
  TransportCard,
} from '@/components/stock/customs/form/CostCards';
import SummaryCard from '@/components/stock/customs/form/SummaryCard';
import WhatCard from '@/components/stock/customs/form/WhatCard';
import WhereCard from '@/components/stock/customs/form/WhereCard';
import {
  useCreateRelease,
  useCustoms,
  type ProjectChoice,
} from '@/components/stock/customs/hooks/useCustoms';
import { useCustomsAccess } from '@/components/stock/customs/hooks/useCustomsAccess';
import { useReleaseForm } from '@/components/stock/customs/hooks/useReleaseForm';
import type {
  CustomsState,
  IsoDay,
} from '@/components/stock/customs/model/types';
import { STOCK_LOAD_ERRORS } from '@/config';
import useNotification from '@/hooks/useNotification';
import {
  customsStockPath,
  ROUTE_PATHS,
  type CustomsRequestPrefill,
} from '@/routes/paths';

const DESTINATIONS = ['site', 'main_depot', 'second_depot'] as const;

/** What the address asks the form to open with (?produkti=…&sasia=…). */
const readPrefill = (params: URLSearchParams): CustomsRequestPrefill => {
  const number = (key: string) => {
    const value = Number(params.get(key));
    return params.has(key) && Number.isFinite(value) ? value : undefined;
  };
  const destination = DESTINATIONS.find((d) => d === params.get('ku'));
  const prefill: CustomsRequestPrefill = {
    productId: number('produkti'),
    quantity: number('sasia'),
    destination,
    projectId: number('projekti'),
    reservationId: number('rezervimi'),
  };
  return Object.fromEntries(
    Object.entries(prefill).filter(([, value]) => value !== undefined),
  );
};

interface RequestFormProps {
  state: CustomsState;
  projects: ProjectChoice[];
  today: IsoDay;
  prefill: CustomsRequestPrefill;
  /** Leaves the saved draft and starts an empty form. */
  onStartOver: () => void;
}

const RequestForm = ({
  state,
  projects,
  today,
  prefill,
  onStartOver,
}: RequestFormProps) => {
  const navigate = useNavigate();
  const notify = useNotification();
  const access = useCustomsAccess();
  const create = useCreateRelease();
  // The draft opens only when the address asks for nothing else, and is
  // read once: saving it again must not restart the form.
  const [draft] = useState(() =>
    Object.keys(prefill).length === 0 ? releaseDraft() : null,
  );
  const form = useReleaseForm(state, projects, prefill, draft, today);

  const send = () => {
    const request = form.toRequest(access.me);
    if (!request || form.problem) {
      return;
    }
    create.mutate(request, {
      onSuccess: () => {
        // Only the draft this request was written from is used up.
        if (draft) {
          clearReleaseDraft();
        }
        void navigate(customsStockPath('levizje'));
      },
    });
  };
  const saveDraft = () => {
    const request = form.toRequest(access.me);
    if (!request) {
      return;
    }
    void saveReleaseDraft(request).then(() => {
      notify.success('Drafti u ruajt. E gjeni te «Zhdogano dhe dërgo».');
      void navigate(customsStockPath());
    });
  };

  return (
    <Box className='mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]'>
      {/* Below a wide screen the cards and the summary are one column,
          and the summary (with the send button) comes right after the
          two cards the person fills in, before the read-only ones. */}
      <Box className='flex min-w-0 flex-col gap-4 max-xl:contents'>
        {draft && (
          <Callout
            tone='info'
            title='Po vazhdoni draftin e ruajtur'
            action={
              <Button size='sm' variant='default' onClick={onStartOver}>
                Fshije draftin dhe fillo nga e para
              </Button>
            }
          />
        )}
        <WhatCard form={form} state={state} today={today} />
        <WhereCard form={form} projects={projects} today={today} />
        <Box className='flex min-w-0 flex-col gap-4 max-xl:order-2'>
          <CustomsCard
            form={form}
            settings={
              form.product ? state.settings[form.product.id] : undefined
            }
            seesAmounts={access.seesAmounts}
          />
          <TransportCard form={form} />
        </Box>
      </Box>
      <SummaryCard
        form={form}
        seesAmounts={access.seesAmounts}
        sending={create.isPending}
        onSend={send}
        onDraft={saveDraft}
      />
    </Box>
  );
};

/**
 * "Zhdogano dhe dërgo" (U22): the request that releases goods from customs
 * and sends them to a project site or a depot. Four numbered cards and a
 * live summary; the address can prefill product, quantity, destination and
 * project (from the buttons on "Stoku doganor").
 */
const CustomsRequestPage = () => {
  const { state, projects, today, isLoading, isError } = useCustoms();
  const access = useCustomsAccess();
  const [params] = useSearchParams();
  // Raised to start the form again without the draft.
  const [fresh, setFresh] = useState(0);
  const prefill = useMemo(() => readPrefill(params), [params]);
  const empty = state !== null && state.products.length === 0;

  return (
    <>
      <DpPageHeader
        title='Zhdogano dhe dërgo'
        eyebrow={
          <Box component='nav' aria-label='Ku jeni'>
            <Link to={ROUTE_PATHS.STOCK} className='hover:underline'>
              Stoku
            </Link>
            {' › '}
            <Link to={customsStockPath()} className='hover:underline'>
              Doganor
            </Link>
            {' › Kërkesë e re'}
          </Box>
        }
        action={
          <Button
            size='sm'
            variant='default'
            component={Link}
            to={customsStockPath()}
          >
            Anulo
          </Button>
        }
      />
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.products : null}
        empty={empty && 'Ende nuk ka mall në stokun doganor.'}
      >
        {state && !empty && !access.canRequest && (
          <Callout tone='warning' title='Nuk keni leje për këtë veprim'>
            Kërkesat për zhdoganim i bëjnë ata që mund të kërkojnë material nga
            stoku.
          </Callout>
        )}
        {state && !empty && access.canRequest && (
          <RequestForm
            // A new link (another product or project) starts the form again.
            key={`${params.toString()}#${fresh}`}
            state={state}
            projects={projects}
            today={today}
            prefill={prefill}
            onStartOver={() => {
              clearReleaseDraft();
              setFresh((n) => n + 1);
            }}
          />
        )}
      </LoadState>
    </>
  );
};

export default CustomsRequestPage;
