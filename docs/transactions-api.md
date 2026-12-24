# API de transacciones

Todos los endpoints requieren la sesión existente (cookie de acceso). Cada consulta
queda limitada al usuario autenticado. Una transacción ajena o inexistente devuelve
el mismo `404 TransactionNotFound`. Una asociación incoherente con cuentas de otro
usuario se oculta por completo.

## Listado

`GET /transactions`

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "limit": 25,
  "has_more": false,
  "summary": {
    "income": "0.00",
    "expense": "0.00",
    "net": "0.00",
    "moved": "0.00",
    "counts": { "income": 0, "expense": 0, "transfer": 0 }
  }
}
```

`summary` se calcula sobre todos los movimientos que cumplen los filtros, no solo
sobre la página: ingresos, gastos, neto e importe movido en transferencias.

Cada elemento añade `balance_after`: el saldo completado tras ese movimiento,
sumando en orden cronológico (`created_at`, `id`) todos los movimientos visibles.
Si hay filtro `accountId` es el saldo de esas cuentas; si no, el de todas. No
depende del resto de filtros ni de la ordenación.

`total` cuenta movimientos completos después de aplicar los filtros y antes de
paginar. Una página sin resultados mantiene ese total. Todos los filtros se
combinan con AND; dentro de `accountId`, `categoryId`, `type` o `state` se usa OR.

| Parámetro | Valores / significado |
| --- | --- |
| `accountId` | UUID; admite varios separados por comas o parámetros repetidos. Busca tanto en origen como en destinos. |
| `categoryId` | UUID de categoría; admite varios separados por comas o parámetros repetidos. |
| `uncategorized` | `true` para movimientos sin categoría; `false` para movimientos con categoría. No admite `true` junto con `categoryId`. |
| `dateFrom` | Fecha `YYYY-MM-DD` o instante ISO con zona horaria, límite inclusivo. |
| `dateTo` | Fecha completa inclusiva (hasta el comienzo del día siguiente) o instante ISO inclusivo. |
| `search` | Texto contenido en la descripción o en el nombre de sus cuentas, categoría, presupuestos u origen (deuda/ingreso), sin distinguir mayúsculas ni acentos; `%`, `_` y `\` se buscan literalmente. Máximo 200 caracteres. |
| `type` | `income`, `expense`, `transfer`; admite varios. |
| `kind` | `income`, `expense`, `transfer`. |
| `state` | `Completed`, `Pending`, `Mixed`; admite varios. Estado global de todas las partes. |
| `budgetId` | UUID de presupuesto u objetivo; movimientos con alguna línea vinculada. |
| `minAmount`, `maxAmount` | Límites inclusivos sobre el valor absoluto del importe total; decimal sin signo, hasta 2 decimales. |
| `debtId` / `incomeId` | UUID del origen para consultar sus movimientos e historial. |
| `internalTransfer` | `true` o `false`; filtra transferencias internas identificadas. |
| `page` | Entero entre 1 y 1.000.000, por defecto 1. |
| `limit` | Entero entre 1 y 100, por defecto 25. |
| `sortBy` | `date`, `amount` (valor absoluto), `description`; por defecto `date`. |
| `sortOrder` | `asc`, `desc`; por defecto `desc`. |

Las fechas se aplican a `created_at`, la fecha disponible en el modelo actual.
Las fechas sin hora se interpretan en UTC. Los instantes admiten `Z` o un desfase
como `+02:00` (codificar el `+` como `%2B` en la URL). Los resultados usan UTC.
La ordenación desempata por UUID en la misma dirección y sitúa descripciones
nulas al final. Las inserciones concurrentes pueden desplazar páginas al usar
paginación por número.

Ejemplo:

```text
GET /transactions?accountId=<uuid>&dateFrom=2026-10-01&dateTo=2026-10-31&type=transfer&state=Completed&sortBy=amount&sortOrder=desc&limit=20
```

Los parámetros desconocidos, UUID inválidos, rangos invertidos y valores fuera
de límites devuelven `400 ValidationError`.

## Detalle y transferencias

`GET /transactions/:transactionId`

El detalle devuelve el DTO del listado sin `balance_after` y con `effects`:

```json
{
  "id": "00000000-0000-4000-8000-000000000020",
  "type": "transfer",
  "kind": "transfer",
  "description": "Ahorro mensual",
  "category_id": null,
  "category": null,
  "amount": "100.10",
  "created_at": "2026-10-19T12:00:00.000000Z",
  "updated_at": "2026-10-19T12:00:00.000000Z",
  "debt_id": null,
  "income_id": null,
  "state": "Completed",
  "is_internal_transfer": true,
  "from_account": {
    "id": "00000000-0000-4000-8000-000000000010",
    "name": "Principal",
    "color": null
  },
  "splits": [{
    "id": "00000000-0000-4000-8000-000000000030",
    "account": {
      "id": "00000000-0000-4000-8000-000000000011",
      "name": "Ahorro",
      "color": "#ffffff"
    },
    "amount": "100.10",
    "state": "Completed",
    "budget": { "id": "00000000-0000-4000-8000-000000000040", "name": "Colchón", "direction": "saving" }
  }],
  "source": null,
  "effects": [{
    "account": { "id": "00000000-0000-4000-8000-000000000010", "name": "Principal", "color": null },
    "before": "500.00",
    "after": "399.90",
    "pending": "0.00"
  }]
}
```

`effects` da, por cada cuenta afectada, el saldo completado antes y después del
movimiento y lo que queda pendiente de aplicar. `source` es `{ kind, id, name }`
cuando el movimiento procede de una deuda o ingreso, o null. Cada split lleva
`budget` (`{ id, name, direction }`) o null.

Una transacción representa un movimiento, aunque tenga varias partes. Una
transferencia interna se identifica por `type=transfer`, un origen propio y uno
o más destinos propios distintos del origen. El modelo ya enlaza estos datos
mediante `transaction_id`; no se emparejan movimientos por coincidencia de fecha
o importe. Filtrar por una cuenta siempre devuelve todas las partes del movimiento.

Para una UI de transferencia, usar `is_internal_transfer`, `from_account` y
`splits[].account`. Cada cuenta incluye nombre y color. `from_account`
puede ser nulo en otros movimientos. Los importes conservan la precisión del
modelo como texto decimal; `amount` mantiene el signo almacenado y `kind` permite
distinguir ingresos, gastos y transferencias sin inferirlo del signo.

`state` es `Completed` si todas las partes están completadas, `Mixed` si hay partes
completadas y pendientes, y `Pending` si todas están pendientes o no hay partes.
No existe un estado independiente para el débito de origen en el modelo actual.

Los errores usan el contrato común `{ "error": { "code": "…", "requestId": "…" } }`:
`401 UnauthorizedError`, `400 ValidationError`, `404 TransactionNotFound` y
`500 DatabaseError`.

## Categorizar movimientos

`PATCH /transactions/:transactionId/category`

Requiere sesión y `Origin` o `Referer` del `WEB_ORIGIN` configurado. El cuerpo
es `{ "category_id": "<uuid>" }` para asignar o `{ "category_id": null }` para
quitar la categoría. Devuelve el DTO completo actualizado. Se rechazan campos
extra, UUID inválidos y cuerpos sin `category_id`.

La categoría debe pertenecer al usuario y coincidir con el tipo de movimiento:
`income` para ingresos y `expense` para gastos. Las transferencias no admiten categorías. Un tipo
incompatible devuelve `400 ValidationError`; una categoría inexistente o ajena
produce `404 CategoryNotFound`. Los movimientos propios existentes siguen
limitados a sus cuentas propias.

Tanto listado como detalle incluyen `category_id` y `category`, el DTO de
[categorías](categories-api.md), o null cuando no hay categoría. La agrupación
de transferencias conserva el mismo comportamiento. El borrado de una categoría
deja sus movimientos sin categoría; los filtros `uncategorized` incluyen también
las transferencias, que por definición no tienen categoría.

## Verificación

```bash
pnpm --filter @finex/api typecheck
pnpm --filter @finex/api test
# Incluye pruebas reales de SQL con tablas TEMP en una conexión aislada:
TRANSACTIONS_TEST_DATABASE_URL=postgres://usuario:clave@localhost/base_de_pruebas pnpm --filter @finex/api test
```

La prueba PostgreSQL requiere permiso para crear tablas temporales. Sin esa
variable se omite únicamente la integración SQL; las pruebas de validación,
servicio y HTTP siguen ejecutándose.


## Crear un movimiento puntual

`POST /transactions` requiere sesión y origen web permitido. Permite `income`, `expense` y `transfer`.
Los importes son positivos y se expresan como texto decimal. El tipo determina su efecto sobre el saldo.

```json
{
  "type": "income",
  "description": "Venta puntual",
  "amount": "120.00",
  "category_id": null,
  "splits": [
    { "account_id": "<uuid-cuenta-principal>", "amount": "100.00", "state": "Completed" },
    { "account_id": "<uuid-ahorro>", "amount": "20.00", "state": "Completed" }
  ]
}
```

La suma de los splits debe coincidir exactamente con el importe. Se permiten splits pendientes y completados;
el estado por defecto de un split explícito es `Completed`. Todas las cuentas y la categoría deben ser propias,
y la categoría debe coincidir con el tipo. El movimiento puntual no admite `debt_id` ni `income_id` en la petición;
los vínculos se crean exclusivamente mediante el devengo del origen.

`date` es opcional: el día en Madrid (`YYYY-MM-DD`), entre 1970 y hoy. Sin él, el movimiento es de ahora mismo;
con él, conserva la hora actual en ese día. Una fecha futura devuelve `400 ValidationError`: lo que aún no ha
ocurrido se registra como línea `Pending`.

### Transferencias

Una transferencia entre cuentas propias usa el mismo endpoint con otro cuerpo:

```json
{
  "type": "transfer",
  "description": "Aportación a ahorros",
  "amount": "350.00",
  "from_account_id": "<uuid-cuenta-principal>",
  "splits": [
    { "account_id": "<uuid-ahorro>", "amount": "300.00", "budget_id": "<uuid-objetivo>" },
    { "account_id": "<uuid-inversion>", "amount": "50.00" }
  ]
}
```

Hay un origen y uno o más destinos: cuentas propias, distintas del origen, con importes positivos que suman
exactamente `amount`. Un destino se puede repetir si cada línea cuenta para un objetivo distinto. No admite
`category_id`. Cada línea admite `state`: `Completed` por defecto, o `Pending` si el dinero aún no se ha movido. Cualquier cuenta ajena o inexistente devuelve
`400 ValidationError` sin escribir nada.

### Presupuestos y objetivos por línea

Cada split admite `budget_id` opcional (null por defecto) de un presupuesto propio. Las líneas de gasto
aceptan cualquiera; las de ingreso y los destinos de una transferencia solo objetivos (`direction: saving`).
Otro caso devuelve `400 ValidationError`. Borrar el presupuesto deja la línea sin vínculo. Las categorías
ya no influyen en los presupuestos. Ver [presupuestos](budgets-api.md).

## Editar y eliminar un movimiento

`PUT /transactions/:transactionId` sustituye un movimiento con el mismo cuerpo y las mismas reglas que al crearlo.
Devuelve el detalle actualizado.

- `type` tiene que coincidir con el guardado.
- Sin `date` conserva su fecha; con ella cambia el día y mantiene la hora.
- Conserva su vínculo con la deuda o el ingreso del que procede.
- En el pago de una deuda, `interest_amount` no cambia: el importe no puede ser menor que esos intereses, y si sube
  no puede superar lo que queda de la deuda. La diferencia va al capital.

`DELETE /transactions/:transactionId` lo elimina con sus líneas y devuelve `{ "deleted": true }`. Saldos,
presupuestos y deudas se recalculan sin él.

Ambos exigen sesión y origen web permitido, y devuelven `404 TransactionNotFound` si es ajeno o no existe.

## Pagar, cobrar o repartir un movimiento

`PUT /transactions/:transactionId/splits` sustituye atómicamente el reparto completo de un movimiento,
conservando el importe total, tipo, origen, descripción, categoría y fecha del movimiento.
El cuerpo es `{ "splits": [...] }`, con el mismo formato de creación y suma exacta.
Esto permite liquidar un devengo pendiente, repartir un cobro entre varias cuentas o dejar una parte pendiente.
Repetir el mismo reparto no duplica el dinero; los identificadores de los splits se regeneran.
En una transferencia, el origen no puede ser también destino. Los splits `Completed` afectan a los saldos y al progreso del origen;
los `Pending` se muestran como pendientes. La fecha de los cálculos existentes sigue siendo `created_at`
del movimiento, no la fecha de liquidación.

Los movimientos devengados se consultan también con `GET /transactions?debtId=<uuid>` o
`GET /transactions?incomeId=<uuid>`. Véase [deudas e ingresos](ledger-api.md).
