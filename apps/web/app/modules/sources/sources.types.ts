import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type {
  SourceDto,
  SourceHistory,
  SourceKind,
} from "@finex/shared/ledger/ledger.schema.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";

export type { SourceKind };

/** Ingresos: `a` activos, `b` en pausa. Deudas: `a` en curso, `b` saldadas. */
export type SourcesStatus = "all" | "a" | "b";

export interface SourcesData {
  user: UserProfile;
  kind: SourceKind;
  /** Todos los de esta página, sin filtrar, con las cifras del mes en curso. */
  items: SourceDto[];
  /** Los del otro tipo, para las cifras cruzadas del resumen. */
  others: SourceDto[];
  status: SourcesStatus;
  /** El elegido en la URL o, si no está a la vista, el primero visible. */
  selected: string | null;
  history: SourceHistory | null;
  movements: readonly TransactionDto[];
  /** Hoy en Europe/Madrid, `YYYY-MM-DD`. */
  today: string;
  accounts: UpdatedAccount[];
  categories: CategoryDto[];
}

export type SourcesIntent =
  | "save-source"
  | "toggle-source"
  | "delete-source"
  | "accrue"
  | "accrue-month";

export type SourcesActionData =
  | { ok: true; intent: SourcesIntent; message: string; id?: string }
  | { ok: false; intent: SourcesIntent; message: string };
