"use client";

import { FormEvent, useState } from "react";
import type { ProductionStageName } from "@prisma/client";
import { departmentByStage, productionStageLabels } from "@/lib/production-labels";
import type { StaffOptionView } from "@/lib/order-types";

type StageView = {
  stage: ProductionStageName;
  assignedToId: string | null;
  dueAt: string | null;
};

type Props = {
  conversationId: string;
  stages: StageView[];
  staff: StaffOptionView[];
};

export function StageAssignmentPanel({ conversationId, stages: initialStages, staff }: Props) {
  const [stages, setStages] = useState(initialStages);
  const [drafts, setDrafts] = useState<Record<string, { assignedToId: string; dueAt: string }>>(
    Object.fromEntries(initialStages.map((stage) => [stage.stage, {
      assignedToId: stage.assignedToId ?? "",
      dueAt: stage.dueAt?.slice(0, 10) ?? "",
    }])),
  );
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<ProductionStageName | "">("");

  async function saveAssignment(event: FormEvent<HTMLFormElement>, stage: ProductionStageName) {
    event.preventDefault();
    const draft = drafts[stage];
    setBusy(stage);
    setError("");
    setSaved("");
    try {
      const response = await fetch(`/api/conversations/${conversationId}/workflow/assignments`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, assignedToId: draft.assignedToId || null, dueAt: draft.dueAt ? `${draft.dueAt}T12:00:00.000Z` : null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this assignment.");
      setStages((current) => current.map((item) => item.stage === stage ? { ...item, assignedToId: result.assignedToId, dueAt: result.dueAt } : item));
      setSaved(stage);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this assignment.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-xl font-black">Production planning</h2>
      <p className="mt-1 text-sm text-slate-500">Assign stages to staff in the matching department and set due dates.</p>
      <div className="mt-4 space-y-3">
        {stages.map((stage) => {
          const draft = drafts[stage.stage] ?? { assignedToId: "", dueAt: "" };
          const options = staff.filter((person) => person.department === departmentByStage[stage.stage]);
          return (
            <form key={stage.stage} onSubmit={(event) => void saveAssignment(event, stage.stage)} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <label className="text-sm font-bold">
                {productionStageLabels[stage.stage]}
                <select
                  value={draft.assignedToId}
                  onChange={(event) => setDrafts((current) => ({ ...current, [stage.stage]: { ...draft, assignedToId: event.target.value } }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
                >
                  <option value="">Unassigned</option>
                  {options.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
                <span className="mt-1 block text-xs font-normal text-slate-500">Department: {departmentByStage[stage.stage].replace(/_/g, " ")}</span>
              </label>
              <label className="text-sm font-bold">
                Due date
                <input
                  type="date"
                  value={draft.dueAt}
                  onChange={(event) => setDrafts((current) => ({ ...current, [stage.stage]: { ...draft, dueAt: event.target.value } }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
                />
              </label>
              <button disabled={busy !== ""} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                {busy === stage.stage ? "Saving…" : "Save"}
              </button>
            </form>
          );
        })}
      </div>
      {saved && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{productionStageLabels[saved]} assignment saved.</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
