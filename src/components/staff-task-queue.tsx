"use client";

import { useState } from "react";
import type { ProductionStageName, ProductionStatus } from "@prisma/client";
import { productionStageLabels } from "@/lib/production-labels";

type Task = {
  id: string;
  conversationId: string;
  stage: ProductionStageName;
  status: ProductionStatus;
  dueAt: string | null;
  overdue: boolean;
  orderNumber: string;
  customerName: string;
};

const nextStatuses: Record<ProductionStatus, ProductionStatus[]> = {
  PENDING: ["IN_PROGRESS", "COMPLETED", "ON_HOLD", "NEEDS_ATTENTION"],
  IN_PROGRESS: ["COMPLETED", "ON_HOLD", "NEEDS_ATTENTION"],
  COMPLETED: [],
  ON_HOLD: ["IN_PROGRESS", "COMPLETED", "NEEDS_ATTENTION"],
  NEEDS_ATTENTION: ["IN_PROGRESS", "COMPLETED", "ON_HOLD"],
};

export function StaffTaskQueue({ initialTasks }: { initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function updateTask(task: Task, status: ProductionStatus) {
    setBusy(task.id);
    setError("");
    try {
      const response = await fetch(`/api/conversations/${task.conversationId}/workflow/stages`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: task.stage, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this task.");
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: result.stage.status } : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this task.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="mt-6 space-y-3">
      {tasks.map((task) => {
        const overdue = task.overdue;
        return (
          <article key={task.id} className={`rounded-xl border bg-white p-5 ${overdue ? "border-red-300" : "border-slate-200"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-black">{task.orderNumber} · {productionStageLabels[task.stage]}</h2>
                <p className="mt-1 text-sm text-slate-500">Customer: {task.customerName}</p>
                <p className={`mt-2 text-xs font-bold ${overdue ? "text-red-700" : "text-slate-500"}`}>
                  {task.dueAt ? `${overdue ? "Overdue · " : "Due "}${new Date(task.dueAt).toLocaleDateString()}` : "No due date"}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{task.status.replace(/_/g, " ")}</span>
            </div>
            {task.status !== "COMPLETED" && (
              <label className="mt-4 block max-w-xs text-xs font-bold text-slate-600">
                Update status
                <select value={task.status} disabled={busy === task.id} onChange={(event) => void updateTask(task, event.target.value as ProductionStatus)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value={task.status}>{task.status.replace(/_/g, " ")}</option>
                  {nextStatuses[task.status].map((status) => <option key={status} value={status}>{status.replace(/_/g, " ")}</option>)}
                </select>
              </label>
            )}
          </article>
        );
      })}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
      {tasks.length === 0 && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-bold">No assigned production tasks</p>
          <p className="mt-2 text-sm text-slate-500">New assignments will appear in this queue.</p>
        </section>
      )}
    </section>
  );
}
