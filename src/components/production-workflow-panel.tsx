"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, CircleDot, LockKeyhole } from "lucide-react";

type StageStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "ON_HOLD" | "NEEDS_ATTENTION";
type StageName =
  | "MOCKUP"
  | "PRINTING"
  | "PRESSING"
  | "CUTTING"
  | "SEWING"
  | "QUALITY_CHECK"
  | "PACKAGING_DELIVERY";

export type ProductionWorkflowView = {
  conversationId: string;
  depositVerified: boolean;
  balanceVerified: boolean;
  mockupApproved: boolean;
  quoteAccepted: boolean;
  requiresQuote: boolean;
  stages: Array<{
    name: StageName;
    label: string;
    status: StageStatus;
    updatedAt: string | null;
    locked: boolean;
  }>;
};

const statusLabels: Record<StageStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  NEEDS_ATTENTION: "Needs Attention",
};

const statusOptions: StageStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "NEEDS_ATTENTION",
];

type Props = {
  initialWorkflow: ProductionWorkflowView;
  isAdmin: boolean;
};

export function ProductionWorkflowPanel({ initialWorkflow, isAdmin }: Props) {
  const [workflow, setWorkflow] = useState(initialWorkflow);
  const [depositNote, setDepositNote] = useState("");
  const [balanceNote, setBalanceNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/conversations/${initialWorkflow.conversationId}/workflow`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load production progress.");
      setWorkflow(result.workflow as ProductionWorkflowView);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh production progress.");
    }
  }, [initialWorkflow.conversationId]);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function updateStage(stage: StageName, status: StageStatus) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/conversations/${workflow.conversationId}/workflow/stages`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage, status }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this workflow stage.");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this workflow stage.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePayment(
    event: FormEvent<HTMLFormElement>,
    kind: "DEPOSIT" | "BALANCE",
    action: "VERIFIED" | "REVOKED",
  ) {
    event.preventDefault();
    const note = kind === "DEPOSIT" ? depositNote.trim() : balanceNote.trim();
    if (note.length < 4) {
      setError("Enter a verification note or transaction reference.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/conversations/${workflow.conversationId}/workflow/payments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, action, note }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update payment verification.");
      if (kind === "DEPOSIT") setDepositNote("");
      else setBalanceNote("");
      setWorkflow(result.workflow as ProductionWorkflowView);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update payment verification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-orange-600">Production tracker</p>
          <h2 className="mt-1 text-2xl font-black">Workflow status</h2>
          <p className="mt-1 text-sm text-slate-500">
            Customer and admin views stay in sync as production is updated.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
          {workflow.stages.filter((stage) => stage.status === "COMPLETED").length} / {workflow.stages.length} stages complete
        </span>
      </div>

      <div className="mt-6 space-y-3">
        {workflow.stages.map((stage, index) => {
          const icon = stage.locked
            ? <LockKeyhole size={18} />
            : stage.status === "COMPLETED"
              ? <CheckCircle2 size={20} />
              : stage.status === "IN_PROGRESS"
                ? <CircleDot size={20} />
                : <Circle size={20} />;
          return (
            <div
              key={stage.name}
              className={`rounded-xl border p-4 transition ${
                stage.locked
                  ? "border-slate-200 bg-slate-100 text-slate-400"
                  : stage.status === "COMPLETED"
                    ? "border-emerald-200 bg-emerald-50"
                    : stage.status === "NEEDS_ATTENTION"
                      ? "border-amber-300 bg-amber-50"
                      : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={stage.locked ? "text-slate-400" : stage.status === "COMPLETED" ? "text-emerald-600" : "text-orange-500"}>
                    {icon}
                  </span>
                  <div>
                    <p className={`text-xs font-bold ${stage.locked ? "text-slate-400" : "text-slate-500"}`}>
                      STEP {index + 1}
                    </p>
                    <h3 className="font-black">{stage.label}</h3>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {!isAdmin && (
                    <span className="text-sm font-bold">
                      {stage.locked ? "Locked" : statusLabels[stage.status]}
                    </span>
                  )}
                  {isAdmin && workflow.requiresQuote && (
                    <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      Review customer-submitted receipts in the payment ledger above. Direct manual verification is reserved for legacy orders.
                    </p>
                  )}

                  {isAdmin && !workflow.requiresQuote && (
                    <select
                      aria-label={`${stage.label} status`}
                      value={stage.status}
                      disabled={busy || stage.locked || stage.status === "COMPLETED"}
                      onChange={(event) => updateStage(stage.name, event.target.value as StageStatus)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {statusOptions.filter((status) => status !== "PENDING" || stage.status === "PENDING").map((status) => (
                        <option key={status} value={status}>{statusLabels[status]}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              {stage.name === "PRINTING" && !workflow.depositVerified && (
                <p className={`mt-3 text-sm ${stage.locked ? "text-slate-500" : "text-orange-700"}`}>
                  In order to proceed with the printing, a payment of 50% down payment is required.
                </p>
              )}
              {stage.name === "PRINTING" && workflow.depositVerified && !workflow.mockupApproved && (
                <p className="mt-3 text-sm text-slate-500">The customer must approve a mockup before printing can begin.</p>
              )}
              {stage.name === "PACKAGING_DELIVERY" && !workflow.balanceVerified && (
                <p className={`mt-3 text-sm ${stage.locked ? "text-slate-500" : "text-orange-700"}`}>
                  To place the delivery or pickup, please pay the remaining balance.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className={`rounded-xl border p-4 ${workflow.depositVerified ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
          <p className="text-sm font-black">50% deposit</p>
          <p className="mt-1 text-sm">{workflow.depositVerified ? "Verified by an administrator" : "Not verified"}</p>
        </div>
        <div className={`rounded-xl border p-4 ${workflow.balanceVerified ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
          <p className="text-sm font-black">Remaining balance</p>
          <p className="mt-1 text-sm">{workflow.balanceVerified ? "Verified by an administrator" : "Not verified"}</p>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-black">Payment verification</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Verify only after confirming funds were actually received. Add a private transaction reference or verification note for the audit record.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <form onSubmit={(event) => updatePayment(event, "DEPOSIT", workflow.depositVerified ? "REVOKED" : "VERIFIED")}>
              <label className="block text-xs font-bold text-slate-600">
                50% deposit verification note
                <input
                  value={depositNote}
                  onChange={(event) => setDepositNote(event.target.value)}
                  minLength={4}
                  maxLength={500}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                  placeholder="Transaction reference or verification note"
                />
              </label>
              <button
                disabled={busy}
                className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {workflow.depositVerified ? "Revoke deposit verification" : "Verify 50% deposit"}
              </button>
            </form>
            <form onSubmit={(event) => updatePayment(event, "BALANCE", workflow.balanceVerified ? "REVOKED" : "VERIFIED")}>
              <label className="block text-xs font-bold text-slate-600">
                Remaining balance verification note
                <input
                  value={balanceNote}
                  onChange={(event) => setBalanceNote(event.target.value)}
                  minLength={4}
                  maxLength={500}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                  placeholder="Transaction reference or verification note"
                />
              </label>
              <button
                disabled={busy || (!workflow.balanceVerified && !workflow.depositVerified)}
                className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {workflow.balanceVerified ? "Revoke balance verification" : "Verify remaining balance"}
              </button>
              {!workflow.balanceVerified && !workflow.depositVerified && (
                <p className="mt-1 text-xs text-slate-500">Verify the deposit first.</p>
              )}
            </form>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
