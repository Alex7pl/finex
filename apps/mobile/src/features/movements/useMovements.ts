import { apiQuery } from "@finex/shared/movements/movements.filters.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/data/api";
import { applied, movementFilters } from "./filters";

/** What is being typed, once it stops changing. */
function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  // Emptying the search does not wait.
  return value && settled;
}

const load = (params: URLSearchParams) => api.request(`/transactions?${params}`, TransactionList);

/** The movements the filters let through, page by page, and the totals of every kind. */
export function useMovements() {
  const current = movementFilters.use();
  const q = useSettled(current.q);
  const filters = applied({ ...current, q });
  const now = new Date();
  const allKinds = apiQuery({ ...filters, kind: null }, now);
  allKinds.set("limit", "1");

  const list = useInfiniteQuery({
    queryKey: ["/transactions", "pages", String(apiQuery(filters, now))],
    queryFn: ({ pageParam }) => load(apiQuery({ ...filters, page: pageParam }, now)),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  // Its own request because each figure is also a filter by kind, and choosing one must not empty the others.
  const totals = useQuery({
    queryKey: ["/transactions", "totals", String(allKinds)],
    queryFn: () => load(allKinds),
    placeholderData: keepPreviousData,
  });
  return { list, summary: totals.data?.summary, filters };
}
