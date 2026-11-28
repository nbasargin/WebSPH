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
  /** simulation time shown on the scenario card (public/thumbnails/<id>.webp, see tools/thumbnails); none for custom */
  thumbnailTime?: number;
  /** x position the thumbnail is centered on (default: domain center), as far as the domain allows */
  thumbnailCenter?: number;
  config: SimConfig;
}

/**
 * Domain height of every preset and custom simulation: same canvas size everywhere. Higher than in the thesis
 * scenarios (1.4924) – more room above the water; the y range only affects the display, not the simulation.
 */
export const DOMAIN_HEIGHT = 1.7;

/** Domain with the common height above yMin. */
function domain(xMin: number, xMax: number, yMin: number): Bounds {
  return { xMin, xMax, yMin, yMax: yMin + DOMAIN_HEIGHT };
}

/** Lower domain bound per ground type for custom simulations (like the presets with that ground). */
const customYMin: Record<GroundType, number> = { flat: -0.3, slope: -0.6, tilting: -0.55, waves: -0.1 };

function customBounds(ground: GroundType): Bounds {
  return domain(-2.5, 3.5, customYMin[ground]);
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
 * for the thesis UI and the reference tests; differences: fluid separation uses h = 0.05 (thesis: 0.025),
 * all domains are higher (DOMAIN_HEIGHT).
 * The first preset is the default.
 */
export const presets: Preset[] = [
  {
    id: 'wet-dam-break',
    thumbnailTime: 0,
    fluidVolume: 4.5,
    title: 'Wet dam break',
    description: 'A dam breaks with water on both sides – the classic test case.',
    bounds: domain(-2.5, 3.5, -0.3),
    config: { ...defaults, preset: 'wet-dam-break' },
  },
  {
    id: 'dry-dam-break',
    thumbnailTime: 0,
    fluidVolume: 3.5,
    title: 'Dry dam break',
    description: 'A dam breaks onto dry ground. Stops at 0.5 s, before particles get too fast.',
    bounds: domain(-3, 3, -0.3),
    config: { ...defaults, preset: 'dry-dam-break', distribution: 'dam-break-dry', h: 0.1, maxTime: 0.5 },
  },
  {
    id: 'collapsing-column',
    thumbnailTime: 0,
    thumbnailCenter: 0.5,
    fluidVolume: 2,
    title: 'Collapsing column',
    description: 'A water column collapses into two waves that wrap around the cyclic boundary.',
    bounds: domain(-1, 5, -0.3),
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
    thumbnailTime: 7.5,
    fluidVolume: 3,
    title: 'Slope',
    description: 'Water flows down a constant slope and settles.',
    bounds: domain(0, 6, -0.4),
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
    thumbnailTime: 3.5,
    fluidVolume: 3,
    title: 'Tilting ground',
    description: 'The ground tilts back and forth and the water sloshes.',
    bounds: domain(-3, 3, -0.4),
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
    thumbnailTime: 5,
    fluidVolume: 2.5,
    title: 'Fluid separation',
    description: 'Moving ground waves split the water into pools and merge them again.',
    bounds: domain(0, 6, -0.1),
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
    // the dam break distributions assume the dam at x = 0.5; y range depends on the ground, see customBounds
    bounds: customBounds('flat'),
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
    bounds: config.preset === 'custom' ? customBounds(config.ground) : { ...preset.bounds },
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

/** Settings that can be changed while the simulation exists (the start configuration needs a new simulation). */
export type RuntimeSetting = 'boundary' | 'h' | 'integrator' | 'timeStepping' | 'dt' | 'dtLimit' | 'maxTime';

/** Change of one runtime setting, e.g. { key: 'h', value: 0.05 }. */
export type SettingChange = { [K in RuntimeSetting]: { key: K; value: SimConfig[K] } }[RuntimeSetting];

export function applyChange(config: SimConfig, change: SettingChange): SimConfig {
  return { ...config, [change.key]: change.value };
}
