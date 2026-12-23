import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import type { UserProfile } from "@finex/shared/users/users.schema.js";

export interface AccountsData {
  user: UserProfile;
  accounts: UpdatedAccount[];
  transfers: readonly TransactionDto[];
}
