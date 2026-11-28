import {
  BoundaryType,
  IntegratorType,
  ParticleDistribution,
  TimeSteppingMode,
} from '../original/simulation/simulation-options';
import { getPreset, GroundType, presets, SimConfig } from './presets';

/**
 * URL parameters (kebab-case): ?scenario=<preset> plus parameters overriding the preset,
 * e.g. ?scenario=wet-dam-break&particles=2000. Values are the same as in the code.
 * The URL is read once on load; links contain only settings that differ from the preset.
 */

/** O(N²) simulation: larger numbers would freeze the page. */
export const MAX_PARTICLES = 5000;

const integrators: IntegratorType[] = ['euler', 'heun-naive', 'heun-std', 'heun-fast'];
const timeSteppings: TimeSteppingMode[] = ['fixed', 'dyn-stable', 'dyn-fast'];
const distributions: ParticleDistribution[] = ['uniform', 'dam-break-wet', 'dam-break-dry', 'water-column'];
const groundTypes: GroundType[] = ['flat', 'slope', 'tilting', 'waves'];
const boundaries: BoundaryType[] = ['solid', 'cyclic'];

type Param =
  | { key: keyof SimConfig; name: string; values: readonly string[] }
  | { key: keyof SimConfig; name: string; valid: (v: number) => boolean };

/** Order of the parameters in generated links. */
const params: Param[] = [
  { key: 'particles', name: 'particles', valid: (v) => Number.isInteger(v) && v >= 1 && v <= MAX_PARTICLES },
  { key: 'distribution', name: 'distribution', values: distributions },
  { key: 'ground', name: 'ground', values: groundTypes },
  { key: 'boundary', name: 'boundary', values: boundaries },
  { key: 'h', name: 'h', valid: (v) => v > 0 },
  { key: 'integrator', name: 'integrator', values: integrators },
  { key: 'timeStepping', name: 'time-stepping', values: timeSteppings },
  { key: 'dt', name: 'dt', valid: (v) => v > 0 },
  { key: 'dtLimit', name: 'dt-limit', valid: (v) => v >= 0 },
  { key: 'maxTime', name: 'max-time', valid: (v) => v >= 0 },
];

export interface UrlConfig {
  config: SimConfig;
  /** true if the URL selects a valid preset */
  selected: boolean;
  /** names of invalid or unknown parameters */
  ignored: string[];
}

/** Configuration from URL parameters: preset (default: first) with valid overrides applied. */
export function configFromParams(search: URLSearchParams): UrlConfig {
  const id = search.get('scenario');
  const preset = presets.find((p) => p.id === id);
  const config: SimConfig = { ...(preset ?? presets[0]).config };
  const values = config as unknown as Record<string, unknown>;
  const ignored: string[] = id !== null && !preset ? ['scenario'] : [];
  for (const [name, value] of search) {
    if (name === 'scenario') continue;
    const param = params.find((p) => p.name === name);
    if (param && 'values' in param && param.values.includes(value)) {
      values[param.key] = value;
    } else if (param && 'valid' in param && value.trim() !== '' && param.valid(Number(value))) {
      values[param.key] = Number(value);
    } else {
      ignored.push(name);
    }
  }
  return { config, selected: !!preset, ignored };
}

/** URL parameters for a configuration: the preset plus all settings that differ from it. */
export function paramsForConfig(config: SimConfig): URLSearchParams {
  const base = getPreset(config.preset).config;
  const search = new URLSearchParams({ scenario: config.preset });
  for (const param of params) {
    if (config[param.key] !== base[param.key]) search.set(param.name, String(config[param.key]));
  }
  return search;
}
