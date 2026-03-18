"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { VENTILATOR_PRESETS, buildWaveform, createPresetState, getPresetById } from "@/lib/simulation";
import { VentilationMode, VentilatorSettings } from "@/types/ventilator";
import styles from "./TeacherMonitor.module.css";

const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
  ctx.strokeStyle = "rgba(60, 98, 112, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += width / 8) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += height / 4) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
};

const setupCanvas = (canvas: HTMLCanvasElement) => {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.max(1, Math.floor(rect.width * dpr));
  const pixelHeight = Math.max(1, Math.floor(rect.height * dpr));

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
};

const drawWave = (
  canvas: HTMLCanvasElement | null,
  values: number[],
  minValue: number,
  maxValue: number,
  color: string,
  offset: number,
) => {
  if (!canvas || values.length === 0) {
    return;
  }

  const scoped = setupCanvas(canvas);
  if (!scoped) {
    return;
  }

  const { ctx, width, height } = scoped;
  ctx.fillStyle = "#030d13";
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, width, height);

  const span = Math.max(0.01, maxValue - minValue);
  const sampleCount = values.length;
  ctx.strokeStyle = "rgba(117, 176, 196, 0.4)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();

  for (let x = 0; x <= width; x += 1) {
    const sampleIndex = Math.floor((x / width) * (sampleCount - 1));
    const value = values[sampleIndex];
    const normalized = (value - minValue) / span;
    const y = height - normalized * height;
    if (x === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  const trailSamples = Math.max(24, Math.floor(sampleCount * 0.55));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();

  for (let i = 0; i <= trailSamples; i += 1) {
    const sampleIndex = (offset - trailSamples + i + sampleCount) % sampleCount;
    const value = values[sampleIndex];
    const normalized = (value - minValue) / span;
    const x = (i / trailSamples) * width;
    const y = height - normalized * height;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  const cursorValue = values[offset];
  const cursorY = height - ((cursorValue - minValue) / span) * height;
  ctx.strokeStyle = "rgba(190, 242, 255, 0.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width - 2, 0);
  ctx.lineTo(width - 2, height);
  ctx.stroke();

  ctx.fillStyle = "#e9fbff";
  ctx.beginPath();
  ctx.arc(width - 2, cursorY, 2.8, 0, Math.PI * 2);
  ctx.fill();
};

const drawLoop = (
  canvas: HTMLCanvasElement | null,
  points: { x: number; y: number }[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  color: string,
  cursorIndex: number,
) => {
  if (!canvas || points.length === 0) {
    return;
  }

  const scoped = setupCanvas(canvas);
  if (!scoped) {
    return;
  }

  const { ctx, width, height } = scoped;
  ctx.fillStyle = "#030d13";
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, width, height);

  const spanX = Math.max(0.01, xMax - xMin);
  const spanY = Math.max(0.01, yMax - yMin);

  ctx.strokeStyle = "rgba(117, 176, 196, 0.4)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();

  points.forEach((point, index) => {
    const x = ((point.x - xMin) / spanX) * width;
    const y = height - ((point.y - yMin) / spanY) * height;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();

  const safeCursor = cursorIndex % points.length;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();

  for (let index = 0; index <= safeCursor; index += 1) {
    const point = points[index];
    const x = ((point.x - xMin) / spanX) * width;
    const y = height - ((point.y - yMin) / spanY) * height;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  const pointer = points[safeCursor];
  const pointerX = ((pointer.x - xMin) / spanX) * width;
  const pointerY = height - ((pointer.y - yMin) / spanY) * height;
  ctx.fillStyle = "#ebfbff";
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 3, 0, Math.PI * 2);
  ctx.fill();
};

type SliderControlProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
};

const SliderControl = ({ label, value, min, max, step, unit, onChange }: SliderControlProps) => {
  return (
    <label className={styles.sliderRow}>
      <span className={styles.sliderTop}>
        <span>{label}</span>
        <span className={styles.sliderValue}>
          {value}
          {unit}
        </span>
      </span>
      <input
        className={styles.sliderInput}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
};

const updateSettings = (
  updater: (current: VentilatorSettings) => VentilatorSettings,
  setter: React.Dispatch<React.SetStateAction<VentilatorSettings>>,
) => {
  setter((previous) => updater(previous));
};

export const TeacherMonitor = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const pressureCanvasRef = useRef<HTMLCanvasElement>(null);
  const flowCanvasRef = useRef<HTMLCanvasElement>(null);
  const volumeCanvasRef = useRef<HTMLCanvasElement>(null);
  const pvCanvasRef = useRef<HTMLCanvasElement>(null);
  const fvCanvasRef = useRef<HTMLCanvasElement>(null);

  const [selectedPresetId, setSelectedPresetId] = useState("normal-vc");
  const initialPreset = useMemo(() => createPresetState("normal-vc"), []);
  const [settings, setSettings] = useState<VentilatorSettings>(initialPreset.settings);
  const [patient, setPatient] = useState(initialPreset.patient);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activePreset = useMemo(() => getPresetById(selectedPresetId), [selectedPresetId]);
  const waveform = useMemo(() => buildWaveform(settings, patient), [settings, patient]);

  const ranges = useMemo(() => {
    const maxPressure = Math.max(40, waveform.metrics.pPeak * 1.2);
    const maxFlow = Math.max(45, ...waveform.flow.map((value) => Math.abs(value))) * 1.2;
    const maxVolume = Math.max(700, waveform.metrics.tidalVolumeDelivered * 1.25);
    return {
      pressure: { min: 0, max: maxPressure },
      flow: { min: -maxFlow, max: maxFlow },
      volume: { min: 0, max: maxVolume },
    };
  }, [waveform]);

  useEffect(() => {
    const sampleCount = waveform.pressure.length;
    if (sampleCount === 0) {
      return;
    }

    let phase = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsedAccumulator = 0;
    const fps = 32;
    const frameIntervalMs = 1000 / fps;
    const samplesPerSecond = sampleCount / Math.max(waveform.cycleTime, 1);

    const renderFrame = (cursor: number) => {
      drawWave(
        pressureCanvasRef.current,
        waveform.pressure,
        ranges.pressure.min,
        ranges.pressure.max,
        "#53f3b7",
        cursor,
      );
      drawWave(flowCanvasRef.current, waveform.flow, ranges.flow.min, ranges.flow.max, "#53d0ff", cursor);
      drawWave(
        volumeCanvasRef.current,
        waveform.volume,
        ranges.volume.min,
        ranges.volume.max,
        "#f9ce7a",
        cursor,
      );
      drawLoop(
        pvCanvasRef.current,
        waveform.loopPV,
        ranges.volume.min,
        ranges.volume.max,
        ranges.pressure.min,
        ranges.pressure.max,
        "#7af7bc",
        cursor,
      );
      drawLoop(
        fvCanvasRef.current,
        waveform.loopFV,
        ranges.volume.min,
        ranges.volume.max,
        ranges.flow.min,
        ranges.flow.max,
        "#66dcff",
        cursor,
      );
    };

    const loop = (now: number) => {
      const deltaMs = now - lastTime;
      lastTime = now;
      elapsedAccumulator += deltaMs;

      if (elapsedAccumulator >= frameIntervalMs) {
        const deltaSeconds = elapsedAccumulator / 1000;
        elapsedAccumulator = 0;
        phase = (phase + deltaSeconds * samplesPerSecond) % sampleCount;
        renderFrame(Math.floor(phase));
      }

      rafId = window.requestAnimationFrame(loop);
    };

    renderFrame(0);
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [ranges, waveform]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    onFullscreenChange();
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const applyPreset = (presetId: string) => {
    const preset = createPresetState(presetId);
    setSelectedPresetId(presetId);
    setSettings(preset.settings);
    setPatient(preset.patient);
  };

  const changeMode = (mode: VentilationMode) => {
    updateSettings((current) => ({ ...current, mode }), setSettings);
  };

  const toggleFullscreen = async () => {
    const pageNode = pageRef.current;
    if (!pageNode) {
      return;
    }

    try {
      if (!document.fullscreenElement) {
        await pageNode.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Some browsers may block fullscreen if not triggered directly by user gesture.
    }
  };

  const metricItems = [
    { label: "Ppeak", value: `${waveform.metrics.pPeak.toFixed(1)} cmH2O` },
    { label: "Pplat", value: `${waveform.metrics.pPlat.toFixed(1)} cmH2O` },
    { label: "VT espirado", value: `${Math.round(waveform.metrics.tidalVolumeDelivered)} mL` },
    { label: "VM", value: `${waveform.metrics.minuteVentilation.toFixed(2)} L/min` },
    { label: "Cstat", value: `${waveform.metrics.staticCompliance.toFixed(1)} mL/cmH2O` },
    { label: "Raw", value: `${waveform.metrics.airwayResistance.toFixed(1)} cmH2O/L/s` },
    { label: "PEEP", value: `${settings.peep} cmH2O` },
    { label: "FR", value: `${settings.respiratoryRate} rpm` },
  ];

  return (
    <div className={styles.page} ref={pageRef}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <h1 className={styles.title}>Simulador Docente de Ventilador - Vista Profesor</h1>
            <p className={styles.subtitle}>Prototipo local v0.1 | monitor esquematico para clase UCI</p>
          </div>
          <div className={styles.headerActions}>
            <div className={styles.statusPills}>
              <span className={styles.pill}>Sesion: Demo</span>
              <span className={styles.pill}>Modo: {settings.mode}</span>
              <span className={styles.pill}>Estado: En Vivo</span>
            </div>
            <button type="button" className={styles.fullscreenButton} onClick={toggleFullscreen}>
              {isFullscreen ? "Salir pantalla completa" : "Pantalla completa"}
            </button>
          </div>
        </header>

        <div className={styles.layout}>
          <section className={styles.monitor}>
            <div className={styles.metricGrid}>
              {metricItems.map((item) => (
                <article key={item.label} className={styles.metricCard}>
                  <p className={styles.metricLabel}>{item.label}</p>
                  <p className={styles.metricValue}>{item.value}</p>
                </article>
              ))}
            </div>

            <div className={styles.waveStack}>
              <article className={styles.panel}>
                <header className={styles.panelHeader}>
                  <p className={styles.panelTitle}>Presion-tiempo</p>
                  <p className={styles.panelUnit}>cmH2O</p>
                </header>
                <canvas ref={pressureCanvasRef} className={styles.panelCanvas} />
              </article>

              <article className={styles.panel}>
                <header className={styles.panelHeader}>
                  <p className={styles.panelTitle}>Flujo-tiempo</p>
                  <p className={styles.panelUnit}>L/min</p>
                </header>
                <canvas ref={flowCanvasRef} className={styles.panelCanvas} />
              </article>

              <article className={styles.panel}>
                <header className={styles.panelHeader}>
                  <p className={styles.panelTitle}>Volumen-tiempo</p>
                  <p className={styles.panelUnit}>mL</p>
                </header>
                <canvas ref={volumeCanvasRef} className={styles.panelCanvas} />
              </article>
            </div>

            <div className={styles.loopRow}>
              <article className={styles.panel}>
                <header className={styles.panelHeader}>
                  <p className={styles.panelTitle}>Loop Presion-Volumen</p>
                  <p className={styles.panelUnit}>cmH2O / mL</p>
                </header>
                <canvas ref={pvCanvasRef} className={styles.panelCanvas} />
              </article>

              <article className={styles.panel}>
                <header className={styles.panelHeader}>
                  <p className={styles.panelTitle}>Loop Flujo-Volumen</p>
                  <p className={styles.panelUnit}>L/min / mL</p>
                </header>
                <canvas ref={fvCanvasRef} className={styles.panelCanvas} />
              </article>
            </div>
          </section>

          <aside className={styles.controls}>
            <div className={styles.controlsHeader}>
              <h2 className={styles.controlsTitle}>Panel de Control</h2>
              <span className={styles.patientTag}>{patient.pattern}</span>
            </div>

            <section className={styles.controlBlock}>
              <label className={styles.controlLabel} htmlFor="preset-select">
                Preset Clinico
              </label>
              <select
                id="preset-select"
                className={styles.presetSelect}
                value={selectedPresetId}
                onChange={(event) => applyPreset(event.target.value)}
              >
                {VENTILATOR_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <p className={styles.presetSummary}>{activePreset.summary}</p>
            </section>

            <section className={styles.controlBlock}>
              <p className={styles.controlLabel}>Modo Ventilatorio</p>
              <div className={styles.modeButtons}>
                <button
                  type="button"
                  className={`${styles.modeButton} ${settings.mode === "VC" ? styles.modeButtonActive : ""}`}
                  onClick={() => changeMode("VC")}
                >
                  Control por Volumen
                </button>
                <button
                  type="button"
                  className={`${styles.modeButton} ${settings.mode === "PC" ? styles.modeButtonActive : ""}`}
                  onClick={() => changeMode("PC")}
                >
                  Control por Presion
                </button>
              </div>
            </section>

            <section className={styles.controlBlock}>
              <SliderControl
                label="Frecuencia Respiratoria"
                value={settings.respiratoryRate}
                min={8}
                max={35}
                step={1}
                unit=" rpm"
                onChange={(value) =>
                  updateSettings((current) => ({ ...current, respiratoryRate: value }), setSettings)
                }
              />
              <SliderControl
                label="PEEP"
                value={settings.peep}
                min={0}
                max={20}
                step={1}
                unit=" cmH2O"
                onChange={(value) => updateSettings((current) => ({ ...current, peep: value }), setSettings)}
              />
              <SliderControl
                label="Tiempo Inspiratorio"
                value={settings.inspiratoryTime}
                min={0.5}
                max={2}
                step={0.1}
                unit=" s"
                onChange={(value) =>
                  updateSettings((current) => ({ ...current, inspiratoryTime: value }), setSettings)
                }
              />
              <SliderControl
                label="Volumen Corriente Objetivo"
                value={settings.tidalVolume}
                min={250}
                max={900}
                step={10}
                unit=" mL"
                onChange={(value) =>
                  updateSettings((current) => ({ ...current, tidalVolume: value }), setSettings)
                }
              />
              <SliderControl
                label="Presion Inspiratoria"
                value={settings.inspiratoryPressure}
                min={6}
                max={35}
                step={1}
                unit=" cmH2O"
                onChange={(value) =>
                  updateSettings((current) => ({ ...current, inspiratoryPressure: value }), setSettings)
                }
              />
            </section>

            <section className={styles.footerButtons}>
              <button
                type="button"
                className={`${styles.actionButton} ${settings.inspiratoryPause ? styles.pauseOn : ""}`}
                onClick={() =>
                  updateSettings(
                    (current) => ({ ...current, inspiratoryPause: !current.inspiratoryPause }),
                    setSettings,
                  )
                }
              >
                {settings.inspiratoryPause ? "Pausa inspiratoria: ON" : "Pausa inspiratoria: OFF"}
              </button>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => applyPreset(selectedPresetId)}
              >
                Reiniciar preset
              </button>
            </section>

            <p className={styles.hint}>
              La simulacion de esta primera pantalla es docente y simplificada. Refleja tendencias clinicas para clase y
              no reemplaza decision clinica real.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
};
