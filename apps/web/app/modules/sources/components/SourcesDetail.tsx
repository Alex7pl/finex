import { PauseIcon, PencilSimpleIcon, PlayIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "react-router";
import type { SourceDto, SourceHistory } from "@finex/shared/ledger/ledger.schema.js";
import type { TransactionDto } from "@finex/shared/transactions/transactions.schema.js";
import { LevelOrb } from "@/components/art/Paint.js";
import { formatMoney } from "../../dashboard/dashboard-money.js";
import { movementTitle, transactionAmount } from "../../movements/movements.format.js";
import { eur, euros } from "../../planning/planning.metrics.js";
import { sourcesCopy } from "../sources.copy.js";
import { rateText, sourceDetail, type SourceCard } from "../sources.metrics.js";
import { SourcesCurve } from "./SourcesCurve.js";
import { useSourceFetcher } from "./SourcesDialogs.js";

const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  timeZone: "Europe/Madrid",
});
const longDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Madrid",
});
const polyptych = "polyptych grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))]";
const barTone = {
  current: "bg-gold-deep",
  above: "bg-petrol",
  below: "bg-terracotta",
  even: "bg-stone-strong",
  pending: "border border-dashed border-terracotta-deep",
  none: "",
} as const;
const iconButton = "action-secondary grid size-11 place-items-center rounded-control";

