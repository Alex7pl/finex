import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { Schema } from "effect";
import { useApi } from "./query";

export const useUser = () => useApi("/users/me", UserProfile);

const Accounts = Schema.Array(UpdatedAccount);
export const useAccounts = () => useApi("/accounts", Accounts);

const Categories = Schema.Array(CategoryDto);
export const useCategories = () => useApi("/categories", Categories);

/** Budgets and goals, as they are this month. */
export const useBudgets = () => useApi("/budgets", BudgetList);
