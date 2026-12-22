import { DatabaseError } from "@/shared/errors.js";
import type { AccountInUse } from "@finex/shared/accounts/accounts.errors.js";
import {
  CreateAccountInput,
  HistoryBalance,
  UpdatedAccount,
  type UpdateAccountInput,
} from "@finex/shared/accounts/accounts.schema.js";
import { Context, Effect } from "effect";

export class AccountRepository extends Context.Tag("AccountRepository")<
  AccountRepository,
  {
    getUserAccounts: (
      userId: string,
    ) => Effect.Effect<UpdatedAccount[], DatabaseError>;
    getAccountById: (
      userId: string,
      accountId: string,
    ) => Effect.Effect<UpdatedAccount | null, DatabaseError>;
    getHistoryBalance: (
      userId: string,
      startDate: string,
      endDate: string,
      interval: "day" | "month",
      accountId?: string,
    ) => Effect.Effect<HistoryBalance, DatabaseError>;
    createAccount: (
      userId: string,
      input: CreateAccountInput,
    ) => Effect.Effect<UpdatedAccount, DatabaseError>;
    /** False when the account does not exist or belongs to another user. */
    updateAccount: (
      userId: string,
      accountId: string,
      input: UpdateAccountInput,
    ) => Effect.Effect<boolean, DatabaseError>;
    deleteAccount: (
      userId: string,
      accountId: string,
    ) => Effect.Effect<boolean, DatabaseError | AccountInUse>;
  }
>() {}
