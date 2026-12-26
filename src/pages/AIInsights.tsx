import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Brain, Loader2, Sparkles, TrendingUp, AlertTriangle, Thermometer, Sun, Wind, DollarSign, ShieldAlert, BarChart3, Leaf } from "lucide-react";
import { getCropKeys, CROPS } from "@/lib/simulation/crops";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

function getFunctionErrorDetails(error: unknown): {
  status?: number;
  statusText?: string;
  message?: string;
  bodyText?: string;
} {
  if (!error || typeof error !== "object") return {};
  const anyErr = error as Record<string, unknown>;

  const status = typeof anyErr.status === "number" ? anyErr.status : undefined;
  const message = typeof anyErr.message === "string" ? anyErr.message : undefined;

  const ctx = anyErr.context as any;
  const ctxStatus = typeof ctx?.status === "number" ? ctx.status : undefined;
  const ctxStatusText = typeof ctx?.statusText === "string" ? ctx.statusText : undefined;

  let bodyText: string | undefined;
  const body = ctx?.body;
  if (typeof body === "string") bodyText = body;
  else if (body && typeof body === "object") {
    try {
      bodyText = JSON.stringify(body);
    } catch {
      bodyText = undefined;
    }
  }

  return {
    status: status ?? ctxStatus,
    statusText: ctxStatusText,
    message,
    bodyText,
  };
}


/* ---------- Section icon mapping ---------- */
function getSectionIcon(text: string) {
  const t = text.toLowerCase();
  if (t.includes("environment") || t.includes("temperature")) return <Thermometer className="h-5 w-5" />;
  if (t.includes("light") || t.includes("photoperiod")) return <Sun className="h-5 w-5" />;
  if (t.includes("performance") || t.includes("yield") || t.includes("predicted")) return <BarChart3 className="h-5 w-5" />;
  if (t.includes("cost") || t.includes("revenue") || t.includes("profit") || t.includes("economic")) return <DollarSign className="h-5 w-5" />;
  if (t.includes("risk") || t.includes("mitigation") || t.includes("disease")) return <ShieldAlert className="h-5 w-5" />;
  if (t.includes("comparison") || t.includes("past") || t.includes("history")) return <TrendingUp className="h-5 w-5" />;
  if (t.includes("co2") || t.includes("nutrient") || t.includes("air")) return <Wind className="h-5 w-5" />;
  return <Leaf className="h-5 w-5" />;
}

