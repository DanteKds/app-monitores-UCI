export type VentilationMode = "VC" | "PC";

export interface VentilatorSettings {
  mode: VentilationMode;
  respiratoryRate: number;
  peep: number;
  inspiratoryTime: number;
  inspiratoryPressure: number;
  tidalVolume: number;
  inspiratoryPause: boolean;
}

export interface PatientProfile {
  compliance: number;
  resistance: number;
  intrinsicPeep: number;
  pattern: string;
}

export interface VentilatorPreset {
  id: string;
  name: string;
  summary: string;
  settings: VentilatorSettings;
  patient: PatientProfile;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface VentilatorMetrics {
  pPeak: number;
  pPlat: number;
  tidalVolumeDelivered: number;
  minuteVentilation: number;
  staticCompliance: number;
  airwayResistance: number;
}

export interface VentilatorWaveform {
  pressure: number[];
  flow: number[];
  volume: number[];
  loopPV: Point2D[];
  loopFV: Point2D[];
  metrics: VentilatorMetrics;
  cycleTime: number;
}
