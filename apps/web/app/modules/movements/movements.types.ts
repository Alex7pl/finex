import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type {
  TransactionDetail,
  TransactionList,
} from "@finex/shared/transactions/transactions.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";
import type { MovementFilters } from "./movements.filters.js";

export interface MovementsData {
  user: UserProfile;
  accounts: UpdatedAccount[];
  categories: CategoryDto[];
  budgets: BudgetDto[];
  list: TransactionList;
  /** El movimiento abierto, o nada si no hay ninguno o ya no existe. */
  detail: TransactionDetail | null;
  /** La deuda que paga el movimiento abierto, si paga alguna. */
  debt: SourceDto | null;
  filters: MovementFilters;
}

export type MovementsIntent =
  | "create-movement"
  | "update-movement"
  | "delete-movement"
  | "settle"
  | "set-category"
  | "create-category"
  | "update-category";

export type MovementsActionData =
  | {
      ok: true;
      intent: MovementsIntent;
      message: string;
      /** Categoría recién creada, para seleccionarla en el formulario. */
      category?: { id: string; name: string };
    }
  | { ok: false; intent: MovementsIntent; message: string };
