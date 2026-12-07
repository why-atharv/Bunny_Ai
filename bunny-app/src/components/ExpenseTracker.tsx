import React, { useState } from "react";
import Card, { Seg } from "./Card";
import { addExpense, deleteExpense, EXPENSE_CATEGORIES, expenses, monthlyBudget, rupees, spendingSummary, type ExpenseCategory } from "../lib/life";
import { useApp } from "../lib/state";

export default function ExpenseTracker() {
  const list = expenses.use();
  const budget = monthlyBudget.use();
  const { setToast, theme } = useApp();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState<"today" | "week" | "month">("month");
  const [editBudget, setEditBudget] = useState(false);
  const sum = spendingSummary(period);
  const month = spendingSummary("month");
  const cats = EXPENSE_CATEGORIES.filter((c) => sum.byCategory[c.id]).sort((a, b) => sum.byCategory[b.id] - sum.byCategory[a.id]);
  const max = Math.max(1, ...cats.map((c) => sum.byCategory[c.id]));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const ex = addExpense(Number(amount), category, note);
    if (!ex) return setToast("Enter an amount in rupees, Sir 💸");
    setAmount("");
    setNote("");
  };

  return (
    <Card
      icon="💸"
      title="Expense Tracker"
      subtitle="Logs only · never makes payments"
      right={<Seg value={period} onChange={setPeriod} options={[{ id: "today", label: "Day" }, { id: "week", label: "Week" }, { id: "month", label: "Month" }]} />}
    >
      <div className="flex items-end justify-between gap-2 mb-2">
        <div>
          <div className="font-display text-2xl">{rupees(sum.total)}</div>
          <div className="text-[10px] uppercase tracking-widest text-white/50">{sum.count} entries · {period === "week" ? "last 7 days" : period}</div>
        </div>
        <button onClick={() => setEditBudget((v) => !v)} className="text-[11px] text-white/60 underline underline-offset-2">
          {budget ? `Budget ${rupees(budget)}` : "Set budget"}
        </button>
      </div>
      {editBudget && (
        <input
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={budget || ""}
          placeholder="Monthly budget in ₹"
          aria-label="Monthly budget"
          className="w-full text-sm mb-2"
          onBlur={(e) => {
            monthlyBudget.set(Math.max(0, Number(e.target.value) || 0));
            setEditBudget(false);
          }}
          autoFocus
        />
      )}
      {budget > 0 && (
        <div className="mb-3" aria-label="Budget used">
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, (month.total / budget) * 100)}%`, background: month.total > budget ? "#fb7185" : theme.palette.primary }}
            />
          </div>
          <div className={`text-[10px] mt-1 ${month.total > budget ? "text-rose-300" : "text-white/50"}`}>
            {month.total > budget ? `Over budget by ${rupees(month.total - budget)} this month` : `${rupees(budget - month.total)} left this month`}
          </div>
        </div>
      )}
      {cats.length > 0 && (
        <div className="space-y-1 mb-3">
          {cats.map((c) => (
            <div key={c.id} className="flex items-center gap-2 text-[11px]">
              <span className="w-20 shrink-0 truncate">{c.emoji} {c.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${(sum.byCategory[c.id] / max) * 100}%`, background: theme.palette.secondary }} />
              </div>
              <span className="w-16 text-right tabular-nums">{rupees(sum.byCategory[c.id])}</span>
            </div>
          ))}
        </div>
      )}
      <form onSubmit={add} className="grid grid-cols-[1fr_auto] gap-2">
        <input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ Amount" aria-label="Amount in rupees" className="text-sm min-w-0" />
        <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} aria-label="Category" className="text-sm">
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What for? (optional)" aria-label="Note" className="text-sm min-w-0" />
        <button type="submit" className="btn btn-primary text-sm">Add</button>
      </form>
      <ul className="mt-3 space-y-1 max-h-40 overflow-y-auto scrollbar-thin pr-1">
        {list.length === 0 && <li className="text-white/40 text-xs italic">No expenses yet. Or just tell Bunny: "I spent 120 on chai".</li>}
        {list.slice(0, 30).map((e) => {
          const c = EXPENSE_CATEGORIES.find((x) => x.id === e.category);
          return (
            <li key={e.id} className="group flex items-center gap-2 text-xs p-2 rounded-lg bg-white/5 border border-white/10">
              <span>{c?.emoji}</span>
              <span className="truncate flex-1">{e.note || c?.label}</span>
              <span className="text-white/40 shrink-0">{new Date(e.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              <span className="tabular-nums shrink-0">{rupees(e.amount)}</span>
              <button onClick={() => deleteExpense(e.id)} className="text-white/30 hover:text-white px-1" aria-label={`Delete ${rupees(e.amount)} expense`}>
                ✕
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
