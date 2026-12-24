import type { ShelfStatus } from "@finex/shared/planning/planning.metrics.js";
import { planBadge } from "@finex/shared/sources/planner.metrics.js";
import { sourcesCopy } from "@finex/shared/sources/sources.copy.js";
import {
  matchesStatus,
  monthName,
  monthlySum,
  sourceCard,
  sourcesSummary,
} from "@finex/shared/sources/sources.metrics.js";
import { CalendarCheckIcon, ListIcon, PlusIcon } from "@phosphor-icons/react";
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
import type { SourcesData } from "../sources.types.js";
import { Segments } from "./IncomePlanner.js";
import { SourcesDetail } from "./SourcesDetail.js";
import {
  DeleteSourceDialog,
  PaymentDialog,
  SourceFormDialog,
  useSourceFetcher,
} from "./SourcesDialogs.js";

const cell =
  "transition-colors duration-500 hover:bg-[#efe6d4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-gold-deep";

export function SourcesPage({ data }: { data: SourcesData }) {
  const { user, kind, items, others, status, today } = data;
  const copy = sourcesCopy[kind];
  const month = today.slice(0, 7);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dialog, setDialog] = useState<"create" | "edit" | "delete" | "pay" | null>(null);
  const closeDialog = useCallback(() => setDialog(null), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const saved = useCallback(
    (id?: string) => {
      // A new one shows whatever the filter was, and comes selected.
      if (id && dialog === "create")
        navigate(shelfHref(copy.path, { status: "all", selected: id }), {
          preventScrollReset: true,
        });
      setDialog(null);
    },
    [navigate, copy.path, dialog],
  );
  const bulk = useSourceFetcher();

  const visible = items.filter(matchesStatus(status, month));
  const selected = visible.find((item) => item.id === data.selected) ?? null;
  const selectedCard = selected ? sourceCard(selected, month) : null;
  const summary = sourcesSummary(kind, items, others, month);
  const inB = items.filter(matchesStatus("b", month)).length;
  const filters: [ShelfStatus, string, number][] = [
    ["all", copy.all, items.length],
    ["a", copy.filterA, items.length - inB],
    ["b", copy.filterB, inB],
  ];
  const nameOf = (list: readonly { id: string; name: string }[], id: string | null, fallback: string) =>
    list.find((entry) => entry.id === id)?.name ?? fallback;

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
                {summary.eyebrow}
              </p>
              <h1 className="font-serif text-[44px] font-normal leading-none tracking-[-0.015em] sm:text-[52px]">
                Tus <em className="italic">{copy.many}</em>
              </h1>
              <p className="mt-1 text-sm text-ink-muted">{copy.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {summary.todo ? (
                <bulk.fetcher.Form method="post" action={copy.path}>
                  <input type="hidden" name="intent" value="accrue-month" />
                  <button
                    type="submit"
                    disabled={bulk.pending}
                    title={`Registra como ${copy.settled.toLowerCase()} lo de este mes que aún no está apuntado`}
                    className="action-secondary flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-medium"
                  >
                    <CalendarCheckIcon size={16} aria-hidden="true" />
                    {bulk.pending ? "Registrando…" : `Registrar ${monthName(month)}`}
                    <span className="tabular-nums opacity-70">{summary.todo}</span>
                  </button>
                </bulk.fetcher.Form>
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
            aria-labelledby="sources-total-title"
            className="fx-in fx-d1 flex flex-wrap items-end justify-between gap-8 border-b border-border pb-7"
          >
            <div className="flex flex-col gap-2">
              <h2 id="sources-total-title" className="text-[13px] font-medium text-ink-muted">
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

          <section aria-labelledby="sources-shelf-title" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="sources-shelf-title" className="text-[15px] font-semibold">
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
                {visible.map((item) => {
                  const card = sourceCard(item, month);
                  const on = item.id === selected?.id;
                  const badge = planBadge(item);
                  return (
                    <li key={item.id} className="fx-cell flex">
                      <Link
                        to={shelfHref(copy.path, { status, selected: item.id })}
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
                            label={`${item.name}: ${card.status}, ${card.big} ${card.sub}`}
                            size={104}
                            tone={card.tone}
                            dashed={card.dashed}
                          />
                        </span>
                        <span className="flex min-w-0 flex-col gap-[3px]">
                          <span className="text-sm font-semibold [overflow-wrap:anywhere]">{item.name}</span>
                          <strong className="font-serif text-[27px] font-medium leading-[1.1] tabular-nums">
                            {card.big}
                          </strong>
                          <span className="text-xs text-ink-muted [text-wrap:balance]">{card.sub}</span>
                          <span
                            className={`text-xs font-medium [text-wrap:balance] ${card.alert ? "text-terracotta-deep" : "text-petrol"}`}
                          >
                            {card.line}
                          </span>
                        </span>
                        {badge ? (
                          <span className="mt-auto flex flex-col gap-1.5 text-xs text-ink-muted">
                            {badge.segments.length ? <Segments segments={badge.segments} className="h-1.5" /> : null}
                            {badge.text}
                          </span>
                        ) : null}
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
              {selected && selectedCard && data.history ? (
                <SourcesDetail
                  key={selected.id}
                  item={selected}
                  card={selectedCard}
                  history={data.history}
                  movements={data.movements}
                  month={month}
                  income={monthlySum(kind === "income" ? items : others, month)}
                  accounts={data.accounts}
                  budgets={data.budgets}
                  accountName={nameOf(data.accounts, selected.account_id, "Cuenta")}
                  categoryName={nameOf(data.categories, selected.category_id, "Sin categoría")}
                  onPay={() => setDialog("pay")}
                  onEdit={() => setDialog("edit")}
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
      <MobileNavigation user={user} current={copy.section} onOpenProfile={() => setProfileOpen(true)} />
      {dialog === "create" || (dialog === "edit" && selected) ? (
        <SourceFormDialog
          kind={kind}
          item={dialog === "edit" ? (selected ?? undefined) : undefined}
          accounts={data.accounts}
          categories={data.categories}
          month={month}
          onClose={closeDialog}
          onSaved={saved}
        />
      ) : null}
      {dialog === "pay" && selected ? (
        <PaymentDialog item={selected} accounts={data.accounts} month={month} onClose={closeDialog} />
      ) : null}
      {dialog === "delete" && selected && selectedCard ? (
        <DeleteSourceDialog
          item={selected}
          canPause={selected.is_active && !selectedCard.done}
          onClose={closeDialog}
        />
      ) : null}
      {profileOpen ? <ProfileDialog user={user} onClose={closeProfile} /> : null}
    </div>
  );
}
