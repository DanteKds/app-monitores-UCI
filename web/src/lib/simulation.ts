import {
  PatientProfile,
  VentilatorPreset,
  VentilatorSettings,
  VentilatorWaveform,
} from "@/types/ventilator";

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

const DEFAULT_SETTINGS: VentilatorSettings = {
  mode: "VC",
  respiratoryRate: 16,
  peep: 8,
  inspiratoryTime: 1.0,
  inspiratoryPressure: 18,
  tidalVolume: 460,
  inspiratoryPause: false,
};

export const VENTILATOR_PRESETS: VentilatorPreset[] = [
  {
    id: "normal-vc",
    name: "Normal VC",
    summary: "Pulmon sano en control por volumen.",
    settings: { ...DEFAULT_SETTINGS, mode: "VC", respiratoryRate: 14, tidalVolume: 500, peep: 5 },
    patient: { compliance: 0.062, resistance: 9, intrinsicPeep: 0, pattern: "Normal" },
  },
  {
    id: "normal-pc",
    name: "Normal PC",
    summary: "Pulmon sano en control por presion.",
    settings: {
      ...DEFAULT_SETTINGS,
      mode: "PC",
      respiratoryRate: 14,
      peep: 5,
      inspiratoryPressure: 14,
      tidalVolume: 520,
    },
    patient: { compliance: 0.06, resistance: 9, intrinsicPeep: 0, pattern: "Normal" },
  },
  {
    id: "sdra",
    name: "SDRA",
    summary: "Compliance baja y presiones elevadas.",
    settings: { ...DEFAULT_SETTINGS, mode: "VC", respiratoryRate: 20, peep: 12, tidalVolume: 380 },
    patient: { compliance: 0.028, resistance: 12, intrinsicPeep: 0.8, pattern: "SDRA" },
  },
  {
    id: "epoc",
    name: "Obstructivo EPOC",
    summary: "Resistencia alta y vaciado lento.",
    settings: {
      ...DEFAULT_SETTINGS,
      mode: "VC",
      respiratoryRate: 12,
      peep: 7,
      inspiratoryTime: 0.9,
      tidalVolume: 480,
    },
    patient: { compliance: 0.075, resistance: 20, intrinsicPeep: 3, pattern: "EPOC" },
  },
  {
    id: "asma",
    name: "Obstructivo Asma",
    summary: "Obstruccion severa con flujo espiratorio limitado.",
    settings: {
      ...DEFAULT_SETTINGS,
      mode: "VC",
      respiratoryRate: 11,
      peep: 6,
      inspiratoryTime: 0.85,
      tidalVolume: 460,
    },
    patient: { compliance: 0.066, resistance: 26, intrinsicPeep: 4, pattern: "Asma" },
  },
  {
    id: "restrictivo",
    name: "Restrictivo",
    summary: "Pulmon rigido con volumen reducido.",
    settings: { ...DEFAULT_SETTINGS, mode: "VC", respiratoryRate: 18, peep: 8, tidalVolume: 400 },
    patient: { compliance: 0.033, resistance: 11, intrinsicPeep: 0.5, pattern: "Restrictivo" },
  },
  {
    id: "neuromuscular",
    name: "Neuromuscular",
    summary: "Pulmon sano sin esfuerzo respiratorio efectivo.",
    settings: { ...DEFAULT_SETTINGS, mode: "PC", respiratoryRate: 16, peep: 5, inspiratoryPressure: 16 },
    patient: { compliance: 0.058, resistance: 10, intrinsicPeep: 0, pattern: "Neuromuscular" },
  },
];

export const getPresetById = (presetId: string): VentilatorPreset => {
  return VENTILATOR_PRESETS.find((preset) => preset.id === presetId) ?? VENTILATOR_PRESETS[0];
};

export const createPresetState = (presetId: string): {
  settings: VentilatorSettings;
  patient: PatientProfile;
} => {
  const preset = getPresetById(presetId);
  return {
    settings: { ...preset.settings },
    patient: { ...preset.patient },
  };
};

const normalizeSettings = (settings: VentilatorSettings): VentilatorSettings => {
  const respiratoryRate = clamp(settings.respiratoryRate, 8, 35);
  const cycleTime = 60 / respiratoryRate;
  return {
    ...settings,
    respiratoryRate,
    peep: clamp(settings.peep, 0, 20),
    inspiratoryPressure: clamp(settings.inspiratoryPressure, 6, 35),
    tidalVolume: clamp(settings.tidalVolume, 250, 900),
    inspiratoryTime: clamp(settings.inspiratoryTime, 0.45, cycleTime * 0.78),
  };
};

