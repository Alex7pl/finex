import { data } from "react-router";
import type { Route } from "./+types/budgets";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { createPlanningAction } from "@/modules/planning/planning.action.server.js";
import { planningApi } from "@/modules/planning/planning.api.server.js";
import { planningCopy } from "@/modules/planning/planning.copy.js";
import { PlanningPage } from "@/modules/planning/components/PlanningPage.js";

const planningAction = createPlanningAction("spending");

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await planningApi.load(request, "spending");
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(({ request }: Route.ActionArgs) =>
  planningAction(request),
);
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
