import {
  addWidget,
  dashboardWidgetSizeRules,
  defaultDashboardOrder,
  defaultDashboardSizes,
  moveWidget,
  removeWidget,
  resizeWidget,
  sanitizeDashboardLayout,
  type DashboardLayoutState,
  type DashboardWidgetId,
} from "@finex/shared/dashboard/dashboard-layout.js";
import * as SecureStore from "expo-secure-store";
import { createStore } from "@/store";

/* How the summary is arranged on this phone. It is the layout of the web: its narrowest size,
   "standard", takes half a row here and any other takes the whole of it. */

const KEY = "dashboard";
const firstLayout: DashboardLayoutState = {
  order: defaultDashboardOrder,
  sizes: { ...defaultDashboardSizes, "cash-flow": "wide", accounts: "wide", categories: "wide" },
};

function load() {
  try {
    const saved = SecureStore.getItem(KEY);
    return saved ? sanitizeDashboardLayout(JSON.parse(saved)) : firstLayout;
  } catch {
    return firstLayout;
  }
}
const store = createStore(load());
export const useLayout = store.use;

function save(changes: Partial<DashboardLayoutState>) {
  const layout = { ...store.get(), ...changes };
  store.set(layout);
  SecureStore.setItem(KEY, JSON.stringify(layout));
}

export const resetLayout = () => save(firstLayout);
export const setOrder = (order: DashboardWidgetId[]) => save({ order });
export const add = (id: DashboardWidgetId) => setOrder(addWidget(store.get().order, id));
export const remove = (id: DashboardWidgetId) => setOrder(removeWidget(store.get().order, id));
export const move = (id: DashboardWidgetId, to: number) => setOrder(moveWidget(store.get().order, id, to));

export const isHalf = ({ sizes }: DashboardLayoutState, id: DashboardWidgetId) => sizes[id] === "standard";
export const canBeHalf = (id: DashboardWidgetId) => dashboardWidgetSizeRules[id].allowedSizes.includes("standard");
export const setHalf = (id: DashboardWidgetId, half: boolean) =>
  save({ sizes: resizeWidget(store.get().sizes, id, half ? -1 : 1) });
