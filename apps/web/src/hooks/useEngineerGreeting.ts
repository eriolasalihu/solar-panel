import { formatWeekdayDate, greeting } from '@/utils';
import { useFirstName } from './useFirstName';

/** "Mirëmëngjes, Rroni" and the day in words: "E martë, 7 tetor". */
export function useEngineerGreeting() {
  const name = useFirstName();
  const day = formatWeekdayDate(new Date());
  return {
    title: `${greeting()}${name ? `, ${name}` : ''}`,
    day: day.charAt(0).toUpperCase() + day.slice(1),
  };
}
