import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFixture } from "@finex/shared/dashboard/dashboard.fixtures.test-support.js";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { AccountsData } from "../accounts.types.js";
import { AccountsPage } from "./AccountsPage.js";

const transfer = dashboardFixture.transactions.items.find(
  (item) => item.is_internal_transfer,
)!;

function render(data: AccountsData) {
  const router = createMemoryRouter(
    [{ path: "/accounts", element: <AccountsPage data={data} /> }],
    { initialEntries: ["/accounts"] },
  );
  try {
    return renderToStaticMarkup(<RouterProvider router={router} />);
  } finally {
    router.dispose();
  }
}

test("AccountsPage shows real accounts, total, transfers and marks Cuentas as current", () => {
  const html = render({
    user: dashboardFixture.user,
    accounts: [
      ...dashboardFixture.accounts,
      { ...dashboardFixture.accounts[0]!, id: transfer.splits[0]!.account.id, name: "Ahorro real", balance: "-20.00" },
    ],
    transfers: [transfer],
  });
  for (const expected of [
    "Mi cuenta real",
    "Ahorro real",
    "130,25 €",
    "−20,00 €",
    "Eliminar Mi cuenta real",
    "Mover dinero",
    "Añadir una cuenta",
    transfer.from_account!.name,
  ])
    assert.ok(html.includes(expected), expected);
  assert.match(html, /<a(?=[^>]*href="\/accounts")(?=[^>]*aria-current="page")/);
  assert.ok(!html.includes("Aún no has movido dinero"));
});

test("AccountsPage empty state offers creating an account and hides transfers", () => {
  const html = render({ user: dashboardFixture.user, accounts: [], transfers: [] });
  for (const expected of [
    "0 cuentas",
    "0,00 €",
    "Crea tu primera cuenta",
    "Aún no has movido dinero entre tus cuentas.",
  ])
    assert.ok(html.includes(expected), expected);
  assert.ok(!html.includes("Mover dinero"));
  assert.ok(!html.includes("Reparto del dinero"));
});
