import { ArrowLeft, Sprout } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";

const privacy = {
  title: "Privacy Policy",
  intro: "This policy explains how Aditya Kumar, the operator of AeroFarm Simulator, handles information when you visit AeroFarm, sign in, or use its farm planning tools.",
  sections: [
    {
      title: "Account and sign-in information",
      paragraphs: [
        "When you register by email, AeroFarm collects your name and email address to create your account and deliver verification or sign-in messages. AeroFarm uses short-lived verification records and stores session token hashes to keep you signed in securely. Email sign-in codes expire after 10 minutes.",
        "If you choose Google Sign-In, AeroFarm requests basic identity information and receives your Google account identifier, name, email address, and email verification status. We use that information to create or identify your AeroFarm account, verify your email, and sign you in. We store the account identifier, name, email address, and verification status in Cloudflare D1. We use Google's access token during sign-in to retrieve this information and do not retain the token or access your Gmail messages, Drive files, or contacts.",
        "Google account information is used for authentication and account management. AeroFarm does not sell it, use it for advertising, or send it to AI models.",
      ],
    },
    {
      title: "Simulations, crop schedules, and AI",
      paragraphs: [
        "When you save a simulation or start a crop cycle, AeroFarm stores the simulation inputs and results, crop details, task schedule, and completion history so you can reopen your work and compare results.",
        "When you request AI Insights, AeroFarm sends the selected crop and summaries of up to 20 recent saved simulations to Cloudflare Workers AI. When you generate a farm schedule, AeroFarm sends the selected crop to Workers AI and saves the resulting tasks in your account.",
        "When you use Plant Scanner, AeroFarm sends the photo you choose to Cloudflare Workers AI to check for visible signs of plant stress. AeroFarm does not save the photo or the scan result in your account. Upload only plant photos you have permission to share, and avoid including people, documents, or other identifying details.",
      ],
    },
    {
      title: "Service providers and app security",
      paragraphs: [
        "Cloudflare Pages serves the website, Render runs the AeroFarm API, Cloudflare D1 stores account and farm data, and Cloudflare Workers AI processes the AI requests described above. Google provides optional sign-in. Resend receives your email address and the contents of authentication messages to deliver those messages. These providers process information as needed to provide their services.",
        "AeroFarm uses essential cookies to maintain sessions and verify sign-in requests. The app stores your theme preference in your browser. Hosting providers may record technical request information such as IP addresses, timestamps, and errors. AeroFarm uses rate limits to protect sign-in and AI endpoints from abuse.",
        "We may disclose information when the law requires it or when necessary to protect the service or its users.",
      ],
    },
    {
      title: "Retention and your choices",
      paragraphs: [
        "AeroFarm keeps your account and saved farm records so you can return to them. Expired sessions and email-code records are removed through routine cleanup. You can delete saved simulations in the app and export available simulation data as CSV.",
        "You can revoke AeroFarm’s Google connection from your Google Account settings. Revoking access does not delete your AeroFarm account or saved data. Contact us to request access to, correction of, or deletion of your account and personal information. We may verify that you control the account before acting on a request and may retain information where required by law.",
        "If this policy changes, we will post the updated version on this page with a new effective date.",
      ],
    },
  ],
};

const terms = {
  title: "Terms of Service",
  intro: "These terms govern your use of AeroFarm Simulator, operated by Aditya Kumar. By using AeroFarm, you agree to these terms.",
  sections: [
    {
      title: "Using AeroFarm",
      paragraphs: [
        "AeroFarm provides tools for exploring aeroponic growing conditions, comparing simulations, estimating costs, and organizing crop care. Some tools require an account. Use accurate account information, keep your sign-in codes private, and contact us if you believe someone else has accessed your account.",
        "Use AeroFarm lawfully. Do not submit content you lack permission to share, access someone else’s account, interfere with the service, or bypass usage limits.",
      ],
    },
    {
      title: "Your inputs and uploads",
      paragraphs: [
        "You keep any rights you have in the farm information and photos you submit. You give AeroFarm permission to handle those inputs and share them with the service providers described in the Privacy Policy as needed to provide the features you use.",
        "You are responsible for what you submit and for keeping copies of information you need. Use the available export tools to keep a copy of your simulation data.",
      ],
    },
    {
      title: "Estimates and AI results",
      paragraphs: [
        "Simulation output depends on your inputs and model assumptions. Actual harvests, energy costs, prices, and returns can vary. Estimates are for planning and education and do not guarantee yield or profit.",
        "AI-generated recommendations and photo scans can be incomplete or incorrect. Check results against real growing conditions and consult a qualified professional before making consequential growing, plant treatment, safety, or investment decisions.",
      ],
    },
    {
      title: "Availability and changes",
      paragraphs: [
        "Features may change, have usage limits, or be temporarily unavailable. We may restrict access if these terms are violated or if necessary to protect users or the service. You may stop using AeroFarm at any time.",
        "To the extent permitted by applicable law, AeroFarm is provided as available, without a guarantee of uninterrupted operation or suitability for a particular purpose. These terms do not limit rights or remedies that cannot be limited under applicable law.",
        "If these terms change, we will post the updated version on this page with a new effective date.",
      ],
    },
  ],
};

export default function LegalPage({ documentType }: { documentType: "privacy" | "terms" }) {
  const policy = documentType === "privacy" ? privacy : terms;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${policy.title} | AeroFarm Simulator`;
    window.scrollTo(0, 0);
    return () => { document.title = previousTitle; };
  }, [policy.title]);

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b bg-card">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-10">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Sprout className="h-5 w-5" aria-hidden="true" /></span>
            AeroFarm
          </Link>
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-10 sm:py-14">
        <article aria-labelledby="legal-title" className="overflow-hidden rounded-3xl border bg-card">
          <div className="border-b bg-primary/[0.07] px-5 py-7 sm:px-10 sm:py-10">
            <h1 id="legal-title" className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{policy.title}</h1>
            <p className="mt-3 text-sm font-medium text-primary">Effective <time dateTime="2026-12-28">December 28, 2026</time></p>
            <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">{policy.intro}</p>
          </div>
          <div className="divide-y px-5 sm:px-10">
            {policy.sections.map(({ title, paragraphs }) => (
              <section key={title} className="py-6 sm:py-7">
                <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
                {paragraphs.map(paragraph => <p key={paragraph} className="mt-3 max-w-prose leading-relaxed text-muted-foreground">{paragraph}</p>)}
              </section>
            ))}
            <section className="py-6 sm:py-7">
              <h2 className="font-display text-xl font-semibold tracking-tight">Contact</h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                Email <a href="mailto:contact@adityakr1108.tech" className="break-words font-medium text-primary underline underline-offset-2">contact@adityakr1108.tech</a> for questions or requests about AeroFarm.
              </p>
            </section>
          </div>
        </article>
        <nav aria-label="AeroFarm legal links" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
          <Link to="/privacy" aria-current={documentType === "privacy" ? "page" : undefined} className="hover:underline aria-[current=page]:underline">Privacy Policy</Link>
          <Link to="/terms" aria-current={documentType === "terms" ? "page" : undefined} className="hover:underline aria-[current=page]:underline">Terms of Service</Link>
        </nav>
      </main>
    </div>
  );
}
