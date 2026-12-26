import { useState, useCallback } from "react";
import {
  CROPS,
  getCrop,
  getCropKeys,
  DEFAULT_ENVIRONMENT,
  DEFAULT_ECONOMICS,
  EnvironmentConfig,
  EconomicConfig,
  SimulationResult,
  EconomicResult,
  runSimulation,
  evaluateEconomics,
  findBestSetup,
} from "@/lib/simulation";
import * as tf from "@tensorflow/tfjs";
import { buildModel, predictYieldAndStress } from "@/lib/ml/tensorflowEngine";
import { generateEmpiricalData } from "@/lib/ml/training";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface FullResult {
  cropKey: string;
  cropName: string;
  scenarioName: string;
  env: EnvironmentConfig;
  econ: EconomicConfig;
  sim: SimulationResult;
  economics: EconomicResult;
  isML?: boolean;
}

export function useSimulator() {
  const { user } = useAuth();
  const [cropKey, setCropKey] = useState("lettuce");
  const [scenarioName, setScenarioName] = useState("");
  const [env, setEnv] = useState<EnvironmentConfig>({ ...DEFAULT_ENVIRONMENT });
  const [econ, setEcon] = useState<EconomicConfig>({ ...DEFAULT_ECONOMICS });
  const [externalTemp, setExternalTemp] = useState<number | undefined>();
  const [result, setResult] = useState<FullResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [useML, setUseML] = useState(false);
  const [mlEpoch, setMlEpoch] = useState({ current: 0, total: 0 });

  const saveRun = useCallback(
    async (r: FullResult) => {
      if (!user) return { ok: false as const, reason: "not-authenticated" as const };
      const crop = getCrop(r.cropKey)!;

      try {
        const run = await api.save({
          water_ph: r.env.water_ph,
          ec_ms_cm: r.env.ec_ms_cm,
          labour_cost_per_plant_per_day: r.econ.labour_cost_per_plant_per_day,
          nutrient_cost_per_plant_per_day: r.econ.nutrient_cost_per_plant_per_day,
          water_cost_per_litre: r.econ.water_cost_per_litre,
          total_water_litres: r.sim.total_water_litres,
          water_cost: r.economics.water_cost,
          scenario_name: r.scenarioName || "Untitled",
          crop_key: r.cropKey,
          crop_name: crop.name,
          temperature_c: r.env.temperature_c,
          humidity_pct: r.env.humidity_pct,
          light_hours_per_day: r.env.light_hours_per_day,
          light_power_kw: r.env.light_power_kw,
          co2_ppm: r.env.co2_ppm,
          plant_count: r.env.plant_count,
          electricity_price_per_kwh: r.econ.electricity_price_per_kwh,
          labour_cost_per_day: r.econ.labour_cost_per_day,
          nutrient_cost_per_day: r.econ.nutrient_cost_per_day,
          infrastructure_capex: r.econ.infrastructure_capex,
          payback_horizon_years: r.econ.payback_horizon_years,
          cycle_days: r.sim.cycle_days,
          yield_kg: r.sim.yield_kg,
          success_probability: r.sim.success_probability,
          electricity_cost: r.economics.electricity_cost,
          labour_cost: r.economics.labour_cost,
          nutrient_cost: r.economics.nutrient_cost,
          infrastructure_cost_per_cycle: r.economics.infrastructure_cost_per_cycle,
          total_cost: r.economics.total_cost,
          revenue: r.economics.revenue,
          net_profit: r.economics.net_profit,
          roi: r.economics.roi,
          payback_period_years: r.economics.payback_period_years,
        }, r.sim.daily_states);
        return { ok: true as const, runId: run.id };
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not save simulation.");
        return { ok: false as const, reason: "save-failed" as const };
      }
    },
    [user]
  );

  const simulate = useCallback(async () => {
    setLoading(true);
    const crop = getCrop(cropKey);
    if (!crop) {
      toast.error("Invalid crop selected");
      setLoading(false);
      return;
    }

    let sim: SimulationResult;

    if (useML) {
      toast.info("Fetching Real World Empirical Data...");
      const { xs, ys } = generateEmpiricalData(crop);
      const model = buildModel();
      
      toast.info("Training Neural Network...");
      await model.fit(xs, ys, {
        epochs: 50,
        callbacks: {
          onEpochEnd: (epoch) => {
            setMlEpoch({ current: epoch + 1, total: 50 });
          }
        }
      });
      
      const prediction = predictYieldAndStress(model, env);
      
      // Generate physics base for charts, but overwrite the final values with the ML network outputs
      sim = runSimulation(crop, env);
      sim.yield_kg = prediction.predictedYield;
      if (sim.daily_states.length > 0) {
        sim.daily_states[sim.daily_states.length - 1].stress_factor = prediction.predictedStress;
      }
      
      tf.dispose([xs, ys]);
      model.dispose();
      
      setMlEpoch({ current: 0, total: 0 });
      toast.success("ML Engine Training Complete!");
    } else {
      sim = runSimulation(crop, env);
    }

    const economics = evaluateEconomics(sim.yield_kg, sim.cycle_days, crop, env, econ, sim.total_water_litres, externalTemp);

    const fullResult: FullResult = {
      cropKey,
      cropName: crop.name,
      scenarioName: scenarioName || `${crop.name} simulation`,
      env: { ...env },
      econ: { ...econ },
      sim,
      economics,
      isML: useML
    };

    setResult(fullResult);
    const saveResult = await saveRun(fullResult);
    if (saveResult.ok) toast.success("Simulation saved!");
    else if (saveResult.reason === "not-authenticated") {
      toast.info("Simulation complete (not saved — please log in)");
    } else {
      toast.error("Simulation completed but could not be saved");
    }
    setLoading(false);
  }, [cropKey, env, econ, externalTemp, scenarioName, saveRun, useML]);

  const recommend = useCallback(async () => {
    setLoading(true);
    const crop = getCrop(cropKey);
    if (!crop) {
      toast.error("Invalid crop selected");
      setLoading(false);
      return;
    }

    const best = findBestSetup(crop, econ);
    const newScenario = `Recommended setup (${crop.name})`;

    // Update form with recommended values
    setEnv(best.bestEnv);
    setScenarioName(newScenario);

    const fullResult: FullResult = {
      cropKey,
      cropName: crop.name,
      scenarioName: newScenario,
      env: best.bestEnv,
      econ: { ...econ },
      sim: best.simResult,
      economics: best.econResult,
    };

    setResult(fullResult);
    const saveResult = await saveRun(fullResult);
    if (saveResult.ok) toast.success("Best setup found and saved!");
    else if (saveResult.reason === "not-authenticated") {
      toast.info("Recommendation complete (not saved — please log in)");
    } else {
      toast.error("Recommendation completed but could not be saved");
    }
    setLoading(false);
  }, [cropKey, econ, saveRun]);

  const loadRun = useCallback(
    async (runId: string) => {
      const data = await api.run(runId).catch(error => {
        toast.error(error instanceof Error ? error.message : "Could not load the run.");
        return null;
      });
      if (!data) return;
      const { run, states } = data;

      const crop = getCrop(run.crop_key);
      if (!crop) return;

      const loadedEnv: EnvironmentConfig = {
        temperature_c: run.temperature_c,
        humidity_pct: run.humidity_pct,
        light_hours_per_day: run.light_hours_per_day,
        light_power_kw: run.light_power_kw,
        co2_ppm: run.co2_ppm,
        plant_count: run.plant_count,
        water_ph: run.water_ph,
        ec_ms_cm: run.ec_ms_cm,
      };

      const loadedEcon: EconomicConfig = {
        electricity_price_per_kwh: run.electricity_price_per_kwh,
        labour_cost_per_day: run.labour_cost_per_day,
        labour_cost_per_plant_per_day: run.labour_cost_per_plant_per_day,
        nutrient_cost_per_day: run.nutrient_cost_per_day,
        nutrient_cost_per_plant_per_day: run.nutrient_cost_per_plant_per_day,
        infrastructure_capex: run.infrastructure_capex,
        payback_horizon_years: run.payback_horizon_years,
        water_cost_per_litre: run.water_cost_per_litre,
      };

      setCropKey(run.crop_key);
      setScenarioName(run.scenario_name);
      setEnv(loadedEnv);
      setEcon(loadedEcon);

      setResult({
        cropKey: run.crop_key,
        cropName: run.crop_name,
        scenarioName: run.scenario_name,
        env: loadedEnv,
        econ: loadedEcon,
        sim: {
          daily_states: states,
          yield_kg: run.yield_kg,
          success_probability: run.success_probability,
          cycle_days: run.cycle_days,
          total_water_litres: run.total_water_litres,
        },
        economics: {
          electricity_cost: run.electricity_cost,
          labour_cost: run.labour_cost,
          nutrient_cost: run.nutrient_cost,
          water_cost: run.water_cost,
          infrastructure_cost_per_cycle: run.infrastructure_cost_per_cycle,
          total_cost: run.total_cost,
          revenue: run.revenue,
          net_profit: run.net_profit,
          roi: run.roi,
          payback_period_years: run.payback_period_years,
          cost_per_kg: run.total_cost / Math.max(run.yield_kg, 0.001),
          profit_per_kg: run.net_profit / Math.max(run.yield_kg, 0.001),
        },
      });

      toast.info(`Loaded: ${run.scenario_name}`);
    },
    []
  );

  return {
    cropKey, setCropKey,
    scenarioName, setScenarioName,
    env, setEnv,
    econ,
    setEcon,
    externalTemp,
    setExternalTemp,
    result,
    loading,
    simulate,
    recommend,
    loadRun,
    useML,
    setUseML,
    mlEpoch,
  };
}