/* ---------- Custom Markdown components ---------- */
const markdownComponents: Components = {
  h1: ({ children, ...props }) => (
    <h1
      className="text-2xl font-bold font-display text-foreground mb-4 pb-3 border-b-2 border-primary/20"
      {...props}
    >
      {children}
    </h1>
  ),

  h2: ({ children, ...props }) => {
    const text = typeof children === "string" ? children : String(children ?? "");
    return (
      <div className="flex items-center gap-3 mt-8 mb-4 first:mt-0">
        <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10 text-primary shrink-0">
          {getSectionIcon(text)}
        </div>
        <h2
          className="text-xl font-bold font-display text-foreground m-0"
          {...props}
        >
          {children}
        </h2>
      </div>
    );
  },

  h3: ({ children, ...props }) => (
    <h3
      className="text-base font-semibold font-display text-foreground mt-5 mb-2 pl-3 border-l-[3px] border-primary/30"
      {...props}
    >
      {children}
    </h3>
  ),

  h4: ({ children, ...props }) => (
    <h4
      className="text-sm font-semibold font-display mt-4 mb-1.5 uppercase tracking-wide text-muted-foreground"
      {...props}
    >
      {children}
    </h4>
  ),

  p: ({ children, ...props }) => (
    <p className="text-sm leading-relaxed text-foreground/85 mb-3 last:mb-0" {...props}>
      {children}
    </p>
  ),

  strong: ({ children, ...props }) => (
    <strong className="font-semibold text-foreground" {...props}>
      {children}
    </strong>
  ),

  ul: ({ children, ...props }) => (
    <ul className="space-y-1.5 my-3 ml-1" {...props}>
      {children}
    </ul>
  ),

  ol: ({ children, ...props }) => (
    <ol className="space-y-1.5 my-3 ml-1 list-decimal list-inside" {...props}>
      {children}
    </ol>
  ),

  li: ({ children, ...props }) => (
    <li className="flex items-start gap-2 text-sm leading-relaxed text-foreground/85" {...props}>
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary/60 mt-2 shrink-0" />
      <span className="flex-1">{children}</span>
    </li>
  ),

  blockquote: ({ children, ...props }) => (
    <blockquote
      className="border-l-4 border-accent/50 bg-accent/5 rounded-r-lg px-4 py-3 my-4 text-sm italic text-foreground/80"
      {...props}
    >
      {children}
    </blockquote>
  ),

  table: ({ children, ...props }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm" {...props}>
        {children}
      </table>
    </div>
  ),

  thead: ({ children, ...props }) => (
    <thead className="bg-secondary/70 text-foreground" {...props}>
      {children}
    </thead>
  ),

  tbody: ({ children, ...props }) => (
    <tbody className="divide-y divide-border" {...props}>
      {children}
    </tbody>
  ),

  tr: ({ children, ...props }) => (
    <tr className="transition-colors hover:bg-secondary/30" {...props}>
      {children}
    </tr>
  ),

  th: ({ children, ...props }) => (
    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground" {...props}>
      {children}
    </th>
  ),

  td: ({ children, ...props }) => (
    <td className="px-4 py-2.5 text-sm text-foreground/85" {...props}>
      {children}
    </td>
  ),

  hr: (props) => (
    <hr className="my-6 border-t border-border/50" {...props} />
  ),

  code: ({ children, className, ...props }) => {
    const isInline = !className;
    if (isInline) {
      return (
        <code
          className="px-1.5 py-0.5 rounded-md bg-secondary text-primary font-mono text-xs font-medium"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code className={`${className} text-xs`} {...props}>
        {children}
      </code>
    );
  },

  pre: ({ children, ...props }) => (
    <pre
      className="my-4 rounded-lg bg-secondary/50 border border-border p-4 overflow-x-auto text-xs"
      {...props}
    >
      {children}
    </pre>
  ),
};

export default function AIInsights() {
  const { user } = useAuth();
  const [selectedCrop, setSelectedCrop] = useState("lettuce");
  const [loading, setLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string>("");
  const [runCount, setRunCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { count } = await api.runCount();
        setRunCount(count);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not load simulation history.");
      }
    })();
  }, [user]);

  const getAIRecommendation = async () => {
    if (!user) return;

    setLoading(true);
    setAiResponse("");
    try {
      const { recommendation } = await api.advise(selectedCrop);
      setAiResponse(recommendation);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not generate advice.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-6 space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold flex items-center gap-2">
          <Brain className="h-6 w-6 text-primary" />
          AI Crop Advisor
        </h2>
        <p className="text-muted-foreground mt-1">
          Get AI-powered recommendations based on your simulation history and crop parameters.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[350px_1fr]">
        <div className="space-y-4">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-base font-display">Get Recommendation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Select Crop</label>
                <Select value={selectedCrop} onValueChange={setSelectedCrop}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {getCropKeys().map((k) => (
                      <SelectItem key={k} value={k}>{CROPS[k].name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="text-xs text-muted-foreground p-3 rounded-lg bg-secondary/50">
                <p className="font-medium mb-1">What AI will analyze:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Optimal environment settings for {CROPS[selectedCrop].name}</li>
                  <li>Your past {runCount} simulation results</li>
                  <li>Cost reduction strategies</li>
                  <li>Yield improvement opportunities</li>
                </ul>
              </div>

              <Button className="w-full" onClick={getAIRecommendation} disabled={loading}>
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                {loading ? "Analyzing..." : "Get AI Recommendation"}
              </Button>
            </CardContent>
          </Card>

          {runCount === 0 && (
            <Card className="border-warning/30">
              <CardContent className="flex items-start gap-3 p-4">
                <AlertTriangle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground">
                  Run some simulations first for more personalized AI recommendations.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <div>
          {aiResponse ? (
            <Card className="shadow-elevated animate-in fade-in-0 slide-in-from-bottom-4 duration-500">
              <CardHeader className="pb-2 border-b border-border/50">
                <CardTitle className="flex items-center gap-2 font-display">
                  <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10">
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <span className="block text-lg">AI Recommendation</span>
                    <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                      Optimized strategy for {CROPS[selectedCrop].name}
                    </span>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="ai-recommendation-content">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={markdownComponents}
                  >
                    {aiResponse}
                  </ReactMarkdown>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="shadow-card">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary mb-4">
                  <Brain className="h-8 w-8 text-primary" />
                </div>
                <h3 className="font-display text-lg font-semibold mb-2">AI-Powered Insights</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  Select a crop and click "Get AI Recommendation" to receive optimal settings, cost strategies, and yield predictions based on your data.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
