import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { loadUsda, searchUsda, type UsdaRow } from './usda';
import { searchFoods, type Food } from '../domain/nutrition';

/** Your own foods and recipes first, then the built-in USDA list. */
export function useFoodSearch(query: string, exclude?: string) {
  const own = useLiveQuery(() => db.foods.toArray(), []);
  const [usda, setUsda] = useState<UsdaRow[] | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void loadUsda().then((rows) => live && setUsda(rows));
    return () => {
      live = false;
    };
  }, []);
  const results = useMemo(() => {
    if (!query.trim()) return [] as Food[];
    const mine = searchFoods((own ?? []).filter((f) => f.id !== exclude), query);
    const seen = new Set(mine.map((f) => f.id));
    const db2 = usda ? searchUsda(usda, query).filter((f) => !seen.has(f.id)) : [];
    return [...mine.slice(0, 20), ...db2];
  }, [query, own, usda, exclude]);
  return { results, usdaStatus: usda === undefined ? 'loading' : usda === null ? 'unavailable' : 'ready' } as const;
}
