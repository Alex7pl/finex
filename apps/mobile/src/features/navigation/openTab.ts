import { router } from "expo-router";
import { closeSheets } from "@/ui/sheets";

/** Goes to one of the main screens from anywhere, leaving behind whatever was over them. */
export function openTab(href: "/" | "/movements" | "/accounts" | "/plan") {
  closeSheets();
  router.dismissTo(href);
}
