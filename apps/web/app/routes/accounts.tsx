import { accountsCommands } from "@finex/shared/accounts/accounts.commands.js";
import { data } from "react-router";
import { commandAction } from "@/libs/command-action.server.js";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { accountsApi } from "@/modules/accounts/accounts.api.server.js";
import { AccountsPage } from "@/modules/accounts/components/AccountsPage.js";
import type { Route } from "./+types/accounts";

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await accountsApi.load(request);
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(commandAction(accountsCommands));
export function meta() {
  return [
    { title: "Cuentas | FineX" },
    {
      name: "description",
      content: "Tus cuentas, su saldo y las transferencias entre ellas.",
    },
  ];
}
export function headers({ loaderHeaders, actionHeaders }: Route.HeadersArgs) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const source of [loaderHeaders, actionHeaders])
    for (const cookie of source.getSetCookie())
      headers.append("set-cookie", cookie);
  return headers;
}
export default function Accounts({ loaderData }: Route.ComponentProps) {
  return <AccountsPage data={loaderData} />;
}
