import { ArrowRight, BarChart3, CalendarDays, FlaskConical, Leaf, ScanLine, Sprout } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const features = [
  { icon: FlaskConical, title: "Simulate a crop cycle", text: "Adjust light, nutrients, temperature, and plant count to see how your setup affects the harvest." },
  { icon: BarChart3, title: "Compare costs and yield", text: "Compare saved runs to see estimated yield, operating costs, and returns before you invest." },
  { icon: CalendarDays, title: "Plan your growing schedule", text: "Start a crop cycle, track care milestones, and export the schedule to your calendar." },
  { icon: ScanLine, title: "Check visible plant stress", text: "Scan a plant photo for signs of stress and get practical checks for your setup." },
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
          <a href="#features" className="hidden text-sm font-medium text-muted-foreground hover:text-foreground md:inline-block">Features</a>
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

        <section id="features" aria-labelledby="features-title" className="border-y bg-card">
          <div className="mx-auto max-w-[90rem] px-5 py-10 sm:px-10 sm:py-14 lg:px-[3.25rem]">
            <h2 id="features-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">From first estimate to harvest</h2>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title} className="rounded-2xl border bg-background p-5">
                  <span className="mb-5 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <h3 className="font-display text-lg font-semibold leading-tight">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-4 px-5 py-7 text-sm text-muted-foreground sm:px-10">
        <span>AeroFarm Simulator</span>
        <Link to={user ? "/dashboard" : "/login"} className="font-medium text-primary hover:underline">{user ? "Dashboard" : "Sign in"}</Link>
      </footer>
    </div>
  );
}
