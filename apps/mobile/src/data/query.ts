import type { Command, CommandResult } from "@finex/shared/commands.js";
import { focusManager, QueryCache, QueryClient, useMutation, useQuery } from "@tanstack/react-query";
import type { Schema } from "effect";
import { useEffect } from "react";
import { AppState } from "react-native";
import { toast } from "@/ui/toasts";
import { api } from "./api";
import { ApiError } from "./api-client";

/** The API understood the request and turned it down: asking again would not change its answer. */
const refused = (error: unknown) => error instanceof ApiError && error.status >= 400 && error.status < 500;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failures, error) => failures < 2 && !refused(error),
    },
  },
  queryCache: new QueryCache({
    // With nothing to show, the screen itself says it and offers to retry.
    onError: (error, query) => {
      if (query.state.data !== undefined && !refused(error)) toast("Sin conexión: ves los últimos datos que cargamos.", "warning");
    },
  }),
});

AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));

/** Reads a path of the API; the path is also its key in the cache. */
export const useApi = <A, I>(path: string, schema: Schema.Schema<A, I>, options: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: [path], queryFn: () => api.request(path, schema), ...options });

type Done = Extract<CommandResult, { ok: true }>;

/**
 * Runs one of the forms' commands, shared with the web. When it goes well it says so and
 * calls `onDone`; otherwise `error` is what the form has to show. Either way the screen is refreshed.
 */
export function useCommand(command: Command, onDone?: (result: Done) => void) {
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: (fields: Record<string, string>) => command(api.request, new Map(Object.entries(fields)), new Date()),
    onSuccess: (result) => {
      if (!result.ok) return;
      // What saves itself has nothing to say.
      if (result.message) toast(result.message);
      onDone?.(result);
    },
    // Also when it fails: it may have saved a part before.
    onSettled: () => void queryClient.invalidateQueries(),
  });
  return { run: mutate, pending: isPending, error: error ? failure(error) : data && !data.ok ? data.message : null };
}

/** The same for what has no form around it: what goes wrong is also a notification. */
export function useAction(command: Command) {
  const { run, pending, error } = useCommand(command);
  useEffect(() => {
    if (error) toast(error, "error");
  }, [error]);
  return { run, pending };
}

/** What to say about an error the API does not explain. */
export const failure = (error: unknown) =>
  error instanceof ApiError && error.status === 0
    ? "No hay conexión con FineX. Inténtalo de nuevo."
    : "No hemos podido completar la operación. Inténtalo de nuevo.";