export const buildWaveform = (
  settingsInput: VentilatorSettings,
  patientInput: PatientProfile,
  samples = 280,
): VentilatorWaveform => {
  const settings = normalizeSettings(settingsInput);
  const patient = { ...patientInput };
  const cycleTime = 60 / settings.respiratoryRate;
  const inspirationTime = settings.inspiratoryTime;
  const expirationTime = Math.max(0.35, cycleTime - inspirationTime);
  const dt = cycleTime / samples;

  const pressureSeries: number[] = [];
  const flowSeriesLps: number[] = [];
  const volumeSeriesLiters: number[] = [];
  const loopPV: { x: number; y: number }[] = [];
  const loopFV: { x: number; y: number }[] = [];

  const targetVtLiters = settings.tidalVolume / 1000;
  const activeInspiration = settings.inspiratoryPause ? inspirationTime * 0.82 : inspirationTime;
  const baseVcFlow = targetVtLiters / Math.max(activeInspiration, 0.25);
  const expDecay = clamp(3.2 - patient.resistance * 0.06 + patient.compliance * 14, 1.0, 3.7);
  let volumeLiters = 0;

  for (let i = 0; i < samples; i += 1) {
    const time = i * dt;
    const inInspiration = time < inspirationTime;
    const inspirationPhase = clamp(time / inspirationTime, 0, 1);
    let flowLps = 0;

    if (inInspiration) {
      if (settings.mode === "VC") {
        const taper = 1 - 0.08 * Math.cos(Math.PI * inspirationPhase);
        flowLps = baseVcFlow * taper;
      } else {
        const pressureTarget = settings.peep + settings.inspiratoryPressure;
        const pressureBuild = 1 - Math.exp(-inspirationPhase * 5.6);
        const elasticPressure = settings.peep + volumeLiters / Math.max(patient.compliance, 0.01);
        const drivingPressure = Math.max(0, pressureTarget * pressureBuild - elasticPressure);
        flowLps = clamp((drivingPressure / Math.max(patient.resistance, 4)) * 0.56, 0, 1.8);
      }

      if (settings.inspiratoryPause && inspirationPhase > 0.82) {
        flowLps = 0;
      }
    } else {
      const exhalationPhase = clamp((time - inspirationTime) / expirationTime, 0, 1);
      const intrinsicBoost = patient.intrinsicPeep * (1 - exhalationPhase);
      const recoilPressure = volumeLiters / Math.max(patient.compliance, 0.01);
      const initialExpFlow = -((recoilPressure + intrinsicBoost) / Math.max(patient.resistance, 5)) * 0.85;
      flowLps = initialExpFlow * Math.exp(-exhalationPhase * expDecay);
    }

    volumeLiters = clamp(volumeLiters + flowLps * dt, 0, 2.5);
    const elasticPressure = volumeLiters / Math.max(patient.compliance, 0.01);
    const resistivePressure = flowLps * patient.resistance * 0.44;
    let pressure = settings.peep + elasticPressure + resistivePressure;

    if (settings.mode === "PC" && inInspiration) {
      const pressureTarget = settings.peep + settings.inspiratoryPressure;
      pressure = Math.min(pressureTarget + 3, pressure * 0.35 + pressureTarget * 0.65);
    }

    if (settings.inspiratoryPause && inInspiration && inspirationPhase > 0.82) {
      pressure = settings.peep + elasticPressure;
    }

    if (!inInspiration) {
      pressure = Math.max(settings.peep + patient.intrinsicPeep * 0.15, pressure);
    }

    pressureSeries.push(pressure);
    flowSeriesLps.push(flowLps);
    volumeSeriesLiters.push(volumeLiters);
    loopPV.push({ x: volumeLiters * 1000, y: pressure });
    loopFV.push({ x: volumeLiters * 1000, y: flowLps * 60 });
  }

  const deliveredVolume = Math.max(...volumeSeriesLiters) * 1000;
  const pPeak = Math.max(...pressureSeries);
  const inspIndex = clamp(Math.round((inspirationTime / cycleTime) * (samples - 1)), 0, samples - 1);
  const plateauIndex = settings.inspiratoryPause
    ? clamp(Math.round(inspIndex * 0.92), 0, samples - 1)
    : clamp(Math.round(inspIndex * 0.98), 0, samples - 1);
  const pPlat = settings.inspiratoryPause
    ? pressureSeries[plateauIndex]
    : settings.peep + Math.max(...volumeSeriesLiters) / Math.max(patient.compliance, 0.01);
  const minuteVentilation = (deliveredVolume / 1000) * settings.respiratoryRate;
  const staticCompliance =
    deliveredVolume / Math.max(pPlat - settings.peep, 0.5);
  const peakInspiratoryFlow = Math.max(...flowSeriesLps);
  const airwayResistance =
    peakInspiratoryFlow > 0.05 ? (pPeak - pPlat) / peakInspiratoryFlow : patient.resistance;

  return {
    pressure: pressureSeries,
    flow: flowSeriesLps.map((value) => value * 60),
    volume: volumeSeriesLiters.map((value) => value * 1000),
    loopPV,
    loopFV,
    cycleTime,
    metrics: {
      pPeak,
      pPlat,
      tidalVolumeDelivered: deliveredVolume,
      minuteVentilation,
      staticCompliance,
      airwayResistance,
    },
  };
};
