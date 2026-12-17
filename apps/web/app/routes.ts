import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  layout("layouts/AuthLayout.tsx", [
    route("dashboard", "routes/dashboard.tsx"),
    route("accounts", "routes/accounts.tsx"),
  ]),
] satisfies RouteConfig;
