import {
  BoundaryType,
  IntegratorType,
  ParticleDistribution,
  TimeSteppingMode,
} from '../original/simulation/simulation-options';
import { getPreset, GroundType, SimConfig } from './presets';

/** Display names of the setting values (order = order in the UI). */
export const integratorLabels: Record<IntegratorType, string> = {
  euler: 'Euler',
  'heun-naive': 'Heun (naive)',
  'heun-std': 'Heun (standard)',
  'heun-fast': 'Heun (fast)',
};

export const timeSteppingLabels: Record<TimeSteppingMode, string> = {
  fixed: 'Fixed',
  'dyn-stable': 'Stable',
  'dyn-fast': 'Fast',
};

export const distributionLabels: Record<ParticleDistribution, string> = {
  uniform: 'Uniform',
  'dam-break-wet': 'Dam break (wet)',
  'dam-break-dry': 'Dam break (dry)',
  'water-column': 'Water column',
};

export const groundLabels: Record<GroundType, string> = {
  flat: 'Flat',
  slope: 'Constant slope',
  tilting: 'Tilting',
  waves: 'Moving waves',
};

export const boundaryLabels: Record<BoundaryType, string> = {
  solid: 'Solid',
  cyclic: 'Cyclic',
};

/** Options for selects and toggles: [value, label] in UI order. */
export function options<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

/** Scenario description: preset text, or a generic text for custom simulations. */
export function describe(config: SimConfig): string {
  return config.preset === 'custom' ? 'A custom simulation.' : getPreset(config.preset).description;
}

const seconds = (v: number) => (v > 0 ? `${v} s` : 'none');

/** Initial conditions as text, e.g. 'initial boundary: cyclic' (runtime settings may have changed since). */
const initialTexts: { [K in keyof Omit<SimConfig, 'preset'>]: (v: SimConfig[K]) => string } = {
  particles: (v) => `${v} particles`,
  distribution: (v) => `initial water: ${distributionLabels[v].toLowerCase()}`,
  ground: (v) => `ground: ${groundLabels[v].toLowerCase()}`,
  boundary: (v) => `initial boundary: ${boundaryLabels[v].toLowerCase()}`,
  h: (v) => `initial smoothing length: ${v}`,
  integrator: (v) => `initial integrator: ${integratorLabels[v]}`,
  timeStepping: (v) => `initial time step: ${timeSteppingLabels[v].toLowerCase()}`,
  dt: (v) => `initial fixed time step: ${v} s`,
  dtLimit: (v) => `initial time step limit: ${seconds(v)}`,
  maxTime: (v) => `initial stop time: ${seconds(v)}`,
};

/** Start configuration of custom simulations, always listed. */
const customStartKeys: (keyof SimConfig)[] = ['particles', 'distribution', 'ground', 'boundary'];

/**
 * Initial conditions of a simulation (configuration at its start or last reset) that differ from its preset,
 * e.g. from a link or the custom builder. Custom simulations always list their start configuration.
 * Undefined if nothing differs.
 */
export function initialConditions(start: SimConfig): string | undefined {
  const base = getPreset(start.preset).config;
  const custom = start.preset === 'custom';
  const keys = (Object.keys(initialTexts) as (keyof typeof initialTexts)[]).filter(
    (key) => start[key] !== base[key] || (custom && customStartKeys.includes(key)),
  );
  if (keys.length === 0) return undefined;
  const texts = keys.map((key) => (initialTexts[key] as (v: unknown) => string)(start[key]));
  return `${custom ? 'Initial conditions' : 'Modified initial conditions'}: ${texts.join(', ')}.`;
}
