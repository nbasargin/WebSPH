import { ConstLinearGround } from '../original/simulation/ground/const-linear-ground';
import { DynamicDoubleSineGround } from '../original/simulation/ground/dynamic-double-sine-ground';
import { DynamicLinearGround } from '../original/simulation/ground/dynamic-linear-ground';
import { GroundProfile } from '../original/simulation/ground/ground-profile';
import {
  BoundaryType,
  Bounds,
  IntegratorType,
  ParticleDistribution,
  SimulationOptions,
  TimeSteppingMode,
} from '../original/simulation/simulation-options';

export type GroundType = 'flat' | 'slope' | 'tilting' | 'waves';
export type PresetId =
  'wet-dam-break' | 'dry-dam-break' | 'collapsing-column' | 'slope' | 'tilting-ground' | 'fluid-separation' | 'custom';

/** Complete configuration of a simulation in the new UI: start configuration and runtime settings. */
export interface SimConfig {
  preset: PresetId;
  // start configuration (fixed once the simulation exists)
  particles: number;
  distribution: ParticleDistribution;
  ground: GroundType;
  // runtime settings
  boundary: BoundaryType;
  h: number;
  integrator: IntegratorType;
  timeStepping: TimeSteppingMode;
  dt: number;
  /** upper limit for the time step, 0 = none */
  dtLimit: number;
  /** stop time, 0 = none */
  maxTime: number;
}

export interface Preset {
  id: PresetId;
  title: string;
  description: string;
  bounds: Bounds;
  fluidVolume: number;
  config: SimConfig;
}

const grounds: Record<GroundType, () => GroundProfile> = {
  flat: () => new ConstLinearGround(0, 0),
  slope: () => new ConstLinearGround(0.07, -0.4),
  tilting: () => new DynamicLinearGround(0, 0.15, 3),
  waves: () => new DynamicDoubleSineGround(),
};

/** Fluid volume when a different initial distribution than the preset's is chosen. */
const fluidVolumes: Record<ParticleDistribution, number> = {
  uniform: 3,
  'dam-break-wet': 4.5,
  'dam-break-dry': 3.5,
  'water-column': 2,
};

const defaults: Omit<SimConfig, 'preset'> = {
  particles: 750,
  distribution: 'dam-break-wet',
  ground: 'flat',
  boundary: 'solid',
  h: 0.03,
  integrator: 'heun-fast',
  timeStepping: 'dyn-stable',
  dt: 0.001,
  dtLimit: 0,
  maxTime: 0,
};

/**
 * Presets of the new UI. Values follow the thesis scenarios (src/sph/original/scenarios), which stay unchanged
 * for the thesis UI and the reference tests; differences: fluid separation uses h = 0.05 (thesis: 0.025).
 * The first preset is the default.
 */
export const presets: Preset[] = [
  {
    id: 'wet-dam-break',
    fluidVolume: 4.5,
    title: 'Wet dam break',
    description: 'A dam breaks with water on both sides – the classic test case.',
    bounds: { xMin: -2.5, xMax: 3.5, yMin: -0.3, yMax: 1.1924 },
    config: { ...defaults, preset: 'wet-dam-break' },
  },
  {
    id: 'dry-dam-break',
    fluidVolume: 3.5,
    title: 'Dry dam break',
    description: 'A dam breaks onto dry ground. Stops at 0.5 s, before particles get too fast.',
    bounds: { xMin: -3, xMax: 3, yMin: -0.3, yMax: 1.1924 },
    config: { ...defaults, preset: 'dry-dam-break', distribution: 'dam-break-dry', h: 0.1, maxTime: 0.5 },
  },
  {
    id: 'collapsing-column',
    fluidVolume: 2,
    title: 'Collapsing column',
    description: 'A water column collapses into two waves that wrap around the cyclic boundary.',
    bounds: { xMin: -1, xMax: 5, yMin: -0.3, yMax: 1.1924 },
    config: {
      ...defaults,
      preset: 'collapsing-column',
      distribution: 'water-column',
      boundary: 'cyclic',
      h: 0.025,
      timeStepping: 'fixed',
      dt: 0.0065,
    },
  },
  {
    id: 'slope',
    fluidVolume: 3,
    title: 'Slope',
    description: 'Water flows down a constant slope and settles.',
    bounds: { xMin: 0, xMax: 6, yMin: -0.4, yMax: 1.0924 },
    config: {
      ...defaults,
      preset: 'slope',
      particles: 500,
      distribution: 'uniform',
      ground: 'slope',
      h: 0.05,
      timeStepping: 'dyn-fast',
    },
  },
  {
    id: 'tilting-ground',
    fluidVolume: 3,
    title: 'Tilting ground',
    description: 'The ground tilts back and forth and the water sloshes.',
    bounds: { xMin: -3, xMax: 3, yMin: -0.4, yMax: 1.0924 },
    config: {
      ...defaults,
      preset: 'tilting-ground',
      particles: 500,
      distribution: 'uniform',
      ground: 'tilting',
      h: 0.025,
      timeStepping: 'dyn-fast',
    },
  },
  {
    id: 'fluid-separation',
    fluidVolume: 2.5,
    title: 'Fluid separation',
    description: 'Moving ground waves split the water into pools and merge them again.',
    bounds: { xMin: 0, xMax: 6, yMin: -0.1, yMax: 1.3924 },
    config: {
      ...defaults,
      preset: 'fluid-separation',
      particles: 500,
      distribution: 'uniform',
      ground: 'waves',
      h: 0.05,
      timeStepping: 'dyn-fast',
      dtLimit: 0.008,
    },
  },
  {
    id: 'custom',
    fluidVolume: 4.5,
    title: 'Custom',
    description: 'Choose particles, initial water, ground and boundary yourself.',
    // the dam break distributions assume the dam at x = 0.5; y range fits all ground types
    bounds: { xMin: -2.5, xMax: 3.5, yMin: -0.6, yMax: 1.4 },
    config: { ...defaults, preset: 'custom' },
  },
];

export function getPreset(id: PresetId): Preset {
  return presets.find((p) => p.id === id)!;
}

/** Options to create a simulation from a configuration. */
export function simulationOptions(config: SimConfig): SimulationOptions {
  const preset = getPreset(config.preset);
  return {
    integratorType: config.integrator,
    boundaryType: config.boundary,
    bounds: { ...preset.bounds },
    ground: grounds[config.ground](),
    smoothingLength: config.h,
    particleNumber: config.particles,
    particleDistribution: config.distribution,
    fixedTimeStep: config.dt,
    timeSteppingMode: config.timeStepping,
    timeStepLimit: config.dtLimit > 0 ? config.dtLimit : -1,
    timeStart: 0,
    timeMax: config.maxTime > 0 ? config.maxTime : -1,
    fluidVolume:
      config.distribution === preset.config.distribution ? preset.fluidVolume : fluidVolumes[config.distribution],
  };
}
