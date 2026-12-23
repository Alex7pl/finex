import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import type { IconName } from "@/ui/Icon";
import { color } from "@/ui/theme";

/** Income in petrol, expenses in terracotta and transfers in stone: no money comes in or out. */
export const kindLook: Record<TransactionDto["kind"], { icon: IconName; background: string; color: string }> = {
  income: { icon: "ArrowDownLeft", background: color.petrolSoft, color: color.petrol },
  expense: { icon: "ArrowUpRight", background: color.dangerSoft, color: color.danger },
  transfer: { icon: "ArrowsLeftRight", background: color.ivory, color: color.inkMuted },
};
