import {
  ArrowRight, BookOpen, BrainCircuit, Calculator, CalendarDays, FileText,
  FlaskConical, GitCompareArrows, LayoutDashboard, Leaf, Lightbulb,
  ScanLine, Sparkles, Sprout,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const toolGroups = [
  {
    title: "Plan a setup",
    icon: Sprout,
    description: "Choose what to grow and model the setup.",
    tools: [
      { icon: FlaskConical, title: "Simulator", to: "/simulator", text: "Adjust light, temperature, nutrients, and plant count to estimate growth, yield, and costs." },
      { icon: BookOpen, title: "Crop Encyclopedia", to: "/crops", text: "Look up growing conditions and crop profiles before choosing what to plant." },
      { icon: Calculator, title: "Business Planner", to: "/business-planner", text: "Estimate farm size, operating costs, and payback using your budget and available space." },
    ],
  },
  {
    title: "Manage a crop",
    icon: CalendarDays,
    description: "Keep track of care and spot issues early.",
    tools: [
      { icon: CalendarDays, title: "My Farm", to: "/my-farm", text: "Start a crop cycle, tick off care milestones, and export the schedule to your calendar." },
      { icon: Sparkles, title: "AI Insights", to: "/ai-insights", text: "Get crop recommendations that can draw on your saved simulations." },
      { icon: ScanLine, title: "Plant Scanner", to: "/plant-health", text: "Scan a photo for visible signs of plant stress and see what to check next." },
    ],
  },
  {
    title: "Review results",
    icon: GitCompareArrows,
    description: "Compare trials and decide what to change.",
    tools: [
      { icon: GitCompareArrows, title: "Compare", to: "/compare", text: "Put two saved runs side by side and compare yield, costs, and estimated profit." },
      { icon: BrainCircuit, title: "ML Analytics", to: "/ml-analytics", text: "Group saved runs by growing conditions and outcomes to spot patterns across experiments." },
      { icon: FileText, title: "Reports", to: "/reports", text: "Revisit saved results and export detailed simulation data as CSV." },
    ],
  },
];

const advantages = [
  { title: "See growth and cost together", text: "Change a growing condition and see its effect on both estimated harvest and operating costs." },
  { title: "Keep a record of your decisions", text: "Save each setup with its inputs and results so you can compare trials and revisit the assumptions behind a recommendation." },
  { title: "Use your research during the grow", text: "Build a care schedule for your chosen crop and use photos to track down visible issues as they appear." },
];

export default function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b bg-card">
        <nav aria-label="Main navigation" className="mx-auto flex min-h-[4.5rem] max-w-[90rem] items-center justify-between gap-3 px-5 sm:px-10">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 font-display text-xl font-bold tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Sprout className="h-5 w-5" aria-hidden="true" /></span>
            AeroFarm
          </Link>
          <div className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Tools</a>
            <a href="#why-aerofarm" className="hover:text-foreground">Why AeroFarm</a>
          </div>
          <div className="flex items-center gap-1 sm:gap-3">
            {user ? (
              <Button asChild className="gap-2"><Link to="/dashboard">Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>
                <Button asChild><Link to="/signup">Sign up</Link></Button>
              </>
            )}
          </div>
        </nav>
      </header>

      <main>
        <section aria-labelledby="home-title" className="mx-auto grid max-w-[90rem] items-center gap-8 px-5 py-9 sm:px-10 sm:py-14 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14 lg:py-16">
          <div className="max-w-2xl lg:pl-3">
            <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-primary"><Leaf className="h-4 w-4" aria-hidden="true" /> Aeroponic farming simulator</p>
            <h1 id="home-title" className="font-display text-[clamp(2.75rem,6.2vw,5.75rem)] font-bold leading-[0.99] tracking-[-0.07em]">
              Plan your farm before you plant.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
              Forecast crop yield and operating costs. Save your scenarios, compare setups, and turn your plan into a crop calendar.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="gap-3 rounded-xl"><Link to={user ? "/simulator" : "/signup"}>{user ? "New simulation" : "Start simulating"}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl bg-card"><a href="#features">Explore features</a></Button>
            </div>
          </div>
          <figure className="relative isolate flex aspect-[1.12] min-h-64 items-end overflow-hidden rounded-[1.6rem] bg-[#173d29] sm:aspect-[1.35] lg:aspect-[1.18]">
            <img src="/aerofarm-greenhouse.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_40%]" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#082218]/90 via-transparent to-transparent" />
            <figcaption className="m-4 grid w-full grid-cols-3 divide-x divide-white/20 rounded-2xl border border-white/25 bg-[#112f24]/90 px-2 py-4 text-white sm:m-6 sm:px-3 sm:py-5">
              {[["10", "Crop models"], ["5 years", "ROI horizon"], ["Daily", "Growth estimates"]].map(([value, label]) => (
                <div key={label} className="min-w-0 px-2 sm:px-4">
                  <p className="font-display text-lg font-semibold tracking-tight sm:text-2xl">{value}</p>
                  <p className="mt-1 text-xs leading-tight text-white/80 sm:text-sm">{label}</p>
                </div>
              ))}
            </figcaption>
          </figure>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-6 border-y bg-card">
          <div className="mx-auto max-w-[90rem] px-5 py-10 sm:px-10 sm:py-14 lg:px-[3.25rem]">
            <h2 id="features-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">What’s in your workspace</h2>
            <div className="mt-7 grid gap-4 lg:grid-cols-3 lg:gap-5">
              {toolGroups.map(({ title: groupTitle, icon: GroupIcon, description, tools }) => (
                <article key={groupTitle} className="grid min-w-0 grid-rows-[auto_1fr] overflow-hidden rounded-2xl border bg-card">
                  <header className="flex items-start gap-3 border-b bg-primary/[0.07] p-5 sm:px-6 lg:min-h-28">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><GroupIcon className="h-5 w-5" aria-hidden="true" /></span>
                    <div>
                      <h3 className="font-display text-xl font-semibold tracking-tight">{groupTitle}</h3>
                      <p className="mt-1 text-sm leading-snug text-muted-foreground">{description}</p>
                    </div>
                  </header>
                  <ul className="grid divide-y lg:auto-rows-fr">
                    {tools.map(({ icon: Icon, title, to, text }) => (
                      <li key={to} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border bg-background text-primary"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <div>
                          <h4 className="text-sm font-semibold">{user ? (
                            <Link to={to} className="inline-flex items-center gap-1.5 hover:text-primary hover:underline">{title}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                          ) : title}</h4>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border bg-background p-5 sm:mt-5 sm:px-6">
              <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><LayoutDashboard className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <h3 className="font-display text-lg font-semibold tracking-tight">Dashboard</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">See your recent simulations, estimated returns, and next crop care task at a glance.</p>
                </div>
              </div>
              {user && (
                <Button asChild variant="outline" className="gap-2 bg-card">
                  <Link to="/dashboard">Open dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                </Button>
              )}
            </div>
          </div>
        </section>

        <section id="why-aerofarm" aria-labelledby="why-title" className="mx-auto grid max-w-[90rem] gap-8 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-16 lg:px-[3.25rem]">
          <div>
            <h2 id="why-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Why AeroFarm?</h2>
            <dl className="mt-5 divide-y">
              {advantages.map(({ title, text }) => (
                <div key={title} className="py-4">
                  <dt className="font-display text-lg font-semibold">{title}</dt>
                  <dd className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <figure className="overflow-hidden rounded-[1.5rem] bg-[#173b2b] p-5 text-white sm:p-7">
            <figcaption>
              <span className="inline-flex items-center gap-2 text-sm font-medium text-[#cce6af]"><Lightbulb className="h-4 w-4" aria-hidden="true" /> Example experiment</span>
              <p className="mt-3 max-w-sm font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">Would a longer light cycle pay off for lettuce?</p>
            </figcaption>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">
              {[12, 16].map(hours => (
                <div key={hours} className="rounded-xl border border-white/20 bg-white/5 p-3 sm:p-4">
                  <p className="font-display text-xl font-semibold sm:text-2xl">{hours} hours</p>
                  <p className="mt-1 text-xs text-white/80">Light per day</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-white/85">Keep the crop and plant count the same. Compare the extra estimated yield against the extra electricity cost.</p>
            <Button asChild className="mt-5 gap-2 bg-[#dceebc] text-[#173426] hover:bg-[#edf7d9]">
              <Link to={user ? "/simulator" : "/signup"}>{user ? "Run a simulation" : "Get started"}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </Button>
          </figure>
        </section>
      </main>
      <footer className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-4 border-t px-5 py-7 text-sm text-muted-foreground sm:px-10">
        <span>AeroFarm Simulator</span>
        <Link to={user ? "/dashboard" : "/login"} className="font-medium text-primary hover:underline">{user ? "Dashboard" : "Sign in"}</Link>
      </footer>
    </div>
  );
}
