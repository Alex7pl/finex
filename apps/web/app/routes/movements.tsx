import { movementsCommands } from "@finex/shared/movements/movements.commands.js";
import { data } from "react-router";
import { commandAction } from "@/libs/command-action.server.js";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { movementsApi } from "@/modules/movements/movements.api.server.js";
import { MovementsPage } from "@/modules/movements/components/MovementsPage.js";
import type { Route } from "./+types/movements";

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await movementsApi.load(request);
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(commandAction(movementsCommands));
export function meta() {
  return [
    { title: "Movimientos | FineX" },
    {
      name: "description",
      content: "Qué entra, qué sale y en qué cuenta se nota.",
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
export default function Movements({ loaderData }: Route.ComponentProps) {
  return <MovementsPage data={loaderData} />;
}
