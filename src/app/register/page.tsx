"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
        phone: form.get("phone"),
      }),
    });
    setLoading(false);
    if (!response.ok) {
      const data = await response.json();
      setError(data.error || "Unable to create account.");
      return;
    }
    router.push("/login");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-10 text-slate-900">
      <form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-8 text-3xl font-black">Create your account</h1>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-bold sm:col-span-2">Full name
            <input name="name" required minLength={2} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 outline-none focus:border-orange-500" />
          </label>
          <label className="text-sm font-bold sm:col-span-2">Email
            <input name="email" type="email" required className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 outline-none focus:border-orange-500" />
          </label>
          <label className="text-sm font-bold">Phone
            <input name="phone" type="tel" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 outline-none focus:border-orange-500" />
          </label>
          <label className="text-sm font-bold">Password
            <input name="password" type="password" required minLength={12} autoComplete="new-password" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 outline-none focus:border-orange-500" />
          </label>
        </div>
        <button disabled={loading} className="mt-6 w-full rounded-lg bg-orange-500 px-4 py-3 font-black text-white hover:bg-orange-400 disabled:opacity-60">
          {loading ? "Creating account..." : "Create account"}
        </button>
        <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-bold text-orange-600">Sign in</Link></p>
      </form>
    </main>
  );
}
