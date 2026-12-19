import type { TransactionDetail, TransactionFilters, TransactionList } from "@finex/shared/transactions/transactions.schema.js";
import type { DatabaseError } from "@/shared/errors.js";
import { Context, Effect } from "effect";

export class TransactionRepository extends Context.Tag("TransactionRepository")<
  TransactionRepository,
  {
    list: (userId: string, filters: TransactionFilters) => Effect.Effect<TransactionList, DatabaseError>;
    setCategory: (userId: string, id: string, categoryId: string | null) => Effect.Effect<TransactionDetail | null, DatabaseError>;
    findById: (userId: string, id: string) => Effect.Effect<TransactionDetail | null, DatabaseError>;
  }
>() {}
