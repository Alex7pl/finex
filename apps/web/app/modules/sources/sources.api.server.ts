import { Schema } from "effect";
import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { SourceDto, SourceHistory } from "@finex/shared/ledger/ledger.schema.js";
import {
  TransactionDto,
  TransactionList,
} from "@finex/shared/transactions/transactions.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { ApiError } from "@/libs/api-error.js";
import {
  mergeResponseCookies,
  serverHttp,
  type ServerHttpClient,
} from "@/libs/http.server.js";
import { sourcesCopy } from "./sources.copy.js";
import type { AccrueBody, SourceBody } from "./sources.form.js";
import { matchesStatus, parseStatus } from "./sources.metrics.js";
import type { SourceKind, SourcesData } from "./sources.types.js";

const SourceList = Schema.Struct({ items: Schema.Array(SourceDto) });

function decode<A, I>(schema: Schema.Schema<A, I>, value: unknown, headers: Headers) {
  try {
    return Schema.decodeUnknownSync(schema)(value);
  } catch {
    throw new ApiError(502, "InvalidApiResponse", undefined, headers);
  }
}

const madridDate = (now: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);

export function createSourcesApi(client: ServerHttpClient) {
  async function send<A, I>(
    request: Request,
    path: string,
    schema: Schema.Schema<A, I>,
    method = "GET",
    body?: unknown,
  ) {
    const result = await client<unknown>(path, { request, method, body });
    return { data: decode(schema, result.data, result.headers), headers: result.headers };
  }
  return {
    async load(
      request: Request,
      kind: SourceKind,
      now = new Date(),
    ): Promise<{ data: SourcesData; headers: Headers }> {
      const headers = new Headers({ "Cache-Control": "private, no-store" });
      let forwarded = request;
      async function read<A, I>(path: string, schema: Schema.Schema<A, I>) {
        try {
          const result = await client<unknown>(path, { request: forwarded });
          for (const cookie of result.headers.getSetCookie())
            headers.append("set-cookie", cookie);
          return decode(schema, result.data, headers);
        } catch (error) {
          if (error instanceof ApiError && error.headers !== headers) {
            for (const cookie of error.headers.getSetCookie())
              headers.append("set-cookie", cookie);
            throw new ApiError(error.status, error.code, error.requestId, headers);
          }
          throw error;
        }
      }
      // Authenticate first and reuse refreshed cookies, as the dashboard loader does.
      const user = await read("/users/me", UserProfile);
      const cookies = headers.getSetCookie();
      if (cookies.length) {
        const forwardedHeaders = new Headers(request.headers);
        forwardedHeaders.set(
          "cookie",
          mergeResponseCookies(request.headers.get("cookie") ?? "", cookies),
        );
        forwarded = new Request(request.url, { headers: forwardedHeaders });
      }
      const params = new URL(request.url).searchParams;
      const status = parseStatus(params.get("status"));
      const today = madridDate(now);
      const month = today.slice(0, 7);
      const other = kind === "income" ? "debt" : "income";
      const [own, others, accounts, categories] = await Promise.all([
        read(`${sourcesCopy[kind].path}?month=${month}`, SourceList),
        read(`${sourcesCopy[other].path}?month=${month}`, SourceList),
        read("/accounts", Schema.Array(UpdatedAccount)),
        read("/categories", Schema.Array(CategoryDto)),
      ]);
      const visible = own.items.filter(matchesStatus(status, month));
      // An old link, a deleted one or one hidden by the filter falls back to the first card.
      const selected =
        (visible.find((item) => item.id === params.get("selected")) ?? visible[0])?.id ?? null;
      const [history, movements] = selected
        ? await Promise.all([
            read(`${sourcesCopy[kind].path}/${selected}/history`, SourceHistory),
            read(`/transactions?${kind}Id=${selected}&limit=6`, TransactionList),
          ])
        : [null, null];
      return {
        data: {
          user, kind, status, selected, history, today,
          items: [...own.items],
          others: [...others.items],
          movements: movements?.items ?? [],
          accounts: [...accounts],
          categories: [...categories],
        },
        headers,
      };
    },
    list: (request: Request, kind: SourceKind, month: string) =>
      send(request, `${sourcesCopy[kind].path}?month=${month}`, SourceList),
    /** Crea, o cambia el que lleva `id`. */
    save: (request: Request, kind: SourceKind, body: Partial<SourceBody> | { is_active: boolean }, id?: string) =>
      send(request, `${sourcesCopy[kind].path}${id ? `/${id}` : ""}`, SourceDto, id ? "PATCH" : "POST", body),
    async remove(request: Request, kind: SourceKind, id: string) {
      const result = await client<unknown>(`${sourcesCopy[kind].path}/${id}`, { request, method: "DELETE" });
      return { headers: result.headers };
    },
    accrue: (request: Request, kind: SourceKind, id: string, body: AccrueBody) =>
      send(request, `${sourcesCopy[kind].path}/${id}/accrue`, TransactionDto, "POST", body),
  };
}

export type SourcesApi = ReturnType<typeof createSourcesApi>;
export const sourcesApi = createSourcesApi(serverHttp);
