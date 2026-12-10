import { useMyTasks } from '@/api/queries';
import { useTaskAccess } from '@/hooks';
import { useFazatAccess, useMyFazat } from '../queries';
import { C, FONT } from '../look';

export type SotPhoneView = 'detyrat' | 'fazat';

/**
 * Sot on the phone: «Detyrat 3 | Fazat e mia». Shown only below the sm
 * breakpoint, and only to someone with phases or supplies.
 */
const SotPhoneSwitch = ({
  value,
  onChange,
}: {
  value: SotPhoneView;
  onChange: (v: SotPhoneView) => void;
}) => {
  const { mine } = useFazatAccess();
  const { data } = useMyFazat(mine);
  const { employeeId } = useTaskAccess();
  const { data: tasks = [] } = useMyTasks(employeeId !== null);
  const has =
    !!data &&
    data.phases.length + data.supplies.length + data.decisions.length > 0;
  if (!has) return null;
  const open = tasks.filter((t) => t.doneAt === null).length;
  const tab = (v: SotPhoneView, label: string) => (
    <button
      type='button'
      aria-pressed={value === v}
      onClick={() => onChange(v)}
      style={{
        flex: 1,
        minHeight: 44,
        border: 0,
        borderRadius: 14,
        background: value === v ? C.primary : 'transparent',
        color: value === v ? '#FFFFFF' : C.muted,
        fontFamily: FONT,
        fontSize: 14.5,
        fontWeight: 600,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );
  return (
    <div
      className='sm:hidden'
      style={{
        display: 'flex',
        gap: 4,
        background: '#FFFFFF',
        borderRadius: 18,
        padding: 5,
      }}
    >
      {tab('detyrat', open ? `Detyrat ${open}` : 'Detyrat')}
      {tab('fazat', 'Fazat e mia')}
    </div>
  );
};

export default SotPhoneSwitch;
