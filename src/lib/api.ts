import type { DailyState } from "@/lib/simulation";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type Run = Omit<Tables["simulation_runs"]["Row"], "user_id"> & {
  water_ph: number; ec_ms_cm: number; labour_cost_per_plant_per_day: number;
  nutrient_cost_per_plant_per_day: number; water_cost_per_litre: number; total_water_litres: number; water_cost: number;
};
export type FarmCrop = { id: string; crop_key: string; start_date: string };
export type FarmTask = {
  id: string; day_offset: number; task_date: string; title: string; description: string; is_completed: boolean;
};

export type Account = { id: string; name: string; email: string };

async function request<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    ...(data === undefined ? {} : {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw new Error(typeof result?.error === "string" ? result.error : "The AeroFarm API is unavailable.");
  }
  return result;
}

export const api = {
  session: () => request<{ user: Account | null }>("/auth/session"),
  requestCode: (email: string, intent: "login" | "signup", name: string) =>
    request<{ ok: true }>("/auth/email-code/request", "POST", { email, intent, name }),
  verifyCode: (code: string) => request<{ user: Account }>("/auth/email-code/verify", "POST", { code }),
  signIn: (email: string, password: string) => request<{ user: Account }>("/auth/sign-in", "POST", { email, password }),
  signUp: (email: string, password: string, name: string) => request<{ ok: true }>("/auth/sign-up", "POST", { email, password, name }),
  signOut: () => request<{ ok: true }>("/auth/sign-out", "POST"),
  requestReset: (email: string) => request<{ ok: true }>("/auth/request-reset", "POST", { email }),
  reset: (token: string, password: string) => request<{ ok: true }>("/auth/reset", "POST", { token, password }),
  config: () => request<{ emailEnabled: boolean; googleEnabled: boolean }>("/config"),
  runs: (limit?: number) => request<Run[]>(limit ? `/runs?limit=${limit}` : "/runs"),
  runCount: () => request<{ count: number }>("/run-count"),
  run: (id: string) => request<{ run: Run; states: DailyState[] }>(`/runs/${encodeURIComponent(id)}`),
  save: (summary: Omit<Run, "id" | "created_at">, states: DailyState[]) =>
    request<{ id: string }>("/runs", "POST", { summary, states }),
  deleteRun: (id: string) => request<{ ok: true }>(`/runs/${encodeURIComponent(id)}`, "DELETE"),
  farm: () => request<{ crop: FarmCrop | null; tasks: FarmTask[] }>("/farm"),
  plant: (cropKey: string) => request<{ ok: true }>("/farm", "POST", { crop_key: cropKey }),
  completeTask: (id: string, complete: boolean) =>
    request<{ ok: true }>(`/farm/tasks/${encodeURIComponent(id)}`, "PATCH", { is_completed: complete }),
  harvest: (id: string) => request<{ ok: true }>(`/farm/${encodeURIComponent(id)}/harvest`, "POST"),
  advise: (cropKey: string) => request<{ recommendation: string }>("/advice", "POST", { crop_key: cropKey }),
  scan: (image: string, type: string) =>
    request<{ diagnosis: string }>("/scan", "POST", { image_base64: image.split(",").at(-1), mime_type: type }),
};
