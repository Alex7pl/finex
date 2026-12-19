import { data } from "react-router";
import type { Route } from "./+types/movements";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { movementsAction } from "@/modules/movements/movements.action.server.js";
import { movementsApi } from "@/modules/movements/movements.api.server.js";
import { MovementsPage } from "@/modules/movements/components/MovementsPage.js";

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await movementsApi.load(request);
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(({ request }: Route.ActionArgs) =>
  movementsAction(request),
);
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
