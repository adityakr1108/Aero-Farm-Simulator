import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, BarChart3, CalendarDays, FileText, FlaskConical, Plus, ScanLine, Sprout, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { formatINR, formatKg, formatPercent } from "@/lib/formatters";
import { CROPS } from "@/lib/simulation";

export default function DashboardOverview() {
  const { user } = useAuth();
  const history = useQuery({ queryKey: ["dashboard-runs", user?.id], queryFn: () => api.runs(), enabled: !!user, refetchOnMount: "always" });
  const farm = useQuery({ queryKey: ["dashboard-farm", user?.id], queryFn: api.farm, enabled: !!user, refetchOnMount: "always" });
  const runs = history.data ?? [];
  const latestRuns = runs.slice(0, 5);
  const best = runs.reduce<(typeof runs)[number] | undefined>((current, run) => !current || run.roi > current.roi ? run : current, undefined);
  const tasks = farm.data?.tasks ?? [];
  const completed = tasks.filter(task => task.is_completed).length;
  const crop = farm.data?.crop;
  const nextTask = tasks.find(task => !task.is_completed);
  const firstName = user?.name.trim().split(/\s+/)[0];
  const metrics = [
    { icon: FlaskConical, label: "Saved simulations", value: String(runs.length) },
    { icon: TrendingUp, label: "Profitable runs", value: String(runs.filter(run => run.net_profit > 0).length) },
    { icon: BarChart3, label: "Best estimated ROI", value: best ? formatPercent(best.roi) : "–" },
    { icon: Activity, label: "Average success estimate", value: runs.length ? formatPercent(runs.reduce((total, run) => total + run.success_probability, 0) / runs.length * 100) : "–" },
  ];

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-7 px-4 py-5 sm:px-8 sm:py-8">
      <header className="relative isolate flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl bg-[#193d2e] px-6 py-8 text-white sm:flex-row sm:items-end sm:px-9 sm:py-10">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-20 w-3/5 bg-[url('/aerofarm-greenhouse.jpg')] bg-cover bg-[center_43%] opacity-60" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#122e23] via-[#122e23]/90 to-[#122e23]/30" />
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h2>
          <p className="mt-2 text-sm text-white/85 sm:text-base">{firstName ? `Welcome back, ${firstName}. ` : ""}Review your simulations and plan your next crop cycle.</p>
        </div>
        <Button asChild className="shrink-0 gap-2 bg-[#dceebc] font-semibold text-[#173426] hover:bg-[#edf7d9]">
          <Link to="/simulator"><Plus className="h-4 w-4" aria-hidden="true" /> New simulation</Link>
        </Button>
      </header>

      {history.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading simulation history…</p> : history.isError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-sm">
          Could not load your simulation history. <Button variant="outline" size="sm" onClick={() => void history.refetch()}>Try again</Button>
        </div>
      ) : (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(({ icon: Icon, label, value }) => (
            <div key={label} className="min-w-0 rounded-2xl border bg-card p-4 shadow-card sm:p-5">
              <Icon className="mb-4 h-5 w-5 text-primary" aria-hidden="true" />
              <dt className="text-xs font-medium leading-snug text-muted-foreground sm:text-sm">{label}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="recent-runs" className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5 sm:px-6">
            <h3 id="recent-runs" className="font-display text-xl font-semibold tracking-tight">Recent simulations</h3>
            {latestRuns.length > 0 && <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">All reports <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
          </div>
          {latestRuns.length ? (
            <div className="divide-y">
              {latestRuns.map(run => (
                <div key={run.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-8 sm:px-6">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold">{run.scenario_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{run.crop_name} · {new Date(run.created_at).toLocaleDateString()}</p>
                  </div>
                  <dl className="hidden text-right sm:block">
                    <dt className="text-xs text-muted-foreground">Yield</dt><dd className="mt-1 text-sm font-medium">{formatKg(run.yield_kg)}</dd>
                  </dl>
                  <dl className="text-right">
                    <dt className="text-xs text-muted-foreground">Net profit</dt><dd className={`mt-1 text-sm font-semibold ${run.net_profit >= 0 ? "text-profit" : "text-loss"}`}>{formatINR(run.net_profit)}</dd>
                  </dl>
                </div>
              ))}
            </div>
          ) : history.isSuccess ? (
            <div className="px-6 py-10">
              <Sprout className="mb-4 h-7 w-7 text-primary" aria-hidden="true" />
              <p className="font-semibold">Run your first simulation</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">Save a crop scenario to see its estimated yield and costs here.</p>
              <Button asChild variant="outline" className="mt-5"><Link to="/simulator">Open simulator</Link></Button>
            </div>
          ) : null}
        </section>

        <div className="space-y-5">
          <section aria-labelledby="active-cycle" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
            <div className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" /><h3 id="active-cycle" className="font-display text-lg font-semibold">Crop cycle</h3></div>
            {farm.isPending ? <p role="status" className="mt-3 text-sm text-muted-foreground">Loading crop cycle…</p> : farm.isError ? (
              <p className="mt-3 text-sm text-muted-foreground">Could not load the crop cycle. <button type="button" className="font-medium text-primary underline" onClick={() => void farm.refetch()}>Retry</button></p>
            ) : crop ? (
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold capitalize">{CROPS[crop.crop_key]?.name ?? crop.crop_key}</span>
                  <span className="text-muted-foreground">{completed} of {tasks.length} tasks complete</span>
                </div>
                <progress aria-label="Crop cycle progress" value={completed} max={tasks.length || 1} className="mt-3 h-2 w-full accent-primary" />
                {nextTask && <p className="mt-3 text-sm text-muted-foreground">Next task · {nextTask.title}</p>}
              </div>
            ) : <p className="mt-3 text-sm text-muted-foreground">Start a crop cycle to get care milestones and track progress.</p>}
            <Link to="/my-farm" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">{crop ? "View schedule" : "Open My Farm"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </section>
          <nav aria-label="Dashboard shortcuts" className="divide-y rounded-2xl border bg-card shadow-card">
            {[
              { icon: FileText, label: "Simulation reports", to: "/reports" },
              { icon: ScanLine, label: "Plant Scanner", to: "/plant-health" },
            ].map(({ icon: Icon, label, to }) => (
              <Link key={to} to={to} className="flex items-center gap-3 rounded-xl px-5 py-4 text-sm font-medium hover:bg-muted/60">
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" /> {label}<ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
