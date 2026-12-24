import type { BudgetDto } from "@finex/shared/budgets/budgets.schema.js";
import { planningCopy, resetCopy } from "@finex/shared/planning/planning.copy.js";
import {
  isFlagged,
  matchesStatus,
  planningCard,
  planningSummary,
  type ShelfStatus,
} from "@finex/shared/planning/planning.metrics.js";
import { ArrowCounterClockwiseIcon, ListIcon, PlusIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { LevelOrb, PaintDefs } from "@/components/art/Paint.js";
import { shelfHref } from "@/libs/shelf-url.js";
import { DashboardBackdrop } from "../../dashboard/components/DashboardBackdrop.js";
import {
  DashboardSidebar,
  MobileNavigation,
} from "../../dashboard/components/DashboardNavigation.js";
import { ProfileDialog } from "../../dashboard/components/ProfileDialog.js";
import { MovementDialog } from "../../movements/components/MovementDialog.js";
import type { PlanningData } from "../planning.types.js";
import { PlanningDetail } from "./PlanningDetail.js";
import {
  DeletePlanningDialog,
  PlanningFormDialog,
  ResetPlanningDialog,
} from "./PlanningDialogs.js";

const cell =
  "transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-gold-deep";

export function PlanningPage({ data }: { data: PlanningData }) {
  const { user, direction, items, status, today } = data;
  const copy = planningCopy[direction];
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dialog, setDialog] = useState<
    "create" | "delete" | "movement" | "reset" | "reset-all" | null
  >(null);
  // Se guarda el que se edita: al cambiarlo puede dejar de cumplir el filtro y no estar a la vista.
  const [editing, setEditing] = useState<BudgetDto | null>(null);
  const closeDialog = useCallback(() => {
    setDialog(null);
    setEditing(null);
  }, []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const saved = useCallback(
    (id?: string) => {
      closeDialog();
      // The saved one shows whatever the filter was, and comes selected.
      if (id)
        navigate(shelfHref(copy.path, { status: "all", selected: id }), {
          preventScrollReset: true,
        });
    },
    [navigate, copy.path, closeDialog],
  );

  const visible = items.filter(matchesStatus(status));
  const selected = visible.find((budget) => budget.id === data.selected) ?? null;
  const summary = planningSummary(items);
  const flagged = items.filter(isFlagged).length;
  const filters: [ShelfStatus, string, number][] = [
    ["all", "Todos", items.length],
    ["a", copy.filterA, items.length - flagged],
    ["b", copy.filterB, flagged],
  ];

  // On a phone the detail sits below the shelf: bring it into view after choosing a card.
  const detailRef = useRef<HTMLDivElement>(null);
  const previous = useRef(data.selected);
  useEffect(() => {
    if (previous.current === data.selected) return;
    previous.current = data.selected;
    const node = detailRef.current;
    if (node && node.getBoundingClientRect().top > window.innerHeight * 0.75)
      node.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  }, [data.selected]);

  return (
    <div className="relative min-h-screen bg-canvas font-sans text-ink">
      <PaintDefs />
      <DashboardBackdrop />
      <DashboardSidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        current={copy.section}
        onOpenProfile={() => {
          setMenuOpen(false);
          setProfileOpen(true);
        }}
      />
      <div className="relative z-10 lg:pl-[248px]">
        <main className="mx-auto flex max-w-[1240px] flex-col gap-10 px-4 pb-32 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16">
          <header className="fx-in flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-ink">
                {items.length} {items.length === 1 ? copy.one : copy.many}
              </p>
              <h1 className="font-serif text-[44px] font-normal leading-none tracking-[-0.015em] sm:text-[52px]">
                Tus <em className="italic">{copy.many}</em>
              </h1>
              <p className="mt-1 text-sm text-ink-muted">{copy.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {direction === "spending" && items.some((budget) => budget.period) ? (
                <button
                  type="button"
                  onClick={() => setDialog("reset-all")}
                  className="action-secondary flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-medium"
                >
                  <ArrowCounterClockwiseIcon size={16} aria-hidden="true" />
                  {resetCopy.all}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDialog("create")}
                className="action-primary flex min-h-11 items-center gap-2 rounded-control px-5 text-sm font-semibold"
              >
                <PlusIcon size={16} aria-hidden="true" />
                {copy.create}
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menú"
                aria-expanded={menuOpen}
                className="action-secondary grid size-11 place-items-center rounded-control lg:hidden"
              >
                <ListIcon size={18} aria-hidden="true" />
              </button>
            </div>
          </header>

          <section
            aria-labelledby="planning-total-title"
            className="fx-in fx-d1 flex flex-wrap items-end justify-between gap-8 border-b border-border pb-7"
          >
            <div className="flex flex-col gap-2">
              <h2 id="planning-total-title" className="text-[13px] font-medium text-ink-muted">
                {copy.total}
              </h2>
              <p className="font-serif text-[52px] leading-[0.95] tracking-[-0.01em] tabular-nums sm:text-[64px]">
                {summary.total}
              </p>
            </div>
            <div className="flex max-w-[640px] flex-[1_1_420px] flex-col gap-3.5">
              <dl className="flex flex-wrap gap-x-8 gap-y-2">
                {summary.stats.map((stat) => (
                  <div key={stat.label} className="flex flex-col gap-0.5">
                    <dt className="text-xs text-ink-muted">{stat.label}</dt>
                    <dd className="font-serif text-2xl font-medium leading-tight tabular-nums">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {summary.segments.length ? (
                <>
                  <div role="img" aria-label={`Reparto entre ${copy.many}`} className="flex h-2 gap-0.5">
                    {summary.segments.map((segment) => (
                      <span
                        key={segment.name}
                        title={segment.name}
                        style={{ flex: `${segment.share} 1 0`, backgroundColor: segment.color }}
                      />
                    ))}
                  </div>
                  <ul className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-ink-muted">
                    {summary.segments.map((segment) => (
                      <li key={segment.name} className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2 rounded-[999px_999px_0_0]"
                          style={{ backgroundColor: segment.color }}
                        />
                        {segment.name}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="planning-shelf-title" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="planning-shelf-title" className="text-[15px] font-semibold">
                {copy.shelf}
              </h2>
              <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
                {filters.map(([value, label, count]) => (
                  <Link
                    key={value}
                    to={shelfHref(copy.path, { status: value, selected: data.selected })}
                    preventScrollReset
                    aria-current={status === value ? "true" : undefined}
                    className={`flex min-h-11 items-center gap-1.5 rounded-control px-3.5 text-[13px] font-medium ${status === value ? "action-primary" : "action-secondary"}`}
                  >
                    {label}
                    <span className="tabular-nums opacity-70">{count}</span>
                  </Link>
                ))}
              </nav>
            </div>

            <div ref={detailRef} className="scroll-mt-4">
              <ul className="polyptych grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))]">
                {visible.map((budget) => {
                  const card = planningCard(budget, today);
                  const name = budget.name ?? copy.fallbackName;
                  const on = budget.id === selected?.id;
                  return (
                    <li key={budget.id} className="fx-cell flex">
                      <Link
                        to={shelfHref(copy.path, { status, selected: budget.id })}
                        preventScrollReset
                        aria-current={on ? "true" : undefined}
                        className={`flex min-w-0 flex-1 flex-col gap-3 px-4 pb-5 pt-[18px] ${cell} ${on ? "bg-parchment" : "bg-ivory-soft"}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[10px] uppercase tracking-[0.12em] ${card.alert ? "text-terracotta-deep" : "text-petrol"}`}
                          >
                            {card.status}
                          </span>
                          {on ? <span aria-hidden="true" className="light-node size-1.5 shrink-0" /> : null}
                        </span>
                        <span className="self-center">
                          <LevelOrb
                            percent={card.fill}
                            label={`${name}: ${card.line}`}
                            size={104}
                            tone={card.alert ? "ember" : "gold"}
                            paceLevel={card.paceLevel}
                            dashed={card.exceeded}
                          />
                        </span>
                        <span className="flex min-w-0 flex-col gap-[3px]">
                          <span className="text-sm font-semibold [overflow-wrap:anywhere]">{name}</span>
                          <strong
                            className={`font-serif text-[27px] font-medium leading-[1.1] tabular-nums ${card.exceeded ? "text-danger" : ""}`}
                          >
                            {card.big}
                          </strong>
                          <span className="text-xs text-ink-muted [text-wrap:balance]">{card.sub}</span>
                          <span
                            className={`text-xs font-medium [text-wrap:balance] ${card.alert ? "text-terracotta-deep" : "text-petrol"}`}
                          >
                            {card.line}
                          </span>
                          {card.pending ? (
                            <span className="text-xs text-ink-muted">{card.pending}</span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
                <li className="fx-cell flex bg-background">
                  <button
                    type="button"
                    onClick={() => setDialog("create")}
                    className={`flex min-h-[200px] flex-1 flex-col items-center justify-center gap-2.5 px-4 py-5 text-ink-soft ${cell}`}
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-[54px] w-11 place-items-center rounded-[999px_999px_0_0] border border-dashed border-gold-deep text-gold-ink"
                    >
                      <PlusIcon size={18} />
                    </span>
                    <span className="text-center text-sm font-medium">{copy.add}</span>
                    <span className="text-center text-xs text-ink-muted">{copy.addHint}</span>
                  </button>
                </li>
              </ul>
              {selected && data.history ? (
                <PlanningDetail
                  budget={selected}
                  card={planningCard(selected, today)}
                  history={data.history}
                  movements={data.movements}
                  today={today}
                  onAct={() => setDialog("movement")}
                  onEdit={() => setEditing(selected)}
                  onReset={() => setDialog("reset")}
                  onDelete={() => setDialog("delete")}
                />
              ) : (
                <p className="-mt-px border border-[#d3c8b3] bg-ivory-soft p-6 text-sm text-ink-muted">
                  {items.length ? copy.emptyFilter : copy.empty}
                </p>
              )}
            </div>
          </section>
        </main>
      </div>
      <MobileNavigation
        user={user}
        current={copy.section}
        onOpenProfile={() => setProfileOpen(true)}
      />
      {dialog === "create" ? (
        <PlanningFormDialog
          direction={direction}
          today={today}
          onClose={closeDialog}
          onSaved={saved}
        />
      ) : null}
      {editing ? (
        <PlanningFormDialog
          direction={direction}
          budget={editing}
          today={today}
          onClose={closeDialog}
          onSaved={saved}
        />
      ) : null}
      {dialog === "reset-all" ? <ResetPlanningDialog onClose={closeDialog} /> : null}
      {dialog === "reset" && selected ? (
        <ResetPlanningDialog budget={selected} onClose={closeDialog} />
      ) : null}
      {dialog === "delete" && selected ? (
        <DeletePlanningDialog budget={selected} onClose={closeDialog} />
      ) : null}
      {dialog === "movement" && selected ? (
        <MovementDialog
          data={data}
          onClose={closeDialog}
          initial={{
            type: direction === "saving" ? "income" : "expense",
            budget: selected.id,
          }}
        />
      ) : null}
      {profileOpen ? <ProfileDialog user={user} onClose={closeProfile} /> : null}
    </div>
  );
}
