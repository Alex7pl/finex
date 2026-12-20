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
    route("movements", "routes/movements.tsx"),
    route("budgets", "routes/budgets.tsx"),
    route("goals", "routes/goals.tsx"),
    route("incomes", "routes/incomes.tsx"),
    route("debts", "routes/debts.tsx"),
  ]),
] satisfies RouteConfig;
