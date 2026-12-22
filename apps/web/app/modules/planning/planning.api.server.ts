import { Schema } from "effect";
import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import {
  BudgetDto,
  BudgetHistory,
  BudgetList,
} from "@finex/shared/budgets/budgets.schema.js";
import { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { ApiError } from "@/libs/api-error.js";
import {
  mergeResponseCookies,
  serverHttp,
  type ServerHttpClient,
} from "@/libs/http.server.js";
import type { CreateBudgetBody } from "./planning.form.js";
import { matchesStatus, parseStatus } from "./planning.metrics.js";
import type { PlanningData, PlanningDirection } from "./planning.types.js";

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

const madridDate = (now: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);

export function createPlanningApi(client: ServerHttpClient) {
  return {
    async load(
      request: Request,
      direction: PlanningDirection,
      now = new Date(),
    ): Promise<{ data: PlanningData; headers: Headers }> {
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
      const params = new URL(request.url).searchParams;
      const status = parseStatus(params.get("status"));
      const [budgets, accounts, categories] = await Promise.all([
        read("/budgets", BudgetList),
        read("/accounts", Schema.Array(UpdatedAccount)),
        read("/categories", Schema.Array(CategoryDto)),
      ]);
      const items = budgets.items.filter(
        (budget) => budget.direction === direction,
      );
      const visible = items.filter(matchesStatus(status));
      // An old link, a deleted one or one hidden by the filter falls back to the first card.
      const selected =
        (visible.find((budget) => budget.id === params.get("selected")) ??
          visible[0])?.id ?? null;
      const [history, movements] = selected
        ? await Promise.all([
            read(`/budgets/${selected}/history`, BudgetHistory),
            read(`/transactions?budgetId=${selected}&limit=5`, TransactionList),
          ])
        : [null, null];
      return {
        data: {
          user,
          direction,
          items,
          status,
          selected,
          history,
          movements: movements?.items ?? [],
          today: madridDate(now),
          accounts: [...accounts],
          categories: [...categories],
          budgets: [...budgets.items],
        },
        headers,
      };
    },
    async createBudget(request: Request, body: CreateBudgetBody) {
      const result = await client<unknown>("/budgets", {
        request,
        method: "POST",
        body,
      });
      return {
        data: decode(BudgetDto, result.data, result.headers),
        headers: result.headers,
      };
    },
    async updateBudget(
      request: Request,
      id: string,
      body: Partial<CreateBudgetBody>,
    ) {
      const result = await client<unknown>(`/budgets/${id}`, {
        request,
        method: "PATCH",
        body,
      });
      return {
        data: decode(BudgetDto, result.data, result.headers),
        headers: result.headers,
      };
    },
    async deleteBudget(request: Request, id: string) {
      const result = await client<unknown>(`/budgets/${id}`, {
        request,
        method: "DELETE",
      });
      return { headers: result.headers };
    },
  };
}

export type PlanningApi = ReturnType<typeof createPlanningApi>;
export const planningApi = createPlanningApi(serverHttp);
