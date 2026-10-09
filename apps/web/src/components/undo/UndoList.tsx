import { Box, Button, Text } from '@mantine/core';
import { useUndoAction, useUndoActions } from '@/api/queries';
import { LoadState, TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import type { IUndoAction } from '@/interfaces';
import { timeAgo } from '@/utils';

type UndoRowProps = {
  action: IUndoAction;
  /** The newest action that can still be undone: what people usually want. */
  emphasised: boolean;
  running: boolean;
  /** Another undo is running; one at a time. */
  disabled: boolean;
  onUndo: (id: number) => void;
};

const UndoRow = ({
  action,
  emphasised,
  running,
  disabled,
  onUndo,
}: UndoRowProps) => {
  const undone = action.undoneAt !== null;
  return (
    <Box
      className={cx(
        'flex gap-3 rounded-lg px-3 py-2',
        emphasised && 'bg-primary-soft',
      )}
    >
      <Box className='min-w-0 flex-1'>
        <Text
          className={cx(
            'text-sm font-medium',
            undone ? 'text-secondary' : 'text-default',
          )}
        >
          {action.label}
        </Text>
        <Text className='text-xs text-secondary'>
          {action.detail} · {timeAgo(action.createdAt)}
        </Text>
        {!undone && !action.undoable && action.reason && (
          <Text className='mt-1 text-xs text-secondary'>{action.reason}</Text>
        )}
      </Box>
      <Box className='shrink-0 self-center'>
        {undone ? (
          <TagPill label='U zhbë' tone='neutral' />
        ) : (
          action.undoable && (
            <Button
              size='xs'
              variant={emphasised ? 'filled' : 'light'}
              loading={running}
              disabled={disabled}
              onClick={() => onUndo(action.id)}
              aria-label={`Zhbëj: ${action.label}`}
            >
              Zhbëj
            </Button>
          )
        )}
      </Box>
    </Box>
  );
};

/**
 * The current user's latest actions (GET /undo, newest first). One click on
 * "Zhbëj" undoes it: no confirm, the user asked for one click, and an undo
 * the server can't do safely is refused with its reason.
 */
const UndoList = () => {
  const { data, isLoading, isError } = useUndoActions();
  const undo = useUndoAction();
  const items = data ?? [];
  const newestUndoableId = items.find(
    (a) => a.undoable && a.undoneAt === null,
  )?.id;

  return (
    <LoadState
      loading={isLoading}
      rows={3}
      error={
        isError
          ? 'Veprimet nuk u ngarkuan. Kontrolloni internetin dhe provoni përsëri.'
          : null
      }
      empty={
        items.length === 0 ? (
          <Text className='px-3 py-2 text-sm text-secondary'>
            Ende nuk ka veprime për t&apos;u zhbërë.
          </Text>
        ) : null
      }
    >
      <Box className='flex flex-col gap-1'>
        {items.map((action) => (
          <UndoRow
            key={action.id}
            action={action}
            emphasised={action.id === newestUndoableId}
            running={undo.isPending && undo.variables === action.id}
            disabled={undo.isPending && undo.variables !== action.id}
            onUndo={(id) => undo.mutate(id)}
          />
        ))}
      </Box>
    </LoadState>
  );
};

export default UndoList;
