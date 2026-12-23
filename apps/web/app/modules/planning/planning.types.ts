import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type {
  BudgetDto,
  BudgetHistory,
} from "@finex/shared/budgets/budgets.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type { PlanningDirection } from "@finex/shared/planning/planning.copy.js";
import type { ShelfStatus } from "@finex/shared/planning/planning.metrics.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";

export interface PlanningData {
  user: UserProfile;
  direction: PlanningDirection;
  /** Todos los de esta página, sin filtrar. */
  items: BudgetDto[];
  status: ShelfStatus;
  /** El elegido en la URL o, si no está a la vista, el primero visible. */
  selected: string | null;
  history: BudgetHistory | null;
  movements: readonly TransactionDto[];
  /** Hoy en Europe/Madrid, `YYYY-MM-DD`. */
  today: string;
  /** Lo que necesita el diálogo de nuevo movimiento. */
  accounts: UpdatedAccount[];
  categories: CategoryDto[];
  budgets: BudgetDto[];
}
