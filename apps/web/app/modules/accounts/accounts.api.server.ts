import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { Schema } from "effect";
import { ApiError } from "@/libs/api-error.js";
import {
  mergeResponseCookies,
  serverHttp,
  type ServerHttpClient,
} from "@/libs/http.server.js";
import type { AccountsData } from "./accounts.types.js";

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

export function createAccountsApi(client: ServerHttpClient) {
  return {
    async load(
      request: Request,
    ): Promise<{ data: AccountsData; headers: Headers }> {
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
      const transferParams = new URLSearchParams({
        internalTransfer: "true",
        limit: "6",
        sortOrder: "desc",
      });
      const [accounts, transfers] = await Promise.all([
        read("/accounts", Schema.Array(UpdatedAccount)),
        read(`/transactions?${transferParams}`, TransactionList),
      ]);
      return {
        data: { user, accounts: [...accounts], transfers: transfers.items },
        headers,
      };
    },
  };
}

export const accountsApi = createAccountsApi(serverHttp);
