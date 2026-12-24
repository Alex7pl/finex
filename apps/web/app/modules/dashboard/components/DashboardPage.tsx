import {
  dashboardWidgetIds,
  type DashboardWidgetId,
} from "@finex/shared/dashboard/dashboard-layout.js";
import { periodLabel } from "@finex/shared/dashboard/dashboard.range.js";
import type { DashboardData } from "@finex/shared/dashboard/dashboard.types.js";
import { widgetCopy } from "@finex/shared/dashboard/dashboard.widgets.js";
import { madridDay, madridMonth, monthLabel, shiftMonth } from "@finex/shared/dates.js";
import {
  ArrowCounterClockwiseIcon,
  CalendarBlankIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  ListIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigation } from "react-router";
import { PaintDefs } from "@/components/art/Paint.js";
import { notify } from "@/libs/notifications.js";
import { dashboardHref } from "../dashboard.url.js";
import { useDashboardLayout } from "../hooks/useDashboardLayout.js";
import { DashboardBackdrop } from "./DashboardBackdrop.js";
import { DashboardSidebar, MobileNavigation } from "./DashboardNavigation.js";
import { DashboardWidgetGrid } from "./DashboardWidgetGrid.js";
import { ProfileDialog } from "./ProfileDialog.js";
import { PeriodDialog } from "./PeriodDialog.js";
import { WidgetCatalog } from "./WidgetCatalog.js";

const monthStep =
  "grid size-11 place-items-center text-ink-muted transition-colors duration-500 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep";

