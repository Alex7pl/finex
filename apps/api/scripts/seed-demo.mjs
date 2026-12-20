import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import postgres from 'postgres';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const email = 'test@gmail.com';
const url = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
  throw new Error('Demo seed only supports the local database.');
}
const sql = postgres(url.toString(), { max: 1, connect_timeout: 5 });
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(new Date());
const [year, month, day] = today.split('-').map(Number);
const money = (cents) => (cents / 100).toFixed(2);
// Stable, namespaced UUIDs make reruns additive without changing existing rows.
const id = (key) => {
  const hex = createHash('sha256').update(`finex-demo-v1:${email}:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
const accountId = (key) => id(`account:${key}`);
const categoryId = (key) => key ? id(`category:${key}`) : null;

try {
  const result = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('finex-demo-v1:test@gmail.com'))`;
    const [user] = await tx`select id from users where email = ${email} for update`;
    if (!user) throw new Error('Register test@gmail.com first; the seed preserves existing credentials.');
    const userId = user.id;
    const seed = async (table, key, values) => {
      const rowId = id(`${table}:${key}`);
      const [existing] = await tx`select user_id from ${tx(table)} where id = ${rowId}`;
      if (existing && existing.user_id !== userId) throw new Error(`Unexpected owner in ${table}`);
      await tx`insert into ${tx(table)} ${tx({ id: rowId, user_id: userId, ...values })} on conflict (id) do nothing`;
      return rowId;
    };
    for (const [key, name, color, rate] of [
      ['daily', 'Mock · Cuenta principal', '#2563eb', null],
      ['savings', 'Mock · Cuenta remunerada', '#16a34a', '2.50'],
      ['cash', 'Mock · Efectivo', '#f59e0b', null],
      ['card', 'Mock · Tarjeta de crédito', '#ef4444', null],
      ['empty', 'Mock · Cuenta sin movimientos', '#8b5cf6', null],
    ]) {
      // Account keys deliberately match accountId().
      const [existing] = await tx`select user_id from accounts where id = ${accountId(key)}`;
      if (existing && existing.user_id !== userId) throw new Error('Unexpected account owner');
      await tx`insert into accounts ${tx({id: accountId(key), user_id: userId, name, color,
        annual_interest_rate: rate, interest_payment_rate: rate})} on conflict (id) do nothing`;
    }
    for (const [key, name, kind, emoji, color] of [
      ['salary', 'Nómina', 'income', '💼', '#16a34a'],
      ['freelance', 'Proyectos freelance', 'income', '💻', '#059669'],
      ['interest', 'Intereses', 'income', '🌱', '#65a30d'],
      ['home', 'Vivienda', 'expense', '🏠', '#6366f1'],
      ['groceries', 'Supermercado', 'expense', '🛒', '#f59e0b'],
      ['dining', 'Restaurantes', 'expense', '🍽️', '#f97316'],
      ['transport', 'Transporte', 'expense', '🚇', '#0ea5e9'],
      ['utilities', 'Suministros', 'expense', '💡', '#eab308'],
      ['leisure', 'Ocio', 'expense', '🎬', '#ec4899'],
      ['health', 'Salud', 'expense', '🩺', '#14b8a6'],
      ['travel', 'Viajes', 'expense', '✈️', '#8b5cf6'],
    ]) {
      const [existing] = await tx`select user_id from categories where id = ${categoryId(key)}`;
      if (existing && existing.user_id !== userId) throw new Error('Unexpected category owner');
      await tx`insert into categories ${tx({id:categoryId(key), user_id:userId,
        name:`Mock · ${name}`, kind, emoji, color})} on conflict (id) do nothing`;
    }
    const sources = new Map();
    for (const [key, name, amount, account, category, active] of [
      ['salary', 'Nómina mensual', 285000, 'daily', 'salary', true],
      ['rent', 'Alquiler', 85000, 'daily', 'home', true],
      ['internet', 'Internet y móvil', 4990, 'daily', 'utilities', true],
      ['transport', 'Abono transporte', 5460, 'daily', 'transport', true],
      ['electricity', 'Electricidad', 7245, 'daily', 'utilities', true],
      ['subscription', 'Suscripción streaming', 1599, 'card', 'leisure', true],
      ['inactive', 'Antiguo gimnasio', 2990, 'daily', 'health', false],
      ['pending-bill', 'Agua', 3850, 'daily', 'utilities', true],
      ['loan-payment', 'Préstamo personal', 14000, 'daily', null, true],
      ['garage', 'Alquiler plaza de garaje', 9000, 'daily', 'freelance', true],
    ]) {
      const kind = key === 'salary' || key === 'garage' ? 'income' : 'debt';
      const sourceId = await seed(kind === 'income' ? 'incomes' : 'debts', key === 'loan-payment' ? 'loan' : key, {
        name:`Mock · ${name}`, account_id:accountId(account), category_id:categoryId(category), is_active:active,
        ...(kind === 'income' ? {amount:money(amount)} : {quota:money(amount), capital:key === 'loan-payment' ? '3200.00' : null,
          interests:key === 'loan-payment' ? '160.00' : null, time_limit:null}),
      });
      sources.set(key, {kind, id:sourceId});
    }
    // A loan with a rate (each payment keeps its interest part) and a debt paid at once when it falls due.
    sources.set('car', {kind:'debt', id:await seed('debts', 'car', {name:'Mock · Préstamo coche', account_id:accountId('daily'),
      category_id:categoryId('transport'), capital:'9000.00', interest_rate:'6.50', quota:'310.00', time_limit:null})});
    await seed('debts', 'family', {name:'Mock · Préstamo familiar', account_id:accountId('daily'), capital:'6000.00',
      interest_rate:'2.00', payment_type:'maturity', quota:null, time_limit:`${year + 2}-07-15T10:00:00.000Z`,
      created_at:`${year - 1}-07-15T10:00:00.000Z`});
    let carOutstanding = 900000;
    const transactionIds = [];
    const movement = async (key, date, type, description, cents, legs, category = null, from = null) => {
      if (legs.reduce((total, leg) => total + leg[1], 0) !== cents) throw new Error(`Unbalanced split: ${key}`);
      const source = sources.get(key.split(':').at(-1));
      const transactionId = await seed('transactions', key, {
        type, description:`Mock · ${description}`, amount:money(cents), category_id:categoryId(category),
        from:from ? accountId(from) : null, debt_id:source?.kind === 'debt' ? source.id : null,
        income_id:source?.kind === 'income' ? source.id : null, created_at:date, updated_at:date,
      });
      // Attach existing demo history as well when upgrading an already seeded dev database.
      if (source) await tx`update transactions set debt_id=${source.kind === 'debt' ? source.id : null},
        income_id=${source.kind === 'income' ? source.id : null} where id=${transactionId} and user_id=${userId}`;
      transactionIds.push(transactionId);
      for (const [index, [account, amount, state = 'Completed']] of legs.entries()) {
        await tx`insert into transactions_splits ${tx({id:id(`split:${key}:${index}`), transaction_id:transactionId,
          account_id:accountId(account), amount:money(amount), state})} on conflict (id) do nothing`;
      }
    };
    for (let offset = -11; offset <= 0; offset++) {
      const period = new Date(Date.UTC(year, month - 1 + offset, 1));
      const prefix = period.toISOString().slice(0, 7);
      const date = (d) => `${prefix}-${String(d).padStart(2, '0')}T08:00:00.000Z`;
      const add = (key, d, type, description, amount, account, category, state = 'Completed') => {
        if (offset === 0 && d > day && state === 'Completed') return;
        return movement(`${prefix}:${key}`, date(d), type, description, amount,
          [[account, amount, state]], category, null);
      };
      if (offset === -11) {
        await add('opening-daily', 1, 'income', 'Saldo inicial principal', 240000, 'daily', null);
        await add('opening-savings', 1, 'income', 'Ahorros iniciales', 750000, 'savings', null);
        await add('opening-cash', 1, 'income', 'Efectivo inicial', 15000, 'cash', null);
      }
      await add('salary', 1, 'income', 'Nómina mensual', 285000, 'daily', 'salary', 'Completed');
      await add('loan-payment', 15, 'expense', 'Cuota préstamo', 14000, 'daily', null);
      // The current month's garage rent is registered but not collected yet.
      await add('garage', 5, 'income', 'Alquiler plaza de garaje', 9000, 'daily', 'freelance', offset === 0 ? 'Pending' : 'Completed');
      if (offset >= -3 && (offset < 0 || day >= 10)) {
        // shortcut: interest restarts from the full capital on each run, so reseeding in a later month skews new payments; reset the demo data then.
        const interest = Math.round(carOutstanding * 6.5 / 1200);
        await add('car', 10, 'expense', 'Cuota préstamo coche', 31000, 'daily', 'transport');
        await tx`update transactions set interest_amount=${money(interest)}
          where id=${id(`transactions:${prefix}:car`)} and user_id=${userId} and interest_amount is null`;
        carOutstanding -= 31000 - interest;
      }
      await add('rent', 2, 'expense', 'Alquiler', 85000, 'daily', 'home', 'Completed');
      await add('internet', 3, 'expense', 'Internet y móvil', 4990, 'daily', 'utilities', 'Completed');
      await add('transport', 4, 'expense', 'Abono transporte', 5460, 'daily', 'transport', 'Completed');
      for (const d of [5, 10, 15, 20, 25]) {
        await add(`groceries-${d}`, d, 'expense', `Compra supermercado ${d}`, 5500 + d * 97 + (offset + 11) * 31, 'daily', 'groceries');
      }
      await add('restaurant', 7, 'expense', 'Cena con amigos', 6850, 'card', 'dining');
      await add('electricity', 8, 'expense', 'Factura de electricidad', 7245 + (offset + 11) * 90, 'daily', 'utilities', 'Completed');
      await add('cinema', 9, 'expense', 'Cine y palomitas', 2400, 'card', 'leisure');
      await add('freelance', 12, 'income', 'Proyecto de diseño', 45000 + (offset + 11) * 2500, 'daily', 'freelance');
      await add('pharmacy', 13, 'expense', 'Farmacia', 1875, 'cash', 'health');
      await add('subscription', 14, 'expense', 'Suscripción streaming', 1599, 'card', 'leisure', 'Completed');
      await add('restaurant-2', 16, 'expense', 'Comida de fin de semana', 9450, 'card', 'dining');
      await add('interest', 18, 'income', 'Intereses cuenta remunerada', 1250 + (offset + 11) * 60, 'savings', 'interest');
      await add('uncategorized', 19, 'expense', 'Compra por categorizar', 3299, 'daily', null);
      await add('inactive', 21, 'expense', 'Antiguo gimnasio (inactivo)', 2990, 'daily', 'health', 'Completed');
      await movement(`${prefix}:transfer-savings`, date(6), 'transfer', 'Aportación mensual a ahorros', 35000,
        [['savings', 35000]], null, 'daily');
      await movement(`${prefix}:cash-withdrawal`, date(11), 'transfer', 'Retirada de efectivo', 10000,
        [['cash', 10000]], null, 'daily');
      if (offset === 0) {
        await movement(`${prefix}:split-expense`, date(Math.min(day, 20)), 'expense', 'Compra compartida entre cuentas', 12000,
          [['daily', 8000], ['cash', 4000]], 'groceries');
        await movement(`${prefix}:mixed`, date(Math.min(day, 21)), 'income', 'Factura freelance cobrada parcialmente', 90000,
          [['daily', 60000], ['daily', 30000, 'Pending']], 'freelance');
        await add('pending-dinner', Math.min(day, 22), 'expense', 'Restaurante pendiente de cargo', 5800, 'card', 'dining', 'Pending');
        await add('pending-bill', 27, 'expense', 'Agua pendiente', 3850, 'daily', 'utilities', 'Pending');
        await add('pending-income', 28, 'income', 'Proyecto pendiente de cobro', 32000, 'daily', 'freelance', 'Pending');
        await movement(`${prefix}:pending-transfer`, date(Math.min(day, 22)), 'transfer', 'Traspaso pendiente', 15000,
          [['savings', 15000, 'Pending']], null, 'daily');
      }
    }
    // Budgets count only the lines linked to them, so the demo expenses are linked by category here.
    for (const [key, name, limit, category] of [
      ['groceries', 'Supermercado', 35000, 'groceries'],
      ['dining', 'Restaurantes (superado)', 12000, 'dining'],
      ['leisure', 'Ocio', 10000, 'leisure'],
      ['home', 'Vivienda', 100000, 'home'],
      ['travel', 'Viajes (sin gasto)', 25000, 'travel'],
    ]) {
      const budgetId = await seed('budgets', key, {name:`Mock · ${name}`, direction:'spending', limit_amount:money(limit), period:'monthly'});
      await tx`update transactions_splits s set budget_id=${budgetId} from transactions t
        where t.id=s.transaction_id and t.id in ${tx(transactionIds)} and t.type='expense'
          and t.category_id=${categoryId(category)} and s.budget_id is null`;
    }
    // Goals keep the ids they had in the old savings table so re-seeding a migrated database adds no duplicates.
    for (const [key, name, target] of [
      ['emergency', 'Fondo de emergencia', 1000000],
      ['holiday', 'Vacaciones', 250000],
      ['laptop', 'Portátil', 150000],
      ['new', 'Nuevo objetivo', 500000],
    ]) await tx`insert into budgets ${tx({id:id(`savings:${key}`), user_id:userId, name:`Mock · ${name}`,
      direction:'saving', limit_amount:money(target), period:null})} on conflict (id) do nothing`;
    // One goal in progress with a long history, one slower, and one already past its target.
    for (const [key, type, description] of [
      ['emergency', 'transfer', 'Aportación mensual a ahorros'],
      ['holiday', 'transfer', 'Retirada de efectivo'],
      ['laptop', 'income', 'Proyecto de diseño'],
    ]) await tx`update transactions_splits s set budget_id=${id(`savings:${key}`)} from transactions t
      where t.id=s.transaction_id and t.id in ${tx(transactionIds)} and t.type=${type}
        and t.description=${`Mock · ${description}`} and s.budget_id is null`;
    for (const [key, name, capital, interests, quota] of [
      ['loan', 'Préstamo personal', '3200.00', '160.00', '140.00'],
      ['installment', 'Compra a plazos', '540.00', null, '45.00'],
    ]) await seed('debts', key, {name:`Mock · ${name}`, account_id:accountId('daily'), capital, interests, quota,
      time_limit:`${year + 2}-06-30T10:00:00.000Z`});
    const invalid = await tx`
      select t.id from transactions t left join transactions_splits s on s.transaction_id=t.id
      left join accounts a on a.id=s.account_id left join categories c on c.id=t.category_id
      where t.id in ${tx(transactionIds)} group by t.id
      having sum(abs(s.amount)) <> abs(t.amount) or count(s.id)=0
        or bool_or(a.user_id <> t.user_id)
        or bool_or(c.user_id <> t.user_id)
        or bool_or((c.kind='income') <> (t.type in ('income')))
    `;
    if (invalid.length) throw new Error('Seed validation failed; rolling back.');
    const counts = {};
    for (const table of ['accounts', 'categories', 'transactions', 'budgets', 'debts', 'incomes']) {
      const [row] = await tx`select count(*)::integer as count from ${tx(table)} where user_id=${userId}`;
      counts[table] = row.count;
    }
    return {email, date:today, counts, validatedMockTransactions:transactionIds.length};
  });
  console.log(JSON.stringify(result, null, 2));
} finally {
  await sql.end();
}
