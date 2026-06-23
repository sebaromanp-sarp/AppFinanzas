import { sql } from "@vercel/postgres";

let initialized = false;

/**
 * Crea las tablas si no existen y siembra categorías por defecto.
 * Se ejecuta una sola vez por instancia de servidor (idempotente).
 */
export async function ensureSchema() {
  if (initialized) return;

  await sql`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('ingreso','gasto')),
      color TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'circle',
      is_bill BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order INT NOT NULL DEFAULT 0
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      category_id INT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'pagado' CHECK (status IN ('pagado','pendiente')),
      is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `;

  const { rows } = await sql`SELECT COUNT(*)::int AS count FROM categories;`;
  if (rows[0].count === 0) {
    await seedCategories();
  }

  initialized = true;
}

async function seedCategories() {
  const defaults: Array<{
    name: string;
    type: "ingreso" | "gasto";
    color: string;
    icon: string;
    is_bill: boolean;
    sort_order: number;
  }> = [
    { name: "Sueldo", type: "ingreso", color: "#1F5C52", icon: "wallet", is_bill: false, sort_order: 1 },
    { name: "Otros ingresos", type: "ingreso", color: "#3D8C6F", icon: "trending-up", is_bill: false, sort_order: 2 },
    { name: "Agua", type: "gasto", color: "#3B7DA8", icon: "droplet", is_bill: true, sort_order: 10 },
    { name: "Luz", type: "gasto", color: "#C9772F", icon: "zap", is_bill: true, sort_order: 11 },
    { name: "Gas", type: "gasto", color: "#B14A2E", icon: "flame", is_bill: true, sort_order: 12 },
    { name: "Internet", type: "gasto", color: "#3B6FA8", icon: "wifi", is_bill: true, sort_order: 13 },
    { name: "Arriendo", type: "gasto", color: "#7A5C3B", icon: "home", is_bill: true, sort_order: 14 },
    { name: "Alimentación", type: "gasto", color: "#6B8E4E", icon: "shopping-cart", is_bill: false, sort_order: 20 },
    { name: "Transporte", type: "gasto", color: "#4E7A8E", icon: "car", is_bill: false, sort_order: 21 },
    { name: "Salud", type: "gasto", color: "#A8475E", icon: "heart-pulse", is_bill: false, sort_order: 22 },
    { name: "Entretenimiento", type: "gasto", color: "#6B5680", icon: "popcorn", is_bill: false, sort_order: 23 },
    { name: "Gastos extras", type: "gasto", color: "#8A6B4E", icon: "more-horizontal", is_bill: false, sort_order: 24 },
  ];

  for (const c of defaults) {
    await sql`
      INSERT INTO categories (name, type, color, icon, is_bill, sort_order)
      VALUES (${c.name}, ${c.type}, ${c.color}, ${c.icon}, ${c.is_bill}, ${c.sort_order});
    `;
  }
}

export type Category = {
  id: number;
  name: string;
  type: "ingreso" | "gasto";
  color: string;
  icon: string;
  is_bill: boolean;
  sort_order: number;
};

export type Transaction = {
  id: number;
  category_id: number;
  amount: string;
  description: string;
  date: string;
  status: "pagado" | "pendiente";
  is_recurring: boolean;
  created_at: string;
  category_name?: string;
  category_color?: string;
  category_type?: "ingreso" | "gasto";
  category_icon?: string;
  is_bill?: boolean;
};

export async function getCategories(): Promise<Category[]> {
  await ensureSchema();
  const { rows } = await sql<Category>`
    SELECT * FROM categories ORDER BY sort_order ASC, name ASC;
  `;
  return rows;
}

export async function createCategory(data: {
  name: string;
  type: "ingreso" | "gasto";
  color: string;
  icon: string;
  is_bill: boolean;
}) {
  await ensureSchema();
  const { rows } = await sql<Category>`
    INSERT INTO categories (name, type, color, icon, is_bill, sort_order)
    VALUES (${data.name}, ${data.type}, ${data.color}, ${data.icon}, ${data.is_bill}, 100)
    RETURNING *;
  `;
  return rows[0];
}

export async function deleteCategory(id: number) {
  await ensureSchema();
  await sql`DELETE FROM categories WHERE id = ${id};`;
}

