import type { UpdatedAccount } from "@finex/shared/accounts/accounts.schema.js";
import { openTab } from "@/features/navigation/openTab";
import { toast } from "@/ui/toasts";

/** Money always moves in an account: whoever has none is taken to create the first one. */
export function missingAccount(accounts: readonly UpdatedAccount[] | undefined) {
  if (accounts?.length !== 0) return false;
  toast("Crea antes una cuenta.", "warning");
  openTab("/accounts");
  return true;
}