export function SourcesDetail({
  item,
  card,
  history,
  movements,
  month,
  income,
  accountName,
  categoryName,
  onPay,
  onEdit,
  onDelete,
}: {
  item: SourceDto;
  card: SourceCard;
  history: SourceHistory;
  movements: readonly TransactionDto[];
  month: string;
  /** Lo que entra fijo cada mes, en céntimos. */
  income: number;
  accountName: string;
  categoryName: string;
  onPay: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const copy = sourcesCopy[item.kind];
  const detail = sourceDetail(item, history, month, income);
  const { fetcher, pending } = useSourceFetcher();
  const tone = card.alert ? "text-terracotta-deep" : "text-petrol";
  // The first pending line among the latest movements is what the main action settles.
  const waiting = movements
    .flatMap((movement) =>
      movement.splits
        .filter((line) => line.state === "Pending")
        .map((line) => ({ movement: movement.id, line: line.id })),
    )
    .at(0);
  const canPay = item.is_active && !card.done;
  const settle = (ids: { movement: string; line: string }, text: string, className: string) => (
    <fetcher.Form method="post" action="/movements">
      <input type="hidden" name="intent" value="settle" />
      <input type="hidden" name="movement_id" value={ids.movement} />
      <input type="hidden" name="line_id" value={ids.line} />
      <button type="submit" disabled={pending} className={className}>
        {text}
      </button>
    </fetcher.Form>
  );
  const tallest = Math.max(1, detail.expected, ...(detail.bars ?? []).map((bar) => bar.amount));
  const facts = [
    ["Cuenta", accountName],
    ["Categoría", categoryName],
    ...(item.kind === "income"
      ? [["Importe", `${formatMoney(item.amount ?? "0")} al mes`]]
      : !card.fixed
        ? [["Cuota", `${formatMoney(item.amount ?? "0")} al mes`], ["Tipo", "Sin fin: se paga cada mes"]]
        : [
            ["Forma de pago", card.atMaturity ? "De una vez, al vencimiento" : "En cuotas mensuales"],
            ["Capital", formatMoney(item.capital ?? "0")],
            [
              "Intereses",
              item.interest_rate
                ? `${rateText(item.interest_rate)} anual${card.atMaturity ? " compuesto" : ""}`
                : item.interests
                  ? `${formatMoney(item.interests)} en total`
                  : "Sin intereses",
            ],
            [
              card.atMaturity ? "Vencimiento" : "Fecha límite",
              item.time_limit ? longDate.format(new Date(item.time_limit)) : "Sin fecha",
            ],
          ]),
    ["Estado", card.done ? "Saldada" : item.is_active ? "Activo" : "En pausa"],
    ["Movimientos", String(item.transaction_count)],
  ];

  return (
    <section
      id="detalle"
      aria-labelledby="sources-detail-title"
      className="-mt-px flex flex-col gap-7 border border-[#d3c8b3] bg-parchment p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-gold-ink">
            {card.status} · {accountName} · {categoryName}
          </p>
          <h2
            id="sources-detail-title"
            className="font-serif text-[40px] leading-none [overflow-wrap:anywhere]"
          >
            {item.name}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {!canPay ? null : waiting ? (
            settle(waiting, copy.settle, "action-primary min-h-11 rounded-control px-[18px] text-sm font-semibold")
          ) : (
            <button
              type="button"
              onClick={onPay}
              className="action-primary min-h-11 rounded-control px-[18px] text-sm font-semibold"
            >
              {card.atMaturity ? "Pagar" : copy.accrue}
            </button>
          )}
          {card.done ? null : (
            <fetcher.Form method="post" action={copy.path}>
              <input type="hidden" name="intent" value="toggle-source" />
              <input type="hidden" name="source_id" value={item.id} />
              <input type="hidden" name="source_name" value={item.name} />
              <input type="hidden" name="active" value={String(!item.is_active)} />
              <button
                type="submit"
                disabled={pending}
                className="action-secondary flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-medium"
              >
                {item.is_active ? (
                  <PauseIcon size={16} aria-hidden="true" />
                ) : (
                  <PlayIcon size={16} aria-hidden="true" />
                )}
                {item.is_active ? "Pausar" : "Reanudar"}
              </button>
            </fetcher.Form>
          )}
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Editar ${item.name}`}
            title="Editar"
            className={iconButton}
          >
            <PencilSimpleIcon size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Eliminar ${item.name}`}
            title="Eliminar"
            className={iconButton}
          >
            <TrashIcon size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-10 gap-y-8">
        <div className="flex flex-[1.4_1_320px] flex-wrap items-center gap-5">
          <LevelOrb
            percent={card.fill}
            label={`${item.name}: ${card.status}, ${card.big} ${card.sub}`}
            size={168}
            tone={card.tone}
            dashed={card.dashed}
          />
          <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1">
            <strong className="font-serif text-[40px] font-medium leading-none tabular-nums">
              {card.big}
            </strong>
            <span className="text-[13px] text-ink-muted">{card.sub}</span>
            <span className={`text-[13px] font-medium ${tone}`}>{card.line}</span>
            <span className="text-xs text-ink-muted">{card.orbNote}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-2.5">
          {detail.curve ? (
            <>
              <h3 className="text-[15px] font-semibold">Lo que queda por pagar</h3>
              <SourcesCurve curve={detail.curve} />
            </>
          ) : (
            <>
              <h3 className="text-[15px] font-semibold">{copy.bars}</h3>
              {detail.bars?.some((bar) => bar.amount > 0) ? (
                <>
                  <div
                    role="img"
                    aria-label={detail.bars.map((bar) => bar.text).join(", ")}
                    className="relative flex gap-1.5"
                  >
                    {detail.bars.map((bar, index) => (
                      <div key={index} className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex h-[214px] flex-col justify-end gap-1">
                          <span className="whitespace-nowrap text-center text-[10px] tabular-nums text-ink-muted">
                            {bar.amount ? euros(bar.amount).replace(" €", "") : "—"}
                          </span>
                          <div
                            className={barTone[bar.tone]}
                            style={{ height: `${Math.round((bar.amount / tallest) * 190)}px` }}
                          />
                        </div>
                        <span className="text-center font-mono text-[10px] uppercase leading-4 tracking-[0.06em] text-ink-muted">
                          {bar.label}
                        </span>
                      </div>
                    ))}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 border-t border-dashed border-ink/40"
                      style={{ bottom: `${22 + Math.round((detail.expected / tallest) * 190)}px` }}
                    />
                  </div>
                  <p className="text-xs text-ink-muted">
                    La línea marca los {eur(detail.expected)} previstos; cada barra es lo que de
                    verdad se movió ese mes.
                  </p>
                </>
              ) : (
                <p className="border border-[#d3c8b3] bg-ivory-soft p-5 text-sm text-ink-muted">
                  Nada registrado todavía. Las barras empezarán con el primer movimiento.
                </p>
              )}
            </>
          )}
        </div>
      </div>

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

      {detail.mix ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-[15px] font-semibold">De qué se compone</h3>
          <div
            role="img"
            aria-label={`Capital ${detail.mix.capitalText}, intereses ${detail.mix.interestText}`}
            className="flex h-2 gap-0.5"
          >
            <span className="bg-petrol" style={{ flex: `${detail.mix.capital} 1 0` }} />
            {detail.mix.interest ? (
              <span className="bg-gold-deep" style={{ flex: `${detail.mix.interest} 1 0` }} />
            ) : null}
          </div>
          <ul className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-ink-muted">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 bg-petrol" />
              Capital · {detail.mix.capitalText}
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 bg-gold-deep" />
              Intereses · {detail.mix.interestText}
            </li>
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-x-10 gap-y-7">
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5">
          <h3 className="text-[15px] font-semibold">Datos</h3>
          <dl className="border border-[#d3c8b3] bg-ivory-soft px-5">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="flex items-baseline justify-between gap-4 border-b border-stone-line py-2.5 text-sm last:border-0"
              >
                <dt className="text-ink-muted">{label}</dt>
                <dd className="text-right [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex min-w-0 flex-[1.4_1_340px] flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-semibold">{copy.movements}</h3>
            <Link
              to={`/movements?q=${encodeURIComponent(item.name)}&period=all`}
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
              {movements.map((movement) => {
                const line = movement.splits.find((split) => split.state === "Pending");
                return (
                  <li
                    key={movement.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-stone-line py-3 last:border-0"
                  >
                    <span className="w-14 font-mono text-[11px] uppercase tracking-[0.08em] text-gold-ink">
                      {shortDate.format(new Date(movement.created_at))}
                    </span>
                    <span className="flex-[1_1_120px] text-sm">{movementTitle(movement)}</span>
                    <span className={`text-xs ${line ? "text-terracotta-deep" : "text-ink-muted"}`}>
                      {line ? "Pendiente" : copy.settled}
                    </span>
                    <strong className="text-sm font-semibold tabular-nums">
                      {transactionAmount(movement)}
                    </strong>
                    {line && item.is_active
                      ? settle(
                          { movement: movement.id, line: line.id },
                          copy.settle,
                          "action-secondary min-h-11 rounded-control px-3 text-[13px] font-medium",
                        )
                      : null}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-ink-muted">
            {item.transaction_count > movements.length
              ? `Se muestran los ${movements.length} últimos de ${item.transaction_count}.`
              : "Cada registro es un movimiento más de tu cuenta."}
          </p>
        </div>
      </div>
    </section>
  );
}
