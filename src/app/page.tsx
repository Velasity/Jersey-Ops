import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Shirt, Trophy } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <BrandLogo inverted />
        <div className="hidden items-center gap-7 text-sm font-semibold text-slate-300 md:flex">
          <Link href="/custom-jerseys">Custom Jerseys</Link>
          <Link href="/how-it-works">How It Works</Link>
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <Link href="/login" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">
          Sign in
        </Link>
      </nav>

      <section className="mx-auto grid min-h-[650px] max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_.95fr]">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-4 py-2 text-sm font-bold text-orange-300">
            <Trophy size={16} /> Built for teams that expect more
          </div>
          <h1 className="max-w-3xl text-5xl font-black leading-[1.02] tracking-tight sm:text-7xl">
            Custom jerseys.<br />
            <span className="text-orange-500">Total control.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
            Create, approve, pay, and track every jersey order from one secure production platform.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/register" className="flex items-center gap-2 rounded-lg bg-orange-500 px-6 py-3.5 font-black text-white hover:bg-orange-400">
              Start an order <ArrowRight size={18} />
            </Link>
            <Link href="/how-it-works" className="rounded-lg border border-white/20 px-6 py-3.5 font-bold hover:bg-white/10">
              See how it works
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-[2rem] shadow-2xl lg:ml-auto">
          <Image
            src="/wolves-alt-2026.png"
            alt="Wolves basketball uniform shown from the front and back"
            width={768}
            height={881}
            sizes="(max-width: 1024px) 100vw, 40vw"
            preload
            className="h-auto max-h-[34rem] w-full border border-white/10 object-contain"
          />
          <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/15 bg-slate-950/85 p-4 backdrop-blur sm:inset-x-6 sm:bottom-6 sm:p-5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-300">Production Status</span>
              <span className="font-bold text-emerald-400">On schedule</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[72%] rounded-full bg-orange-500" />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-white/10 bg-slate-900/60">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 sm:grid-cols-3">
          {[
            ["Secure approvals", "Lock final designs before production starts.", Shirt],
            ["Protected payments", "Deposits and balances are verified by admins.", ShieldCheck],
            ["Live production", "Follow every stage from printing to delivery.", Trophy],
          ].map(([title, text, Icon]) => (
            <div key={title as string} className="flex gap-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-500/15 text-orange-400">
                <Icon size={22} />
              </div>
              <div>
                <h3 className="font-bold">{title as string}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-400">{text as string}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
