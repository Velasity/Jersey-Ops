"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";
import { LockKeyhole, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: String(form.get("email")),
      password: String(form.get("password")),
      redirect: false,
    });
    setLoading(false);
    if (result?.error) setError("The email or password is incorrect.");
    else router.push("/dashboard");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 text-slate-900">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-8 text-3xl font-black">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-500">Sign in to manage your jersey orders.</p>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
        <label className="mt-7 block text-sm font-bold">Email
          <div className="mt-2 flex items-center rounded-lg border border-slate-200 px-3 focus-within:border-orange-500">
            <Mail size={18} className="text-slate-400" />
            <input name="email" type="email" required autoComplete="email" className="w-full px-3 py-3 outline-none" />
          </div>
        </label>
        <label className="mt-5 block text-sm font-bold">Password
          <div className="mt-2 flex items-center rounded-lg border border-slate-200 px-3 focus-within:border-orange-500">
            <LockKeyhole size={18} className="text-slate-400" />
            <input name="password" type="password" required minLength={8} autoComplete="current-password" className="w-full px-3 py-3 outline-none" />
          </div>
        </label>
        <button disabled={loading} className="mt-6 w-full rounded-lg bg-orange-500 px-4 py-3 font-black text-white hover:bg-orange-400 disabled:opacity-60">
          {loading ? "Signing in..." : "Sign in"}
        </button>
        <p className="mt-6 text-center text-sm text-slate-500">
          New to Jersey Ops? <Link href="/register" className="font-bold text-orange-600">Create account</Link>
        </p>
      </form>
    </main>
  );
}
