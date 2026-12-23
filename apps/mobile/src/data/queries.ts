import { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { UserProfile } from "@finex/shared/users/users.schema.js";
import { Schema } from "effect";
import { useApi } from "./query";

export const useUser = () => useApi("/users/me", UserProfile);

const Accounts = Schema.Array(UpdatedAccount);
export const useAccounts = () => useApi("/accounts", Accounts);
