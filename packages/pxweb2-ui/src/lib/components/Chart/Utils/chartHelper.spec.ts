// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  calculateChartLayout,
  checkMultipleUnits,
  getAdaptiveValueAxisMax,
  getAdaptiveValueAxisInterval,
  getAdaptiveValueAxisMin,
  getChartCssVariables,
  getValueAxisBreak,
} from './chartHelper';
import type { PxTable } from '../../../shared-types/pxTable';
import type { Variable } from '../../../shared-types/variable';
import { VartypeEnum } from '../../../shared-types/vartypeEnum';

describe('calculateChartLayout', () => {
  const input = {
    screenSize: 'large' as const,
    isHorizontal: false,
    chartWidth: null,
    viewportHeight: null,
    categoryCount: 2,
    categoryLabelHeight: 40,
    pixelsPerRem: 16,
  };

  it('uses the screen-size fallback when dimensions are unavailable', () => {
    expect(calculateChartLayout(input)).toEqual({
      chartPlotHeightPx: 528,
      chartPlotHeightRem: 33,
      fallbackGridHeight: 552,
      gridHeight: 552,
      xAxisLabelsHeight: 40,
      xAxisLabelToLegendGap: 16,
    });
  });

  it.each([
    { viewportHeight: null, chartPlotHeightPx: 450 },
    { viewportHeight: 700, chartPlotHeightPx: 300 },
    { viewportHeight: 500, chartPlotHeightPx: 280 },
  ])(
    'clamps vertical plot height with viewport height $viewportHeight',
    ({ viewportHeight, chartPlotHeightPx }) => {
      expect(
        calculateChartLayout({ ...input, chartWidth: 800, viewportHeight }),
      ).toMatchObject({
        chartPlotHeightPx,
        chartPlotHeightRem: chartPlotHeightPx / 16,
        fallbackGridHeight: 552,
        gridHeight: chartPlotHeightPx - 16 + 40,
      });
    },
  );

  it('grows horizontal plots and fallback grids to fit category labels', () => {
    expect(
      calculateChartLayout({
        ...input,
        isHorizontal: true,
        chartWidth: 200,
        viewportHeight: 500,
        categoryCount: 20,
        categoryLabelHeight: 30,
      }),
    ).toEqual({
      chartPlotHeightPx: 776,
      chartPlotHeightRem: 48.5,
      fallbackGridHeight: 760,
      gridHeight: 760,
      xAxisLabelsHeight: 0,
      xAxisLabelToLegendGap: 16,
    });
  });

  it('does not clamp horizontal plots to viewport height', () => {
    expect(
      calculateChartLayout({
        ...input,
        isHorizontal: true,
        chartWidth: 800,
        viewportHeight: 500,
        categoryLabelHeight: 10,
        pixelsPerRem: 20,
      }),
    ).toMatchObject({
      chartPlotHeightPx: 450,
      chartPlotHeightRem: 22.5,
      fallbackGridHeight: 512,
      gridHeight: 434,
      xAxisLabelsHeight: 0,
    });
  });
});

function mockStyles(values: Record<string, string>): CSSStyleDeclaration {
  return {
    getPropertyValue: (property: string) => values[property] ?? '',
  } as CSSStyleDeclaration;
}

function createTableWithContentUnits(
  units: Array<string | undefined>,
): PxTable {
  const contents: Variable = {
    id: 'contents',
    label: 'Contents',
    type: VartypeEnum.CONTENTS_VARIABLE,
    mandatory: true,
    values: units.map((unit, index) => ({
      code: `content-${index}`,
      label: `Content ${index}`,
      ...(unit === undefined
        ? {}
        : {
            contentInfo: {
              unit,
              decimals: 0,
              referencePeriod: '',
              basePeriod: '',
              alternativeText: '',
            },
          }),
    })),
  };

  return {
    metadata: { variables: [contents] },
  } as unknown as PxTable;
}

