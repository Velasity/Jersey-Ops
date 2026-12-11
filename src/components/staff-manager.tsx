"use client";

import { FormEvent, useState } from "react";
import { departmentLabels } from "@/lib/production-labels";

type StaffView = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  department: string | null;
  departmentLabel: string;
};

type Props = {
  initialStaff: StaffView[];
};

export function StaffManager({ initialStaff }: Props) {
  const [staff, setStaff] = useState(initialStaff);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState(Object.keys(departmentLabels)[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, department }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create this staff account.");
      setStaff((current) => [...current, result.staff as StaffView].sort((a, b) => a.name.localeCompare(b.name)));
      setName("");
      setEmail("");
      setPassword("");
      setSuccess("Staff account created. Share the temporary password securely.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create this staff account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-black">Create production staff account</h2>
        <p className="mt-1 text-sm text-slate-500">The staff member can sign in with this email and temporary password. Use a unique password and share it securely.</p>
        <form onSubmit={createStaff} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold">
            Full name
            <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="text-sm font-bold">
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="text-sm font-bold">
            Department
            <select value={department} onChange={(event) => setDepartment(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
              {Object.entries(departmentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">
            Temporary password (12+ characters)
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" autoComplete="new-password" />
          </label>
          <div className="sm:col-span-2">
            <button disabled={busy} className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50">{busy ? "Creating…" : "Create staff account"}</button>
          </div>
        </form>
        {success && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{success}</p>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-black">Production staff</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {staff.map((user) => (
            <div key={user.id} className="flex flex-wrap justify-between gap-3 py-3">
              <div>
                <p className="font-bold">{user.name}</p>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>
              <span className="text-sm font-semibold text-slate-600">{user.departmentLabel}{user.active ? "" : " · inactive"}</span>
            </div>
          ))}
          {staff.length === 0 && <p className="py-5 text-sm text-slate-500">No staff accounts yet.</p>}
        </div>
      </section>
    </div>
  );
}
