import express from "express";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { CROPS } from "../src/lib/simulation/crops.ts";
import { auth, db, emailEnabled, googleEnabled, migrate, origin } from "./db.mjs";
import { advise, generateTasks, scan } from "./gemini.mjs";

const app = express();
const idSchema = z.string().uuid();
const maxText = z.string().trim().min(1).max(200);
const cropKey = z.string().refine(key => Object.hasOwn(CROPS, key));
const number = z.number().finite();
const runSchema = z.object({
  water_ph: number, ec_ms_cm: number, labour_cost_per_plant_per_day: number,
  nutrient_cost_per_plant_per_day: number, water_cost_per_litre: number, total_water_litres: number, water_cost: number,
  crop_key: cropKey, crop_name: maxText, scenario_name: maxText,
  temperature_c: number, humidity_pct: number, light_hours_per_day: number, light_power_kw: number,
  co2_ppm: number, plant_count: number.int(), electricity_price_per_kwh: number,
  labour_cost_per_day: number, nutrient_cost_per_day: number, infrastructure_capex: number,
  payback_horizon_years: number, cycle_days: number.int(), yield_kg: number, success_probability: number,
  electricity_cost: number, labour_cost: number, nutrient_cost: number, infrastructure_cost_per_cycle: number,
  total_cost: number, revenue: number, net_profit: number, roi: number, payback_period_years: number,
});
const stateSchema = z.object({
  day: number.int(), biomass_per_plant_g: number, biomass_total_kg: number,
  stress_factor: number, growth_stage: maxText, nutrient_uptake_g: number, water_usage_litres: number,
});

const proxySecret = process.env.API_PROXY_SECRET;
if (process.env.NODE_ENV === "production" && (proxySecret?.length ?? 0) < 32) {
  throw new Error("Set API_PROXY_SECRET to a shared secret of at least 32 characters.");
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.get("/health", async (_req, res) => {
  await db.query("SELECT 1");
  res.json({ status: "ok" });
});
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (proxySecret && req.get("x-aerofarm-proxy") !== proxySecret) {
    return res.status(403).json({ error: "Use the AeroFarm website to access the API." });
  }
  if (!proxySecret) req.headers["x-aerofarm-client-ip"] = "127.0.0.1";
  if (!["GET", "HEAD"].includes(req.method) && req.get("origin") !== origin) {
    return res.status(403).json({ error: "Request origin is not allowed." });
  }
  next();
});
app.get("/api/config", (_req, res) => res.json({ emailEnabled, googleEnabled }));
app.all("/api/auth/*path", toNodeHandler(auth));
app.use("/api", async (req, res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) return res.status(401).json({ error: "Sign in to continue." });
  req.owner = session.user.id;
  next();
});
app.use("/api", express.json({ limit: "7mb" }));

app.get("/api/run-count", async (req, res) => {
  const { rows: [row] } = await db.query("SELECT count(*)::int AS count FROM farm_runs WHERE owner = $1", [req.owner]);
  res.json(row);
});
app.get("/api/runs", async (req, res) => {
  const limit = z.coerce.number().int().min(1).max(2000).default(2000).parse(req.query.limit);
  const { rows } = await db.query(
    "SELECT id, created_at, summary FROM farm_runs WHERE owner = $1 ORDER BY created_at DESC, id LIMIT $2",
    [req.owner, limit]
  );
  res.json(rows.map(({ id, created_at, summary }) => ({ ...summary, id, created_at })));
});
app.post("/api/runs", async (req, res) => {
  const { summary, states } = z.object({ summary: runSchema, states: z.array(stateSchema).min(1).max(600) }).parse(req.body);
  const { rows: [run] } = await db.query(
    "INSERT INTO farm_runs (owner, summary, states) VALUES ($1, $2, $3) RETURNING id",
    [req.owner, JSON.stringify(summary), JSON.stringify(states)]
  );
  res.status(201).json(run);
});
app.get("/api/runs/:id", async (req, res) => {
  const { rows: [row] } = await db.query(
    "SELECT id, created_at, summary, states FROM farm_runs WHERE owner = $1 AND id = $2",
    [req.owner, idSchema.parse(req.params.id)]
  );
  if (!row) return res.status(404).json({ error: "Run not found." });
  res.json({ run: { ...row.summary, id: row.id, created_at: row.created_at }, states: row.states });
});
app.delete("/api/runs/:id", async (req, res) => {
  const result = await db.query("DELETE FROM farm_runs WHERE owner = $1 AND id = $2",
    [req.owner, idSchema.parse(req.params.id)]);
  if (!result.rowCount) return res.status(404).json({ error: "Run not found." });
  res.json({ ok: true });
});

