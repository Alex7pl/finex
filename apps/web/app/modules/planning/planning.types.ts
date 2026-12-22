import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type {
  BudgetDto,
  BudgetHistory,
} from "@finex/shared/budgets/budgets.schema.js";
import type { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";

/** `saving` es la página de Objetivos; `spending`, la de Presupuestos. */
export type PlanningDirection = BudgetDto["direction"];

/** `a`: en curso / bajo control. `b`: completados / en riesgo. */
export type PlanningStatus = "all" | "a" | "b";

export interface PlanningData {
  user: UserProfile;
  direction: PlanningDirection;
  /** Todos los de esta página, sin filtrar. */
  items: BudgetDto[];
  status: PlanningStatus;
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

export type PlanningIntent = "create-budget" | "update-budget" | "delete-budget";

export type PlanningActionData =
  | { ok: true; intent: PlanningIntent; message: string; id?: string }
  | { ok: false; intent: PlanningIntent; message: string };