export async function getTransactions(filters?: {
  month?: string; // 'YYYY-MM'
  type?: "ingreso" | "gasto";
  categoryId?: number;
  isBill?: boolean;
  status?: "pagado" | "pendiente";
}): Promise<Transaction[]> {
  await ensureSchema();

  const conditions: string[] = [];
  const params: (string | number | boolean)[] = [];

  let query = `
    SELECT t.*, c.name AS category_name, c.color AS category_color,
           c.type AS category_type, c.icon AS category_icon, c.is_bill
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
  `;

  if (filters?.month) {
    params.push(`${filters.month}-01`);
    conditions.push(`date_trunc('month', t.date) = date_trunc('month', $${params.length}::date)`);
  }
  if (filters?.type) {
    params.push(filters.type);
    conditions.push(`c.type = $${params.length}`);
  }
  if (filters?.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`t.category_id = $${params.length}`);
  }
  if (filters?.isBill !== undefined) {
    params.push(filters.isBill);
    conditions.push(`c.is_bill = $${params.length}`);
  }
  if (filters?.status) {
    params.push(filters.status);
    conditions.push(`t.status = $${params.length}`);
  }

  if (conditions.length) {
    query += ` WHERE ${conditions.join(" AND ")}`;
  }
  query += ` ORDER BY t.date DESC, t.id DESC;`;

  const { rows } = await sql.query(query, params);
  return rows as Transaction[];
}

export async function createTransaction(data: {
  category_id: number;
  amount: number;
  description: string;
  date: string;
  status: "pagado" | "pendiente";
  is_recurring: boolean;
}) {
  await ensureSchema();
  const { rows } = await sql<Transaction>`
    INSERT INTO transactions (category_id, amount, description, date, status, is_recurring)
    VALUES (${data.category_id}, ${data.amount}, ${data.description}, ${data.date}, ${data.status}, ${data.is_recurring})
    RETURNING *;
  `;
  return rows[0];
}

export async function updateTransaction(
  id: number,
  data: Partial<{
    category_id: number;
    amount: number;
    description: string;
    date: string;
    status: "pagado" | "pendiente";
    is_recurring: boolean;
  }>
) {
  await ensureSchema();
  const current = await sql<Transaction>`SELECT * FROM transactions WHERE id = ${id};`;
  if (!current.rows[0]) return null;
  const merged = { ...current.rows[0], ...data };

  const { rows } = await sql<Transaction>`
    UPDATE transactions SET
      category_id = ${merged.category_id},
      amount = ${merged.amount},
      description = ${merged.description},
      date = ${merged.date},
      status = ${merged.status},
      is_recurring = ${merged.is_recurring}
    WHERE id = ${id}
    RETURNING *;
  `;
  return rows[0];
}

export async function deleteTransaction(id: number) {
  await ensureSchema();
  await sql`DELETE FROM transactions WHERE id = ${id};`;
}

export async function getMonthSummary(month: string) {
  await ensureSchema();
  const { rows } = await sql`
    SELECT c.type, COALESCE(SUM(t.amount), 0)::float AS total
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE date_trunc('month', t.date) = date_trunc('month', ${`${month}-01`}::date)
    GROUP BY c.type;
  `;
  const ingresos = Number(rows.find((r) => r.type === "ingreso")?.total ?? 0);
  const gastos = Number(rows.find((r) => r.type === "gasto")?.total ?? 0);

  const { rows: pendRows } = await sql`
    SELECT COALESCE(SUM(t.amount), 0)::float AS total, COUNT(*)::int AS count
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE t.status = 'pendiente'
      AND date_trunc('month', t.date) = date_trunc('month', ${`${month}-01`}::date)
      AND c.type = 'gasto';
  `;

  const { rows: byCategory } = await sql`
    SELECT c.id, c.name, c.color, c.icon, COALESCE(SUM(t.amount),0)::float AS total
    FROM categories c
    LEFT JOIN transactions t ON t.category_id = c.id
      AND date_trunc('month', t.date) = date_trunc('month', ${`${month}-01`}::date)
    WHERE c.type = 'gasto'
    GROUP BY c.id, c.name, c.color, c.icon
    HAVING COALESCE(SUM(t.amount),0) > 0
    ORDER BY total DESC;
  `;

  return {
    ingresos,
    gastos,
    balance: ingresos - gastos,
    pendiente: { total: Number(pendRows[0]?.total ?? 0), count: pendRows[0]?.count ?? 0 },
    byCategory,
  };
}

export async function getMonthlyTrend(months: number = 6) {
  await ensureSchema();
  const { rows } = await sql`
    SELECT
      to_char(date_trunc('month', t.date), 'YYYY-MM') AS month,
      c.type,
      COALESCE(SUM(t.amount), 0)::float AS total
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE t.date >= (date_trunc('month', now()) - (${months}::int || ' months')::interval)
    GROUP BY 1, 2
    ORDER BY 1 ASC;
  `;
  return rows;
}
