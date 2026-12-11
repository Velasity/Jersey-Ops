"use client";

import { FormEvent, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { parseRosterCsv, type RosterDraft } from "@/lib/roster-csv";
import type { RosterEntryView } from "@/lib/order-types";

type Props = {
  orderId: string;
  initialEntries: RosterEntryView[];
  editable: boolean;
};

export function RosterManager({ orderId, initialEntries, editable }: Props) {
  const [entries, setEntries] = useState<RosterDraft[]>(initialEntries);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function updateEntry(index: number, field: keyof RosterDraft, value: string) {
    setEntries((current) => current.map((entry, rowIndex) => rowIndex === index ? { ...entry, [field]: value } : entry));
  }

  async function importCsv(event: FormEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    setSuccess("");
    if (file.size > 2 * 1024 * 1024) {
      setError("The roster CSV must be no larger than 2 MB.");
      return;
    }
    try {
      const imported = parseRosterCsv(await file.text());
      setEntries(imported);
      setSuccess(`${imported.length} players loaded. Save the roster to apply it.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read the roster CSV.");
    } finally {
      input.value = "";
    }
  }

  async function saveRoster(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/orders/${orderId}/roster`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this roster.");
      setEntries(result.entries as RosterEntryView[]);
      setSuccess("Roster saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this roster.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black">Player roster and sizes</h2>
          <p className="mt-1 text-sm text-slate-500">Jersey numbers must be unique. Import a CSV with playerName, jerseyNumber, and size columns.</p>
        </div>
        {editable && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
            <Upload size={16} /> Import CSV
            <input type="file" accept=".csv,text/csv" onChange={importCsv} className="sr-only" />
          </label>
        )}
      </div>
      <form onSubmit={saveRoster} className="mt-4">
        {entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No players have been added.</p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, index) => (
              <div key={`${entry.jerseyNumber}-${index}`} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_2.5rem]">
                <input
                  value={entry.playerName}
                  onChange={(event) => updateEntry(index, "playerName", event.target.value)}
                  disabled={!editable}
                  required
                  maxLength={80}
                  aria-label="Player name"
                  placeholder="Player name"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                />
                <input
                  value={entry.jerseyNumber}
                  onChange={(event) => updateEntry(index, "jerseyNumber", event.target.value)}
                  disabled={!editable}
                  required
                  maxLength={6}
                  aria-label="Jersey number"
                  placeholder="Number"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                />
                <input
                  value={entry.size}
                  onChange={(event) => updateEntry(index, "size", event.target.value)}
                  disabled={!editable}
                  required
                  maxLength={20}
                  aria-label="Uniform size"
                  placeholder="Size"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                />
                {editable && (
                  <button
                    type="button"
                    onClick={() => setEntries((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                    aria-label="Remove player"
                    className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-500"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {editable && (
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => setEntries((current) => [...current, { playerName: "", jerseyNumber: "", size: "" }])} className="inline-flex items-center gap-2 text-sm font-bold text-orange-600">
              <Plus size={16} /> Add player
            </button>
            <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              {busy ? "Saving…" : "Save roster"}
            </button>
          </div>
        )}
      </form>
      {success && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{success}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
      {!editable && <p className="mt-3 text-xs text-slate-500">This roster is locked after quote approval. Contact the admin if changes are needed.</p>}
    </section>
  );
}
