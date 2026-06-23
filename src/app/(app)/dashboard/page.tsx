"use client";

import { useEffect, useState, useCallback } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Wallet, Clock, Plus } from "lucide-react";
import StatCard from "@/components/StatCard";
import MeterGauge from "@/components/MeterGauge";
import MonthSwitcher from "@/components/MonthSwitcher";
import { StatusBadge, CategoryBadge } from "@/components/Badges";
import { EmptyState, ErrorBanner } from "@/components/States";
import TransactionModal from "@/components/TransactionModal";
import type { Category, Transaction } from "@/lib/db";
import { formatCLP, formatDate, currentMonth, monthLabel } from "@/lib/format";

type Summary = {
  ingresos: number;
  gastos: number;
  balance: number;
  pendiente: { total: number; count: number };
  byCategory: { id: number; name: string; color: string; icon: string; total: number }[];
  trend: { month: string; type: "ingreso" | "gasto"; total: number }[];
};

export default function DashboardPage() {
  const [month, setMonth] = useState(currentMonth());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pending, setPending] = useState<Transaction[]>([]);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryRes, catRes, pendingRes, recentRes] = await Promise.all([
        fetch(`/api/summary?month=${month}`),
        fetch(`/api/categories`),
        fetch(`/api/transactions?month=${month}&status=pendiente`),
        fetch(`/api/transactions?month=${month}`),
      ]);
      if (!summaryRes.ok || !catRes.ok) {
        const data = await summaryRes.json().catch(() => ({}));
        throw new Error(data.error || "Error al cargar los datos.");
      }
      setSummary(await summaryRes.json());
      setCategories(await catRes.json());
      setPending(await pendingRes.json());
      setRecent((await recentRes.json()).slice(0, 6));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error desconocido.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const percentUsed = summary && summary.ingresos > 0 ? (summary.gastos / summary.ingresos) * 100 : 0;

  const trendByMonth: Record<string, { month: string; Ingresos: number; Gastos: number }> = {};
  summary?.trend.forEach((t) => {
    if (!trendByMonth[t.month]) trendByMonth[t.month] = { month: t.month, Ingresos: 0, Gastos: 0 };
    if (t.type === "ingreso") trendByMonth[t.month].Ingresos = t.total;
    else trendByMonth[t.month].Gastos = t.total;
  });
  const trendData = Object.values(trendByMonth).map((d) => ({
    ...d,
    label: monthLabel(d.month).split(" ")[0].slice(0, 3),
  }));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl">Resumen</h1>
          <p className="text-sm text-ink-soft">Tu balance del mes, de un vistazo.</p>
        </div>
        <div className="flex items-center gap-2">
          <MonthSwitcher month={month} onChange={setMonth} />
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-white transition-base hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Nuevo
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}

      {!error && loading && <p className="text-sm text-ink-soft">Cargando...</p>}

      {!error && !loading && summary && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Ingresos" value={summary.ingresos} icon={TrendingUp} tone="income" />
            <StatCard label="Gastos" value={summary.gastos} icon={TrendingDown} tone="expense" />
            <StatCard
              label="Balance"
              value={summary.balance}
              icon={Wallet}
              tone={summary.balance >= 0 ? "income" : "expense"}
            />
            <StatCard
              label="Por pagar"
              value={summary.pendiente.total}
              icon={Clock}
              tone="warn"
              sublabel={`${summary.pendiente.count} cuenta${summary.pendiente.count === 1 ? "" : "s"} pendiente${summary.pendiente.count === 1 ? "" : "s"}`}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-1">
              <p className="mb-2 text-sm font-medium">Uso del ingreso</p>
              <div className="flex items-center justify-center py-2">
                <MeterGauge percent={percentUsed} label={monthLabel(month)} />
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-2">
              <p className="mb-4 text-sm font-medium">Tendencia — últimos 6 meses</p>
              {trendData.length === 0 ? (
                <p className="py-10 text-center text-sm text-ink-soft">
                  Aún no hay suficientes datos para mostrar una tendencia.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={trendData}>
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fill: "var(--color-ink-soft)" }}
                    />
                    <YAxis hide />
                    <Tooltip
                      formatter={(v) => formatCLP(Number(v))}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: "var(--color-line)",
                        fontSize: 13,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Ingresos" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Gastos" fill="var(--color-danger)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-1">
              <p className="mb-4 text-sm font-medium">Gastos por categoría</p>
              {summary.byCategory.length === 0 ? (
                <p className="py-10 text-center text-sm text-ink-soft">Sin gastos este mes.</p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={summary.byCategory}
                        dataKey="total"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                      >
                        {summary.byCategory.map((c) => (
                          <Cell key={c.id} fill={c.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCLP(Number(v))} />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="mt-2 space-y-1.5">
                    {summary.byCategory.slice(0, 5).map((c) => (
                      <li key={c.id} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                          {c.name}
                        </span>
                        <span className="font-mono-num text-ink-soft">{formatCLP(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-1">
              <p className="mb-4 text-sm font-medium">Próximos a pagar</p>
              {pending.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="Todo al día"
                  description="No tienes cuentas pendientes este mes."
                />
              ) : (
                <ul className="space-y-3">
                  {pending.map((t) => (
                    <li key={t.id} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{t.category_name}</p>
                        <p className="text-xs text-ink-soft">{formatDate(t.date)}</p>
                      </div>
                      <span className="font-mono-num text-sm">{formatCLP(Number(t.amount))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-line bg-surface p-5 lg:col-span-1">
              <p className="mb-4 text-sm font-medium">Movimientos recientes</p>
              {recent.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Sin movimientos"
                  description="Agrega tu primer ingreso o gasto de este mes."
                />
              ) : (
                <ul className="space-y-3">
                  {recent.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{t.category_name}</p>
                        <p className="text-xs text-ink-soft">{formatDate(t.date)}</p>
                      </div>
                      <span
                        className={`shrink-0 font-mono-num text-sm ${
                          t.category_type === "ingreso" ? "text-income" : "text-ink"
                        }`}
                      >
                        {t.category_type === "ingreso" ? "+" : "-"}
                        {formatCLP(Number(t.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      {showModal && (
        <TransactionModal
          categories={categories}
          onClose={() => setShowModal(false)}
          onSaved={(_catId) => {
            setShowModal(false);
            load();
          }}
        />
      )}
    </div>
  );
}
