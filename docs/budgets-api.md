# API de presupuestos y objetivos

Un presupuesto es un tope de gasto (`direction: spending`) o un objetivo de ahorro (`direction: saving`).
Sustituye a la antigua API de `/savings`, que ya no existe.

Todas las rutas requieren sesión. POST, PATCH y DELETE requieren `Origin` o `Referer` del origen web autorizado, igual que el resto de mutaciones. Un ID de presupuesto inexistente o ajeno devuelve `404 BudgetNotFound`.

| Método | Ruta                                                         | Resultado                                  |
| ------ | ------------------------------------------------------------ | ------------------------------------------ |
| GET    | `/budgets?month=2026-10&accountId=<uuid>&direction=spending` | `{ items: BudgetDto[], month: "2026-10" }` |
| GET    | `/budgets/:id?month=2026-10`                                 | `BudgetDto`                                |
| POST   | `/budgets`                                                   | Presupuesto creado con su resumen actual   |
| PATCH  | `/budgets/:id`                                               | Presupuesto actualizado con su resumen     |
| POST   | `/budgets/reset`                                             | `{ reset: 3 }`: empieza hoy un periodo en todos los topes con `period` |
| DELETE | `/budgets/:id`                                               | `{ deleted: true }`                        |

Crear:

```json
{
  "name": "Alimentación",
  "direction": "spending",
  "limit": "350.00",
  "period": "monthly"
}
```

`name`, `direction` y `limit` son obligatorios. Los importes son strings decimales positivos de hasta 10 cifras enteras y 2 decimales (`numeric(12,2)`); números JSON, exponentes, negativos y precisión adicional se rechazan. `period` es `monthly`, `quarterly`, `yearly` o null (sin periodo: acumula desde siempre, lo habitual en un objetivo). `period_anchor` (`YYYY-MM-DD`, desde 1970) es el día desde el que se cuentan los periodos; por defecto, un 1 de enero, que da meses, trimestres y años naturales. Reiniciar un presupuesto es ponerle la fecha de hoy. PATCH admite cualquier subconjunto no vacío de los mismos campos; campos desconocidos se rechazan. Un cambio afecta a la definición para todos los periodos: no hay versiones.

## Qué cuenta

Solo cuentan las líneas (splits) de movimientos vinculadas con `budget_id` al crear o repartir el movimiento (ver [transacciones](transactions-api.md)). Las categorías no influyen. Cada línea suma con signo: gasto negativo, ingreso y destino de transferencia positivos. Un tope informa `current = -neto`; un objetivo, `current = neto`. Solo las líneas `Completed` entran en `current`; las `Pending` se informan aparte en `pending`. Borrar un presupuesto deja sus líneas sin vínculo.

`month` usa `YYYY-MM`, por defecto el mes actual en `Europe/Madrid`. Representa el día de hoy dentro de ese mes (el último si es más corto), y la ventana es el periodo que contiene ese día. Los periodos son meses de calendario enteros contados hacia delante y hacia atrás desde `period_anchor`: con 2026-11-25 y `monthly`, del 25 al 24; si el mes no tiene ese día, empieza el último. Nada se guarda al renovarse, y cambiar la fecha reparte de nuevo también los periodos anteriores. La ventana es inclusiva al inicio y exclusiva al final, respetando el horario de verano; sin `period` no hay ventana. La fecha del movimiento es `transactions.created_at`. `date` (`YYYY-MM-DD`) pide en su lugar el periodo que contiene ese día exacto, y manda sobre `month`. `accountId` limita el cómputo a las líneas de esa cuenta propia sin modificar el límite; una cuenta inexistente o ajena devuelve `400 ValidationError`. `direction` filtra el listado.

DTO:

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "name": "Alimentación",
  "direction": "spending",
  "limit": "350.00",
  "period": "monthly",
  "period_anchor": "2026-01-01",
  "month": "2026-10",
  "current": "125.30",
  "pending": "12.00",
  "remaining": "224.70",
  "exceeded": "0.00",
  "progress_percent": 35.8,
  "created_at": "2026-10-19T12:00:00.000Z",
  "updated_at": "2026-10-19T12:00:00.000Z"
}
```

`remaining = max(limit - current, 0)`, `exceeded = max(current - limit, 0)` y `progress_percent = current / limit * 100`, truncado a dos decimales y sin tope de 100. Los pendientes no reducen `remaining`. No hay conversión de divisa, acorde al modelo actual de cuentas sin divisa.

Validación inválida: `400 ValidationError`. Fallos de BD: `500 DatabaseError` sin detalles internos en HTTP. Las respuestas de éxito usan 200, incluyendo creación y eliminación, según la convención existente.
