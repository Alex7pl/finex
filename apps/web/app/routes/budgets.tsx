import { planningCommands } from "@finex/shared/planning/planning.commands.js";
import { planningCopy } from "@finex/shared/planning/planning.copy.js";
import { data } from "react-router";
import { commandAction } from "@/libs/command-action.server.js";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { planningApi } from "@/modules/planning/planning.api.server.js";
import { PlanningPage } from "@/modules/planning/components/PlanningPage.js";
import type { Route } from "./+types/budgets";

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await planningApi.load(request, "spending");
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(commandAction(planningCommands("spending")));
export function meta() {
  return [
    { title: planningCopy.spending.title },
    { name: "description", content: planningCopy.spending.description },
  ];
}
export function headers({ loaderHeaders, actionHeaders }: Route.HeadersArgs) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const source of [loaderHeaders, actionHeaders])
    for (const cookie of source.getSetCookie())
      headers.append("set-cookie", cookie);
  return headers;
}
export default function Budgets({ loaderData }: Route.ComponentProps) {
  return <PlanningPage data={loaderData} />;
}