describe('getChartCssVariables', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns undefined when document is unavailable', () => {
    vi.stubGlobal('document', undefined);

    expect(getChartCssVariables()?.chartColors).toBeUndefined();
  });

  it('parses csv colors and resolves referenced css variables', () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal(
      'getComputedStyle',
      vi.fn(() =>
        mockStyles({
          '--px-color-chart-series':
            ' var(--color-a), #00ff00, var(--color-b) ',
          '--color-a': ' #ff0000 ',
          '--color-b': ' var(--color-c) ',
          '--color-c': ' #0000ff ',
        }),
      ),
    );

    expect(getChartCssVariables()?.chartColors).toEqual([
      '#ff0000',
      '#00ff00',
      '#0000ff',
    ]);
  });

  it('returns undefined when csv color list is empty', () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal(
      'getComputedStyle',
      vi.fn(() =>
        mockStyles({
          '--px-color-chart-series': ' ',
          '--px-color-chart-1': ' #111111 ',
          '--px-color-chart-2': ' var(--color-2) ',
          '--color-2': ' #222222 ',
          '--px-color-chart-3': '',
        }),
      ),
    );

    expect(getChartCssVariables()?.chartColors).toBeUndefined();
  });

  it('returns undefined when no chart colors are configured', () => {
    vi.stubGlobal('document', { documentElement: {} });
    vi.stubGlobal(
      'getComputedStyle',
      vi.fn(() =>
        mockStyles({
          '--px-color-chart-series': '',
          '--px-color-chart-1': '',
        }),
      ),
    );

    expect(getChartCssVariables()?.chartColors).toBeUndefined();
  });
});

describe('getAdaptiveValueAxisMin', () => {
  it('clamps to zero when the source range is non-negative', () => {
    expect(getAdaptiveValueAxisMin({ min: 0, max: 1 })).toBe(0);
  });

  it('rounds down to a clean snap value for positive ranges', () => {
    expect(getAdaptiveValueAxisMin({ min: 100, max: 200 })).toBe(50);
  });

  it('keeps negative ranges negative and rounds down', () => {
    expect(getAdaptiveValueAxisMin({ min: -120, max: 80 })).toBe(-200);
  });
});

describe('getAdaptiveValueAxisMax', () => {
  it('rounds up to a clean snap value for positive ranges', () => {
    expect(getAdaptiveValueAxisMax({ min: 100, max: 200 }, false)).toBe(250);
  });

  it('uses zero as the minimum for non-negative ranges when zero-based', () => {
    expect(getAdaptiveValueAxisMax({ min: 100, max: 200 }, true)).toBe(250);
  });

  it('keeps negative minima when zero-based', () => {
    expect(getAdaptiveValueAxisMax({ min: -10, max: 12 }, true)).toBe(15);
  });

  it('adds headroom and rounds up for small decimal ranges', () => {
    expect(getAdaptiveValueAxisMax({ min: 0, max: 1 }, false)).toBe(1.5);
  });

  it('works when min and max are equal', () => {
    expect(getAdaptiveValueAxisMax({ min: 5, max: 5 }, false)).toBe(5.5);
  });
});

describe('getAdaptiveValueAxisInterval', () => {
  it('uses the same snap unit that adaptive min and max use', () => {
    expect(getAdaptiveValueAxisInterval({ min: 100, max: 200 })).toBe(50);
  });

  it('uses a regular interval for ranges containing negative values', () => {
    expect(getAdaptiveValueAxisInterval({ min: -1216, max: 7090 })).toBe(5000);
  });
});

describe('getValueAxisBreak', () => {
  it('creates a break with a small fixed visual gap up to the adaptive y-axis minimum', () => {
    expect(getValueAxisBreak({ min: 100, max: 200 })).toEqual({
      start: 0,
      end: 50,
      gap: '13%',
    });
  });

  it('keeps a visible gap for narrow positive ranges', () => {
    expect(getValueAxisBreak({ min: 123.85, max: 125.56 })).toEqual({
      start: 0,
      end: 123,
      gap: '13%',
    });
  });

  it('does not create a break when the adaptive y-axis minimum is already zero', () => {
    expect(getValueAxisBreak({ min: 100, max: 900 })).toBeUndefined();
  });

  it('does not create a break when zero or negative values are present', () => {
    expect(getValueAxisBreak({ min: 0, max: 100 })).toBeUndefined();
    expect(getValueAxisBreak({ min: -10, max: 100 })).toBeUndefined();
  });
});

describe('checkMultipleUnits', () => {
  it('returns false when there is no contents variable', () => {
    const table = {
      metadata: { variables: [] },
    } as unknown as PxTable;

    expect(checkMultipleUnits(table)).toBe(false);
  });

  it('returns false when fewer than two content values are selected', () => {
    expect(checkMultipleUnits(createTableWithContentUnits(['persons']))).toBe(
      false,
    );
  });

  it('returns false when fewer than two content values have units', () => {
    expect(
      checkMultipleUnits(createTableWithContentUnits(['persons', undefined])),
    ).toBe(false);
  });

  it('returns false when all defined content units match', () => {
    expect(
      checkMultipleUnits(createTableWithContentUnits(['persons', 'persons'])),
    ).toBe(false);
  });

  it('returns true when defined content units differ', () => {
    expect(
      checkMultipleUnits(createTableWithContentUnits(['persons', 'percent'])),
    ).toBe(true);
  });
});