app.get("/api/farm", async (req, res) => {
  const { rows: [crop] } = await db.query(`
    SELECT c.id, c.crop_key, c.start_date,
      COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.day_offset, t.id)
        FROM farm_tasks t WHERE t.cycle_id = c.id), '[]') AS tasks
    FROM farm_cycles c WHERE c.owner = $1 AND c.harvested_at IS NULL
  `, [req.owner]);
  res.json({ crop: crop ?? null, tasks: crop?.tasks ?? [] });
});

const limitAI = rateLimit({ windowMs: 60_000, limit: 5, keyGenerator: req => req.owner,
  standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Try again in a minute." } });

app.post("/api/farm", limitAI, async (req, res) => {
  const { crop_key } = z.object({ crop_key: cropKey }).parse(req.body);
  const active = await db.query("SELECT 1 FROM farm_cycles WHERE owner = $1 AND harvested_at IS NULL", [req.owner]);
  if (active.rowCount) return res.status(409).json({ error: "Finish your current crop cycle first." });
  const tasks = await generateTasks(CROPS[crop_key]);
  // Create the cycle and its tasks in the same statement so retries cannot leave an empty cycle.
  await db.query(`
    WITH cycle AS (INSERT INTO farm_cycles(owner, crop_key) VALUES ($1, $2) RETURNING id, start_date)
    INSERT INTO farm_tasks(cycle_id, day_offset, task_date, title, description)
    SELECT cycle.id, t.day_offset, cycle.start_date + t.day_offset * interval '1 day', t.title, t.description
    FROM cycle CROSS JOIN jsonb_to_recordset($3::jsonb) AS t(day_offset integer, title text, description text)
  `, [req.owner, crop_key, JSON.stringify(tasks)]);
  res.status(201).json({ ok: true });
});
app.patch("/api/farm/tasks/:id", async (req, res) => {
  const { is_completed } = z.object({ is_completed: z.boolean() }).parse(req.body);
  const result = await db.query(`
    UPDATE farm_tasks t SET is_completed = $3 FROM farm_cycles c
    WHERE t.cycle_id = c.id AND c.owner = $1 AND t.id = $2 AND c.harvested_at IS NULL
  `, [req.owner, idSchema.parse(req.params.id), is_completed]);
  if (!result.rowCount) return res.status(404).json({ error: "Task not found." });
  res.json({ ok: true });
});
app.post("/api/farm/:id/harvest", async (req, res) => {
  const result = await db.query(
    "UPDATE farm_cycles SET harvested_at = now() WHERE owner = $1 AND id = $2 AND harvested_at IS NULL",
    [req.owner, idSchema.parse(req.params.id)]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Active crop not found." });
  res.json({ ok: true });
});
app.post("/api/advice", limitAI, async (req, res) => {
  const { crop_key } = z.object({ crop_key: cropKey }).parse(req.body);
  const { rows } = await db.query(
    "SELECT summary FROM farm_runs WHERE owner = $1 ORDER BY created_at DESC LIMIT 20", [req.owner]
  );
  res.json({ recommendation: await advise(CROPS[crop_key], rows.map(row => row.summary)) });
});
app.post("/api/scan", limitAI, async (req, res) => {
  const { image_base64, mime_type } = z.object({
    image_base64: z.string().min(4).max(6_990_508).regex(/^[a-zA-Z0-9+/]+={0,2}$/),
    mime_type: z.enum(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]),
  }).parse(req.body);
  res.json({ diagnosis: await scan(image_base64, mime_type) });
});

app.use((_req, res) => res.status(404).json({ error: "Endpoint not found." }));
app.use((error, _req, res, _next) => {
  if (error instanceof z.ZodError) return res.status(400).json({ error: "Invalid request." });
  if (error.code === "23505") return res.status(409).json({ error: "A crop cycle is already active." });
  if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
  if (error.type === "entity.too.large") return res.status(413).json({ error: "The upload is too large." });
  if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
  console.error("AeroFarm request failed", error.code ?? error.name);
  res.status(500).json({ error: "AeroFarm could not complete this request." });
});

await migrate();
app.listen(Number(process.env.PORT ?? 3001), "0.0.0.0");
