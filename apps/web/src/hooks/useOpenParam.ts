import { useSearchParams } from 'react-router-dom';

/**
 * The id of the item open in a list/detail view, kept in the URL
 * (`?product=12`, `?damage=5`) so a reload or a shared link opens it again.
 * Other params (e.g. `?tab=`) are kept.
 */
export function useOpenParam(name: string) {
  const [params, setParams] = useSearchParams();
  const openId = Number(params.get(name)) || null;

  const setOpenId = (id: number | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set(name, String(id));
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  return [openId, setOpenId] as const;
}
