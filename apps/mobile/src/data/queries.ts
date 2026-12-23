import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { BudgetList } from "@finex/shared/budgets/budgets.schema.js";
import { CategoryDto } from "@finex/shared/categories/categories.schema.js";
import { SourceList, type SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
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

/** Fixed incomes or debts, with what has happened to them in a month (`YYYY-MM`). */
export const useSources = (kind: SourceKind, month: string) => useApi(`${sourcesCopy[kind].path}?month=${month}`, SourceList);
