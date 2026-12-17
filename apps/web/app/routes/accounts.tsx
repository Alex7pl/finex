import { data } from "react-router";
import type { Route } from "./+types/accounts";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { accountsAction } from "@/modules/accounts/accounts.action.server.js";
import { accountsApi } from "@/modules/accounts/accounts.api.server.js";
import { AccountsPage } from "@/modules/accounts/components/AccountsPage.js";

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await accountsApi.load(request);
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(({ request }: Route.ActionArgs) =>
  accountsAction(request),
);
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
