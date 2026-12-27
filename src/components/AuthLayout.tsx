import type { ReactNode } from "react";
import { ArrowLeft, Sprout } from "lucide-react";
import { Link } from "react-router-dom";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative isolate m-4 hidden overflow-hidden rounded-[1.75rem] bg-[#173d29] text-white lg:flex lg:min-h-[42rem] lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[url('/aerofarm-greenhouse.jpg')] bg-cover bg-center" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#071b12] via-[#0b2819]/25 to-[#091f14]/70" />
        <Link to="/" className="m-10 flex w-fit items-center gap-3 rounded-md font-display text-2xl font-bold tracking-tight text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/30 bg-white/15">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </span>
          AeroFarm
        </Link>
        <div className="max-w-xl px-10 pb-11 xl:px-14 xl:pb-14">
          <div aria-hidden="true" className="mb-5 h-1 w-10 rounded-full bg-[#c8e39d]" />
          <p className="font-display text-4xl font-semibold leading-[1.06] tracking-tight xl:text-5xl">Plan your farm before you plant.</p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85 xl:text-base">
            Model crop growth, compare yields, and estimate what it costs to run your setup.
          </p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col px-6 sm:px-12 lg:px-12 xl:px-16">
        <header className="flex min-h-20 items-center justify-between gap-4 lg:justify-end">
          <Link to="/" className="flex items-center gap-2 rounded-md font-display text-xl font-bold tracking-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Sprout className="h-4 w-4" aria-hidden="true" />
            </span>
            AeroFarm
          </Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
          </Link>
        </header>
        <div className="flex flex-1 items-center pb-14 pt-8 sm:pb-20 lg:py-12">
          <div className="mx-auto w-full max-w-[25rem]">{children}</div>
        </div>
      </div>
    </main>
  );
}
