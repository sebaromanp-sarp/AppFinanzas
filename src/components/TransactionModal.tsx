"use client";

import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import type { Category, Transaction } from "@/lib/db";
import { CategoryIcon } from "./IconMap";

export default function TransactionModal({
  categories,
  initial,
  defaultCategoryId,
  onClose,
  onSaved,
}: {
  categories: Category[];
  initial?: Transaction;
  defaultCategoryId?: number;
  onClose: () => void;
  onSaved: (categoryId: number) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [categoryId, setCategoryId] = useState(
    String(initial?.category_id ?? defaultCategoryId ?? categories[0]?.id ?? "")
  );
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.date?.slice(0, 10) ?? today);
  const [status, setStatus] = useState<"pagado" | "pendiente">(initial?.status ?? "pagado");
  const [isRecurring, setIsRecurring] = useState(initial?.is_recurring ?? false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedCategory = categories.find((c) => String(c.id) === categoryId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!categoryId || !amount || Number(amount) <= 0) {
      setError("Completa la categoría y un monto válido.");
      return;
    }
    setSaving(true);
    setError("");

    const payload = {
      category_id: Number(categoryId),
      amount: Number(amount),
      description,
      date,
      status,
      is_recurring: isRecurring,
    };

    const res = await fetch(
      initial ? `/api/transactions/${initial.id}` : "/api/transactions",
      {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    setSaving(false);
    if (res.ok) {
      onSaved(Number(categoryId));
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "No se pudo guardar el movimiento.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-xl border border-line bg-surface p-6 shadow-lg sm:rounded-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg">
            {initial ? "Editar movimiento" : "Nuevo movimiento"}
          </h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-ink-soft hover:bg-paper"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Categoría</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <optgroup label="Ingresos">
                {categories
                  .filter((c) => c.type === "ingreso")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Gastos">
                {categories
                  .filter((c) => c.type === "gasto")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            </select>
            {selectedCategory && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-soft">
                <CategoryIcon name={selectedCategory.icon} className="h-3.5 w-3.5" />
                {selectedCategory.type === "ingreso" ? "Ingreso" : "Gasto"}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Monto (CLP)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm font-mono-num outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">Descripción (opcional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej: Boleta de marzo"
              className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "pagado" | "pendiente")}
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="pagado">Pagado</option>
                <option value="pendiente">Pendiente</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="h-4 w-4 rounded border-line accent-[var(--color-primary)]"
                />
                Se repite cada mes
              </label>
            </div>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border border-line px-4 py-2.5 text-sm font-medium text-ink-soft transition-base hover:bg-paper"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-white transition-base hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
