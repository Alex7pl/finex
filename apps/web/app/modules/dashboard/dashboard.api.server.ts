import { Schema } from "effect";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import {
  UpdatedAccount,
  HistoryBalance,
} from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { ApiError } from "@/libs/api-error.js";
import {
  serverHttp,
  mergeResponseCookies,
  type ServerHttpClient,
} from "@/libs/http.server.js";
import { madridMonth, monthStart } from "./dashboard-period.js";
import type { DashboardData, DashboardFilters } from "./dashboard.types.js";

const SourceList = Schema.Struct({ items: Schema.Array(SourceDto) });

export function dashboardFilters(
  request: Request,
  now: Date,
): DashboardFilters {
  const params = new URL(request.url).searchParams;
  const month = params.get("month") ?? madridMonth(now);
  const range = params.get("range") ?? "month";
  const accountId = params.get("accountId") ?? "";
  if (
    !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) ||
    month > madridMonth(now) ||
    !["week", "month", "year"].includes(range) ||
    (accountId && !Schema.is(Schema.UUID)(accountId))
  ) {
    throw new ApiError(400, "InvalidDashboardFilters");
  }
  return {
    month,
    range: range as DashboardFilters["range"],
    accountId,
  };
}

export function createDashboardApi(client: ServerHttpClient) {
  return async (
    request: Request,
    now = new Date(),
  ): Promise<{ data: DashboardData; headers: Headers }> => {
    const filters = dashboardFilters(request, now);
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    let forwarded = request;
    async function read<A, I>(path: string, schema: Schema.Schema<A, I>) {
      const result = await client<unknown>(path, { request: forwarded }).catch(
        (error: unknown) => {
          if (error instanceof ApiError) {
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
        },
      );
      for (const cookie of result.headers.getSetCookie())
        headers.append("set-cookie", cookie);
      try {
        return Schema.decodeUnknownSync(schema)(result.data);
      } catch {
        throw new ApiError(502, "InvalidApiResponse", undefined, headers);
      }
    }
    try {
      // Authenticate here: parent and child loaders may run concurrently. Reuse refreshed
      // cookies for subsequent calls instead of sending an expired cookie to every endpoint.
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
      const start = monthStart(filters.month);
      const end = new Date(
        Math.min(monthStart(filters.month, 1).getTime(), now.getTime()),
      );
      const chartStart =
        filters.range === "year"
          ? monthStart(filters.month, -11)
          : filters.range === "week"
            ? new Date(end.getTime() - 7 * 86400000)
            : start;
      const historyPath = (from: Date, interval: string) => {
        const params = new URLSearchParams({
          dateFrom: from.toISOString(),
          dateTo: end.toISOString(),
          interval,
        });
        if (filters.accountId) params.set("accountId", filters.accountId);
        return `/accounts/balance-history?${params}`;
      };
      const transactionParams = new URLSearchParams({
        dateFrom: start.toISOString(),
        dateTo: new Date(end.getTime() - 1).toISOString(),
        limit: "5",
        sortOrder: "desc",
      });
      if (filters.accountId)
        transactionParams.set("accountId", filters.accountId);
      const budgetParams = new URLSearchParams({ month: filters.month });
      if (filters.accountId) budgetParams.set("accountId", filters.accountId);
      const monthlyPromise = read(historyPath(start, "day"), HistoryBalance);
      const balancePromise =
        filters.range === "month"
          ? monthlyPromise
          : read(
              historyPath(
                chartStart,
                filters.range === "year" ? "month" : "day",
              ),
              HistoryBalance,
            );
      const calls = [
        read("/accounts", Schema.Array(UpdatedAccount)),
        monthlyPromise,
        balancePromise,
        // The year chart already asks for these months.
        filters.range === "year"
          ? balancePromise
          : read(
              historyPath(monthStart(filters.month, -5), "month"),
              HistoryBalance,
            ),
        read(`/transactions?${transactionParams}`, TransactionList),
        read(`/budgets?${budgetParams}`, BudgetList),
        read(`/incomes?month=${filters.month}`, SourceList),
        read(`/debts?month=${filters.month}`, SourceList),
      ] as const;
      const results = await Promise.allSettled(calls);
      const failed = results.find((result) => result.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
      const [
        accounts,
        monthly,
        balance,
        months,
        transactions,
        budgets,
        incomes,
        debts,
      ] = await Promise.all(calls);
      return {
        data: {
          user,
          accounts: [...accounts],
          monthly,
          balance,
          months,
          transactions,
          budgets: budgets.items.filter((b) => b.direction === "spending"),
          goals: budgets.items.filter((b) => b.direction === "saving"),
          incomes: incomes.items,
          debts: debts.items,
          filters,
          now: now.toISOString(),
        },
        headers,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        // Preserve cookies even if one widget fails after another refreshed the session.
        if (error.headers !== headers)
          for (const cookie of error.headers.getSetCookie())
            headers.append("set-cookie", cookie);
        throw new ApiError(error.status, error.code, error.requestId, headers);
      }
      throw error;
    }
  };
}
export const loadDashboard = createDashboardApi(serverHttp);
