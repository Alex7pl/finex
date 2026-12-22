import { Schema } from "effect";
import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import {
  TransactionDetail,
  TransactionList,
} from "@finex/shared/transactions/transactions.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { ApiError } from "@/libs/api-error.js";
import {
  mergeResponseCookies,
  serverHttp,
  type ServerHttpClient,
} from "@/libs/http.server.js";
import { apiQuery, parseFilters } from "./movements.filters.js";
import type { MovementPayload } from "./movements.form.js";
import type { MovementsData } from "./movements.types.js";

function decode<A, I>(
  schema: Schema.Schema<A, I>,
  value: unknown,
  headers: Headers,
) {
  try {
    return Schema.decodeUnknownSync(schema)(value);
  } catch {
    throw new ApiError(502, "InvalidApiResponse", undefined, headers);
  }
}

export interface SettleLine {
  account_id: string;
  amount: string;
  state: "Pending" | "Completed";
  budget_id: string | null;
}

export function createMovementsApi(client: ServerHttpClient) {
  async function send<A, I>(
    request: Request,
    path: string,
    schema: Schema.Schema<A, I>,
    method?: "POST" | "PUT" | "PATCH",
    body?: unknown,
  ) {
    const result = await client<unknown>(path, { request, method, body });
    return {
      data: decode(schema, result.data, result.headers),
      headers: result.headers,
    };
  }
  return {
    async load(
      request: Request,
      now = new Date(),
    ): Promise<{ data: MovementsData; headers: Headers }> {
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
            throw new ApiError(
              error.status,
              error.code,
              error.requestId,
              headers,
            );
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
      const filters = parseFilters(new URL(request.url).searchParams);
      const [accounts, categories, budgets, list, detail] = await Promise.all([
        read("/accounts", Schema.Array(UpdatedAccount)),
        read("/categories", Schema.Array(CategoryDto)),
        read("/budgets", BudgetList),
        read(`/transactions?${apiQuery(filters, now)}`, TransactionList),
        filters.movement
          ? read(`/transactions/${filters.movement}`, TransactionDetail).catch(
              (error: unknown) => {
                // A deleted or foreign movement in an old link just closes the detail.
                if (error instanceof ApiError && error.status === 404)
                  return null;
                throw error;
              },
            )
          : Promise.resolve(null),
      ]);
      const debt = detail?.debt_id
        ? await read(`/debts/${detail.debt_id}`, SourceDto)
        : null;
      return {
        data: {
          user,
          accounts: [...accounts],
          categories: [...categories],
          budgets: [...budgets.items],
          list,
          detail,
          debt,
          filters,
        },
        headers,
      };
    },
    getMovement: (request: Request, id: string) =>
      send(request, `/transactions/${id}`, TransactionDetail),
    createMovement: (request: Request, body: MovementPayload) =>
      send(request, "/transactions", TransactionDetail, "POST", body),
    updateMovement: (request: Request, id: string, body: MovementPayload) =>
      send(request, `/transactions/${id}`, TransactionDetail, "PUT", body),
    async deleteMovement(request: Request, id: string) {
      const result = await client<unknown>(`/transactions/${id}`, {
        request,
        method: "DELETE",
      });
      return { headers: result.headers };
    },
    settle: (request: Request, id: string, splits: readonly SettleLine[]) =>
      send(request, `/transactions/${id}/splits`, TransactionDetail, "PUT", {
        splits,
      }),
    setCategory: (request: Request, id: string, category_id: string | null) =>
      send(request, `/transactions/${id}/category`, TransactionDetail, "PATCH", {
        category_id,
      }),
    createCategory: (
      request: Request,
      body: { name: string; kind: "income" | "expense" },
    ) => send(request, "/categories", CategoryDto, "POST", body),
    updateCategory: (
      request: Request,
      id: string,
      body: { name: string; color?: string },
    ) => send(request, `/categories/${id}`, CategoryDto, "PATCH", body),
  };
}

export type MovementsApi = ReturnType<typeof createMovementsApi>;
export const movementsApi = createMovementsApi(serverHttp);
