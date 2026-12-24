import { Context, Effect } from "effect";
import type { IncomePlanWrite, SourceDto, SourceHistory, SourceKind, SourceWrite, MovementWrite, TransferWrite, AccrualWrite, SplitWrite, SourceNotFound } from "@finex/shared/ledger/ledger.schema.js";
import type { ValidationError } from "@finex/shared/errors.js";
import type { TransactionNotFound } from "@finex/shared/transactions/transactions.errors.js";
import type { DatabaseError } from "@/shared/errors.js";
type Failure = DatabaseError | ValidationError | SourceNotFound | TransactionNotFound;
export class LedgerRepository extends Context.Tag("LedgerRepository")<LedgerRepository, {
  /** `month` is `YYYY-MM` in Europe/Madrid and defaults to the current one. */
  list: (user: string, kind: SourceKind, id?: string, month?: string) => Effect.Effect<SourceDto[], Failure>;
  history: (user: string, kind: SourceKind, id: string) => Effect.Effect<SourceHistory["points"], Failure>;
  save: (user: string, kind: SourceKind, data: Partial<SourceWrite>, id?: string) => Effect.Effect<string, Failure>;
  delete: (user: string, kind: SourceKind, id: string) => Effect.Effect<void, Failure>;
  createMovement: (user: string, data: MovementWrite) => Effect.Effect<string, Failure>;
  createTransfer: (user: string, data: TransferWrite) => Effect.Effect<string, Failure>;
  accrue: (user: string, kind: SourceKind, id: string, data: AccrualWrite) => Effect.Effect<string, Failure>;
  /** Saves how an income is shared out and brings its pending movements of this month up to date. */
  savePlan: (user: string, id: string, plan: IncomePlanWrite) => Effect.Effect<void, Failure>;
  /** Creates the movements of the plan that are missing this month, all pending. */
  createPlanMovements: (user: string, id: string) => Effect.Effect<void, Failure>;
  /** Deletes the ones created this month that are still pending. */
  deletePlanMovements: (user: string, id: string) => Effect.Effect<void, Failure>;
  /** Replaces a movement keeping its type, its source and the interest fixed when it was registered. */
  updateMovement: (user: string, id: string, data: MovementWrite | TransferWrite) => Effect.Effect<void, Failure>;
  deleteMovement: (user: string, id: string) => Effect.Effect<void, Failure>;
  settle: (user: string, id: string, splits: readonly SplitWrite[]) => Effect.Effect<void, Failure>;
}>() {}
