import {
  collapsingWaterColumn,
  constantSlope,
  dryDamBreak,
  dynamicSlope,
  fluidSeparation,
  Scenario,
  wetDamBreak,
} from '../../original/scenarios/scenarios';
import { getPreset, PresetId, presets, SimConfig, simulationOptions } from '../presets';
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
