import { data } from "react-router";
import type { Route } from "./+types/incomes";
import { routeAction, routeHandler } from "@/libs/route-handler.server.js";
import { createSourcesAction } from "@/modules/sources/sources.action.server.js";
import { sourcesApi } from "@/modules/sources/sources.api.server.js";
import { sourcesCopy } from "@/modules/sources/sources.copy.js";
import { SourcesPage } from "@/modules/sources/components/SourcesPage.js";

const sourcesAction = createSourcesAction("income");

export const loader = routeHandler(async ({ request }: Route.LoaderArgs) => {
  const result = await sourcesApi.load(request, "income");
  return data(result.data, { headers: result.headers });
});
export const action = routeAction(({ request }: Route.ActionArgs) =>
  sourcesAction(request),
);
export function meta() {
  return [
    { title: sourcesCopy.income.title },
    { name: "description", content: sourcesCopy.income.description },
  ];
}
export function headers({ loaderHeaders, actionHeaders }: Route.HeadersArgs) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const source of [loaderHeaders, actionHeaders])
    for (const cookie of source.getSetCookie())
      headers.append("set-cookie", cookie);
  return headers;
}
export default function Incomes({ loaderData }: Route.ComponentProps) {
  return <SourcesPage data={loaderData} />;
}