export function DashboardPage({ dashboard }: { dashboard: DashboardData }) {
  const { filters } = dashboard;
  // El futuro no tiene resumen: el mes en curso es el último.
  const isCurrentMonth =
    filters.month >= madridMonth(new Date(dashboard.now));
  const navigation = useNavigation();
  const [profileOpen, setProfileOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const [rangeOpen, setRangeOpen] = useState(false);
  const closeRange = useCallback(() => setRangeOpen(false), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [layoutMessage, setLayoutMessage] = useState("");
  const {
    widgetOrder,
    widgetSizes,
    add,
    remove,
    move,
    moveRelative,
    resize,
    reset,
  } = useDashboardLayout();
  const hiddenWidgetCount = useMemo(
    () => dashboardWidgetIds.length - widgetOrder.length,
    [widgetOrder],
  );

  function addWidget(widgetId: DashboardWidgetId) {
    add(widgetId);
    const title = widgetCopy[widgetId].title;
    setLayoutMessage(`${title} añadido al dashboard.`);
    notify.success(`${title} añadido.`);
  }

  function removeWidget(widgetId: DashboardWidgetId) {
    remove(widgetId);
    const title = widgetCopy[widgetId].title;
    setLayoutMessage(`${title} quitado del dashboard.`);
    notify.info(`${title} ocultado. Puedes recuperarlo desde Añadir widgets.`);
  }

  function resetLayout() {
    reset();
    setLayoutMessage("Se ha restablecido la disposición predeterminada.");
    notify.success("Dashboard restablecido.");
  }

  return (
    <div className="relative min-h-screen bg-canvas font-sans text-ink">
      <PaintDefs />
      <DashboardBackdrop />
      <DashboardSidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={dashboard.user}
        onOpenProfile={() => {
          setMenuOpen(false);
          setProfileOpen(true);
        }}
      />
      <div className="relative z-10 lg:pl-[248px]">
        <main
          aria-busy={navigation.state !== "idle"}
          className="mx-auto max-w-[1320px] px-4 pb-32 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16"
        >
          <div className="fx-in mb-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-ink">
                {new Intl.DateTimeFormat("es-ES", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "Europe/Madrid",
                }).format(new Date(dashboard.now))}
              </p>
              <h1 className="font-serif text-[44px] font-normal leading-none tracking-[-0.015em] sm:text-[52px]">
                Hola, <em className="italic">{dashboard.user.username}</em>
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Aquí tienes una vista clara de cómo va tu dinero.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <nav
                aria-label="Periodo del resumen"
                className="flex min-h-11 items-center border border-[#d3c8b3] bg-ivory-soft"
              >
                {filters.custom ? null : (
                  <Link
                    to={dashboardHref(filters, { month: shiftMonth(filters.month, -1) })}
                    preventScrollReset
                    aria-label="Mes anterior"
                    className={monthStep}
                  >
                    <CaretLeftIcon size={16} aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setRangeOpen(true)}
                  title="Elegir fechas"
                  className="flex min-h-11 min-w-[132px] items-center justify-center gap-2 px-3 text-sm font-medium transition-colors duration-500 hover:text-petrol focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-deep"
                >
                  <CalendarBlankIcon size={16} aria-hidden="true" />
                  <span aria-live="polite" className="inline-block first-letter:uppercase">
                    {periodLabel(filters) ?? monthLabel(filters.month)}
                  </span>
                  <span className="sr-only">. Elegir fechas</span>
                </button>
                {filters.custom ? (
                  <Link
                    to={dashboardHref(filters, { month: filters.month })}
                    preventScrollReset
                    aria-label="Volver a ver por meses"
                    title="Volver a ver por meses"
                    className={monthStep}
                  >
                    <XIcon size={16} aria-hidden="true" />
                  </Link>
                ) : isCurrentMonth ? (
                  <span className={`${monthStep} opacity-30`}>
                    <CaretRightIcon size={16} aria-hidden="true" />
                  </span>
                ) : (
                  <Link
                    to={dashboardHref(filters, { month: shiftMonth(filters.month, 1) })}
                    preventScrollReset
                    aria-label="Mes siguiente"
                    className={monthStep}
                  >
                    <CaretRightIcon size={16} aria-hidden="true" />
                  </Link>
                )}
              </nav>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menú"
                aria-expanded={menuOpen}
                className="action-secondary grid size-11 place-items-center rounded-control lg:hidden"
              >
                <ListIcon size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditing((current) => !current)}
                aria-pressed={isEditing}
                className="action-secondary flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-medium"
              >
                {isEditing ? (
                  <CheckIcon size={16} aria-hidden="true" />
                ) : (
                  <SlidersHorizontalIcon size={16} aria-hidden="true" />
                )}
                {isEditing ? "Terminar" : "Personalizar"}
              </button>
            </div>
          </div>

          {isEditing ? (
            <section
              className="fx-in mb-6 flex flex-col justify-between gap-4 border border-[#dcc9a4] bg-parchment p-4 sm:flex-row sm:items-center"
              aria-label="Controles de personalización"
            >
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-ink">
                  Personaliza tu resumen
                </p>
                <p className="max-w-[560px] text-xs text-[#4a3a20]">
                  Arrastra, mueve o ajusta el ancho de cada widget. Los límites
                  protegen la legibilidad y los cambios se guardan en este
                  dispositivo.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogOpen(true)}
                  className="action-primary flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-semibold"
                >
                  <PlusIcon size={16} aria-hidden="true" /> Añadir widgets
                  {hiddenWidgetCount > 0 ? ` (${hiddenWidgetCount})` : ""}
                </button>
                <button
                  type="button"
                  onClick={resetLayout}
                  className="action-secondary flex min-h-11 items-center gap-2 rounded-control border-transparent px-4 text-sm font-medium"
                >
                  <ArrowCounterClockwiseIcon size={16} aria-hidden="true" />{" "}
                  Restablecer
                </button>
              </div>
            </section>
          ) : null}

          <p className="sr-only" aria-live="polite">
            {layoutMessage}
          </p>
          <DashboardWidgetGrid
            dashboard={dashboard}
            widgetOrder={widgetOrder}
            widgetSizes={widgetSizes}
            isEditing={isEditing}
            onMove={move}
            onMoveRelative={moveRelative}
            onResize={resize}
            onRemove={removeWidget}
            onOpenCatalog={() => setCatalogOpen(true)}
            onLayoutMessage={setLayoutMessage}
          />
        </main>
      </div>
      <MobileNavigation
        user={dashboard.user}
        onOpenProfile={() => setProfileOpen(true)}
      />
      {navigation.state !== "idle" ? (
        <p
          role="status"
          className="fixed bottom-20 right-5 z-30 bg-night p-3 text-sm text-ivory lg:bottom-5"
        >
          Actualizando datos…
        </p>
      ) : null}
      {profileOpen ? (
        <ProfileDialog user={dashboard.user} onClose={closeProfile} />
      ) : null}
      {rangeOpen ? (
        <PeriodDialog filters={filters} today={madridDay(new Date(dashboard.now))} onClose={closeRange} />
      ) : null}
      <WidgetCatalog
        open={catalogOpen}
        visibleWidgetIds={widgetOrder}
        onAdd={addWidget}
        onClose={() => setCatalogOpen(false)}
      />
    </div>
  );
}
