import {
  UpdatedAccount,
  HistoryBalance,
} from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { dashboardPaths } from "@finex/shared/dashboard/dashboard.paths.js";
import { resolvePeriod } from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardData, DashboardFilters } from "@finex/shared/dashboard/dashboard.types.js";
import { madridDay, madridMonth } from "@finex/shared/dates.js";
import { SourceList } from "@finex/shared/ledger/ledger.schema.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import {
  serverHttp,
  mergeResponseCookies,
  type ServerHttpClient,
} from "@/libs/http.server.js";

/* The last period chosen on this device. A cookie, not localStorage: the server needs it to load
   the right figures the first time. */
const PERIOD_COOKIE = "finex_period";
const savedPeriod = (request: Request) =>
  /(?:^|;\s*)finex_period=([\w-]+)/.exec(request.headers.get("cookie") ?? "")?.[1] ?? null;
const periodCookie = (period: string | null | undefined) =>
  `${PERIOD_COOKIE}=${period ?? ""}; Path=/; Max-Age=${period ? 31_536_000 : 0}; HttpOnly; SameSite=Lax`;

export function dashboardFilters(
  request: Request,
  now: Date,
): DashboardFilters {
  const params = new URL(request.url).searchParams;
  const today = madridDay(now);
  // Without a period in the address, the remembered one; if it no longer makes sense, this month.
  const saved = params.has("month") ? null : savedPeriod(request);
  const asked = params.get("period");
  const remembered = saved && resolvePeriod(saved, today) ? saved : null;
  const period = params.has("month") ? null : (asked ?? remembered);
  const resolved = period === null ? null : resolvePeriod(period, today);
  const custom = resolved?.custom ?? null;
  const month = resolved?.month ?? params.get("month") ?? madridMonth(now);
  const range = params.get("range") ?? "month";
  const accountId = params.get("accountId") ?? "";
  if (
    (period !== null && !resolved) ||
    !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) ||
    month > madridMonth(now) ||
    !["week", "month", "year"].includes(range) ||
    (accountId && !Schema.is(Schema.UUID)(accountId))
  ) {
    throw new ApiError(400, "InvalidDashboardFilters");
  }
  return {
    month,
    period,
    custom,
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
      const paths = dashboardPaths(filters, now);
      // The chart may cover the same months as another request: each path is asked once.
      const monthlyPromise = read(paths.monthly, HistoryBalance);
      const balancePromise =
        paths.balance === paths.monthly ? monthlyPromise : read(paths.balance, HistoryBalance);
      const calls = [
        read("/accounts", Schema.Array(UpdatedAccount)),
        monthlyPromise,
        balancePromise,
        paths.months === paths.balance ? balancePromise : read(paths.months, HistoryBalance),
        read(paths.transactions, TransactionList),
        read(paths.budgets, BudgetList),
        read(paths.incomes, SourceList),
        read(paths.debts, SourceList),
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
      // Going through the months forgets the chosen period: next time starts at the current month.
      if ((filters.period ?? null) !== savedPeriod(request))
        headers.append("set-cookie", periodCookie(filters.period));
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
