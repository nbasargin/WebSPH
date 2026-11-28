import {
  collapsingWaterColumn,
  constantSlope,
  dryDamBreak,
  dynamicSlope,
  fluidSeparation,
  Scenario,
  wetDamBreak,
} from '../../original/scenarios/scenarios';
import { describe as describeConfig, initialConditions } from '../labels';
import { DOMAIN_HEIGHT, getPreset, PresetId, presets, SimConfig, simulationOptions } from '../presets';
import { configFromParams, paramsForConfig } from '../url-config';

describe('presets match the thesis scenarios', () => {
  const pairs: [PresetId, Scenario][] = [
    ['wet-dam-break', wetDamBreak],
    ['dry-dam-break', dryDamBreak],
    ['collapsing-column', collapsingWaterColumn],
    ['slope', constantSlope],
    ['tilting-ground', dynamicSlope],
    ['fluid-separation', fluidSeparation],
  ];
  for (const [id, scenario] of pairs) {
    test(id, () => {
      const { ground, ...actual } = simulationOptions(getPreset(id).config);
      const { ground: expectedGround, ...expected } = scenario.simulationOptions();
      // intended difference: thicker smoothing for fluid separation (thesis rendered it with 0.085)
      if (id === 'fluid-separation') expected.smoothingLength = 0.05;
      // intended difference: higher domain (display only)
      expected.bounds.yMax = expected.bounds.yMin + DOMAIN_HEIGHT;
      expect(actual).toEqual(expected);
      for (const x of [-2, 0, 1.5, 4]) {
        for (const t of [0, 1, 5]) {
          expect(ground.height(x, t)).toBe(expectedGround.height(x, t));
          expect(ground.slope(x, t)).toBe(expectedGround.slope(x, t));
        }
      }
    });
  }
});

describe('url config', () => {
  const parse = (query: string) => configFromParams(new URLSearchParams(query));

  test('no scenario: default preset, not selected', () => {
    expect(parse('')).toEqual({ config: presets[0].config, selected: false, ignored: [] });
  });

  test('preset with overrides', () => {
    const { config, selected, ignored } = parse(
      'scenario=slope&particles=2000&integrator=euler&time-stepping=fixed&dt=0.002&boundary=cyclic',
    );
    expect(selected).toBe(true);
    expect(ignored).toEqual([]);
    expect(config).toEqual({
      ...getPreset('slope').config,
      particles: 2000,
      integrator: 'euler',
      timeStepping: 'fixed',
      dt: 0.002,
      boundary: 'cyclic',
    });
  });

  test('invalid and unknown parameters are ignored', () => {
    const { config, ignored } = parse(
      'scenario=wet-dam-break&particles=1.5&h=0&dt=abc&dt-limit=&integrator=rk4&foo=1&ground=toString',
    );
    expect(config).toEqual(getPreset('wet-dam-break').config);
    expect(ignored).toEqual(['particles', 'h', 'dt', 'dt-limit', 'integrator', 'foo', 'ground']);
  });

  test('unknown scenario: default preset', () => {
    expect(parse('scenario=tsunami&particles=100')).toEqual({
      config: { ...presets[0].config, particles: 100 },
      selected: false,
      ignored: ['scenario'],
    });
  });

  test('link contains only differences to the preset', () => {
    const config: SimConfig = { ...getPreset('dry-dam-break').config, integrator: 'heun-naive', maxTime: 0 };
    expect(paramsForConfig(config).toString()).toBe('scenario=dry-dam-break&integrator=heun-naive&max-time=0');
    expect(paramsForConfig(getPreset('custom').config).toString()).toBe('scenario=custom');
  });

  test('link round trip', () => {
    const config: SimConfig = {
      ...getPreset('custom').config,
      particles: 1200,
      distribution: 'water-column',
      ground: 'waves',
      boundary: 'cyclic',
      h: 0.042,
      timeStepping: 'dyn-fast',
      dtLimit: 0.004,
      maxTime: 10,
    };
    expect(parse(paramsForConfig(config).toString())).toEqual({ config, selected: true, ignored: [] });
  });
});

describe('description', () => {
  test('preset text or generic custom text', () => {
    expect(describeConfig(getPreset('slope').config)).toBe(getPreset('slope').description);
    expect(describeConfig(getPreset('custom').config)).toBe('A custom simulation.');
  });

  test('initial conditions: only differences to the preset', () => {
    expect(initialConditions(getPreset('wet-dam-break').config)).toBeUndefined();
    const linked: SimConfig = { ...getPreset('wet-dam-break').config, particles: 2000, boundary: 'cyclic', maxTime: 5 };
    expect(initialConditions(linked)).toBe(
      'Modified initial conditions: 2000 particles, initial boundary: cyclic, initial stop time: 5 s.',
    );
    // dry dam break stops at 0.5 s by default
    expect(initialConditions({ ...getPreset('dry-dam-break').config, maxTime: 0 })).toBe(
      'Modified initial conditions: initial stop time: none.',
    );
  });

  test('initial conditions: custom always lists the start configuration', () => {
    const custom: SimConfig = { ...getPreset('custom').config, particles: 1000, ground: 'waves', integrator: 'euler' };
    expect(initialConditions(custom)).toBe(
      'Initial conditions: 1000 particles, initial water: dam break (wet), ground: moving waves, initial boundary: solid, initial integrator: Euler.',
    );
  });
});

describe('domain size', () => {
  test('same height for all presets and custom grounds (same canvas size)', () => {
    const heights = [
      ...presets.map((p) => simulationOptions(p.config).bounds),
      ...(['flat', 'slope', 'tilting', 'waves'] as const).map(
        (ground) => simulationOptions({ ...getPreset('custom').config, ground }).bounds,
      ),
    ].map((b) => [b.xMax - b.xMin, b.yMax - b.yMin]);
    for (const [width, height] of heights) {
      expect(width).toBe(6);
      expect(height).toBeCloseTo(1.7, 10);
    }
  });
});
