import type {
  BudgetDto,
  BudgetHistory,
} from "@finex/shared/budgets/budgets.schema.js";
import { shortDate } from "@finex/shared/dates.js";
import {
  destinations,
  movementTitle,
  transactionAmount,
} from "@finex/shared/movements/movements.format.js";
import { periodLabel, planningCopy } from "@finex/shared/planning/planning.copy.js";
import {
  euros,
  periodProgress,
  planningDetail,
  type PlanningCard,
} from "@finex/shared/planning/planning.metrics.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import { ArrowCounterClockwiseIcon, PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "react-router";
import { LevelOrb } from "@/components/art/Paint.js";
import { kindColor } from "../../movements/components/MovementList.js";
import { PlanningChart } from "./PlanningChart.js";

const polyptych = "polyptych grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))]";

export function PlanningDetail({
  budget,
  card,
  history,
  movements,
  today,
  onAct,
  onEdit,
  onReset,
  onDelete,
}: {
  budget: BudgetDto;
  card: PlanningCard;
  history: BudgetHistory;
  movements: readonly TransactionDto[];
  today: string;
  onAct: () => void;
  onEdit: () => void;
  onReset: () => void;
  onDelete: () => void;
}) {
  const copy = planningCopy[budget.direction];
  const name = budget.name ?? copy.fallbackName;
  const detail = planningDetail(budget, history, today);
  const progress = periodProgress(budget, today);
  const tone = card.alert ? "text-terracotta-deep" : "text-petrol";
  const tallest = Math.max(
    1,
    detail.barsAgainstLimit ? detail.limit : 0,
    ...detail.bars.map((bar) => bar.amount),
  );

  return (
    <section
      id="detalle"
      aria-labelledby="planning-detail-title"
      className="-mt-px flex flex-col gap-7 border border-[#d3c8b3] bg-parchment p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-gold-ink">
            {card.status}
            {progress
              ? ` · ${periodLabel(budget.period)} · día ${progress.day} de ${progress.days}`
              : detail.since
                ? ` · desde ${detail.since}`
                : ""}
          </p>
          <h2
            id="planning-detail-title"
            className="font-serif text-[40px] leading-none [overflow-wrap:anywhere]"
          >
            {name}
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onAct}
            className="action-primary min-h-11 rounded-control px-[18px] text-sm font-semibold"
          >
            {copy.act}
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Editar ${name}`}
            title="Editar"
            className="action-secondary grid size-11 place-items-center rounded-control"
          >
            <PencilSimpleIcon size={16} aria-hidden="true" />
          </button>
          {budget.direction === "spending" && budget.period ? (
            <button
              type="button"
              onClick={onReset}
              aria-label={`Reiniciar ${name}`}
              title="Reiniciar"
              className="action-secondary grid size-11 place-items-center rounded-control"
            >
              <ArrowCounterClockwiseIcon size={16} aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Eliminar ${name}`}
            title="Eliminar"
            className="action-secondary grid size-11 place-items-center rounded-control"
          >
            <TrashIcon size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-10 gap-y-8">
        <div className="flex flex-[1_1_250px] flex-col gap-[22px]">
          <div className="flex flex-wrap items-center gap-5">
            <LevelOrb
              percent={card.fill}
              label={`${name}: ${card.line}`}
              size={168}
              tone={card.alert ? "ember" : "gold"}
              paceLevel={card.paceLevel}
              dashed={card.exceeded}
            />
            <div className="flex min-w-0 flex-col gap-1">
              <strong
                className={`font-serif text-[46px] font-medium leading-none tabular-nums ${card.exceeded ? "text-danger" : ""}`}
              >
                {card.big}
              </strong>
              <span className="text-[13px] text-ink-muted">{card.sub}</span>
              <span className={`text-[13px] font-medium ${tone}`}>
                {card.line}
                {card.pending ? ` · ${card.pending}` : ""}
              </span>
              {card.paceLevel === null ? null : (
                <span className="text-xs text-ink-muted">
                  La línea punteada marca dónde deberías ir hoy.
                </span>
              )}
            </div>
          </div>
          {detail.milestones ? (
            <div className="flex flex-col gap-2.5">
              <h3 className="text-[13px] font-semibold">Hitos</h3>
              <ol className="grid grid-cols-4 gap-2">
                {detail.milestones.map((milestone) => (
                  <li
                    key={milestone.label}
                    className={`flex flex-col gap-1.5 border-t-2 pt-2 ${milestone.when ? "border-gold-deep" : "border-[#d3c8b3]"}`}
                  >
                    <span
                      className={`font-serif text-xl leading-none ${milestone.when ? "" : "text-ink-muted"}`}
                    >
                      {milestone.label}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {milestone.when ?? "pendiente"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-2.5">
          <h3 className="text-[15px] font-semibold">{copy.chart}</h3>
          <PlanningChart
            key={budget.id}
            detail={detail}
            direction={budget.direction}
            seriesLabel={copy.series}
            limitLabel={copy.limit}
          />
        </div>
      </div>

      {detail.stats.length ? (
        <dl className={polyptych}>
          {detail.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1 bg-ivory-soft px-5 py-4">
              <dt className="text-xs text-ink-muted">{stat.label}</dt>
              <dd className="font-serif text-[28px] font-medium leading-tight tabular-nums">
                {stat.value}
              </dd>
              <dd className={`text-xs ${stat.alert ? "text-terracotta-deep" : "text-ink-muted"}`}>
                {stat.note}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="flex flex-wrap gap-x-10 gap-y-7">
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5">
          <h3 className="text-[15px] font-semibold">{copy.bars}</h3>
          <div
            role="img"
            aria-label={detail.bars.map((bar) => `${bar.label} ${euros(bar.amount)}`).join(", ")}
            className="relative flex gap-2"
          >
            {detail.bars.map((bar, index) => (
              <div key={index} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex h-[124px] flex-col justify-end gap-1">
                  <span className="whitespace-nowrap text-center text-[11px] tabular-nums text-ink-muted">
                    {euros(bar.amount)}
                  </span>
                  <div
                    className={
                      detail.barsAgainstLimit && bar.amount > detail.limit
                        ? "bg-terracotta"
                        : bar.current
                          ? "bg-gold-deep"
                          : detail.barsAgainstLimit
                            ? "bg-petrol"
                            : "bg-stone-strong"
                    }
                    style={{ height: `${Math.round((Math.max(0, bar.amount) / tallest) * 100)}px` }}
                  />
                </div>
                <span className="text-center font-mono text-[10px] uppercase leading-4 tracking-[0.06em] text-ink-muted">
                  {bar.label}
                </span>
              </div>
            ))}
            {detail.barsAgainstLimit ? (
              <div
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-dashed border-terracotta"
                style={{ bottom: `${22 + Math.round((detail.limit / tallest) * 100)}px` }}
              />
            ) : null}
          </div>
          {detail.barsNote ? (
            <p className="text-xs text-ink-muted">{detail.barsNote}</p>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-[1.4_1_340px] flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-semibold">{copy.movements}</h3>
            <Link
              to={`/movements?budget=${budget.id}`}
              className="text-[13px] text-petrol underline-offset-4 hover:underline"
            >
              Ver en movimientos
            </Link>
          </div>
          {movements.length === 0 ? (
            <p className="border border-[#d3c8b3] bg-ivory-soft p-5 text-sm text-ink-muted">
              Nada registrado todavía.
            </p>
          ) : (
            <ul className="border border-[#d3c8b3] bg-ivory-soft px-5">
              {movements.map((movement) => (
                <li
                  key={movement.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-stone-line py-3 last:border-0"
                >
                  <span className="w-14 font-mono text-[11px] uppercase tracking-[0.08em] text-gold-ink">
                    {shortDate(movement.created_at)}
                  </span>
                  <span className="flex-[1_1_120px] text-sm">
                    {movementTitle(movement)}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {destinations(movement).map((account) => account.name).join(", ")}
                  </span>
                  <strong
                    className={`text-sm font-semibold tabular-nums ${kindColor(movement.kind)}`}
                  >
                    {transactionAmount(movement)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
