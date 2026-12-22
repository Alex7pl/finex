import { Schema } from "effect";
import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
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
import type { AccountsData } from "./accounts.types.js";

export interface CreateAccountBody {
  name: string;
  color: string;
}

export interface TransferBody {
  amount: string;
  description: string | null;
  from_account_id: string;
  to_account_id: string;
}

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
    async getAccount(request: Request, accountId: string) {
      const result = await client<unknown>(`/accounts/${accountId}`, {
        request,
      });
      return {
        data: decode(UpdatedAccount, result.data, result.headers),
        headers: result.headers,
      };
    },
    async createAccount(request: Request, body: CreateAccountBody) {
      const result = await client<unknown>("/accounts", {
        request,
        method: "POST",
        body,
      });
      return {
        data: decode(UpdatedAccount, result.data, result.headers),
        headers: result.headers,
      };
    },
    async updateAccount(
      request: Request,
      accountId: string,
      body: Partial<CreateAccountBody>,
    ) {
      const result = await client<unknown>(`/accounts/${accountId}`, {
        request,
        method: "PATCH",
        body,
      });
      return {
        data: decode(UpdatedAccount, result.data, result.headers),
        headers: result.headers,
      };
    },
    async createTransfer(
      request: Request,
      { to_account_id, ...body }: TransferBody,
    ) {
      // The API takes destination lines; this page always moves the whole amount to one account.
      const result = await client<unknown>("/transactions", {
        request,
        method: "POST",
        body: {
          type: "transfer",
          ...body,
          splits: [{ account_id: to_account_id, amount: body.amount }],
        },
      });
      return {
        data: decode(TransactionDto, result.data, result.headers),
        headers: result.headers,
      };
    },
    async deleteAccount(request: Request, accountId: string) {
      const result = await client<unknown>(`/accounts/${accountId}`, {
        request,
        method: "DELETE",
      });
      return { headers: result.headers };
    },
  };
}

export type AccountsApi = ReturnType<typeof createAccountsApi>;
export const accountsApi = createAccountsApi(serverHttp);
