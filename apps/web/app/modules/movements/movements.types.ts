import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type { SourceDto } from "@finex/shared/ledger/ledger.schema.js";
import type { MovementFilters } from "@finex/shared/movements/movements.filters.js";
import type {
  TransactionDetail,
  TransactionList,
} from "@finex/shared/transactions/transactions.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";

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
