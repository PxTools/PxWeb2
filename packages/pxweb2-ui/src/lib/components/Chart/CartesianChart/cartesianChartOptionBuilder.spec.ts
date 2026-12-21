import { describe, expect, it } from 'vitest';

import {
  buildCartesianChartOption,
  type CartesianChartOptionParams,
} from './cartesianChartOptionBuilder';
import type { EChartsDataset } from '../Utils/chartTypes';

const dataset: EChartsDataset = {
  title: 'Population by year',
  origin: 'Statistics Demo',
  unit: 'persons',
  dimensions: ['name', 'men', 'women'],
  source: [{ name: '2023', men: 100, women: 110 }],
  formattedValues: [{ men: '100', women: '110' }],
  series: [
    { key: 'men', name: 'Men' },
    { key: 'women', name: 'Women' },
  ],
};

const formatTooltip = (params: unknown) => `${params ?? ''}`;

const baseParams: CartesianChartOptionParams = {
  dataset,
  seriesType: 'line',
  isHorizontal: false,
  isSmallScreen: false,
  isMediumOrSmallerScreen: false,
  visibleLegendData: [],
  fallbackGridHeight: 320,
  xAxisLabelToLegendGap: 24,
  staticTitle: 'Static title',
  wrappedCategoryAxisName: 'Year',
  wrappedValueAxisName: 'Persons',
  axisFontSize: 16,
  axisLineHeight: 24,
  formatRotatedAxisLabel: (value) => `${value}`,
  formatCategoryYAxisLabel: (value) => `${value}`,
  categoryLabelWidth: 120,
  resolvedNumberFormatter: (value) => `${value}`,
  valueAxisMin: 0,
  tooltipClassName: 'chart-tooltip',
  valueAxisZeroBased: false,
  formatTooltip,
};

function buildOption(overrides: Partial<CartesianChartOptionParams> = {}) {
  return buildCartesianChartOption({ ...baseParams, ...overrides });
}

describe('buildCartesianChartOption', () => {
  it('builds a vertical line chart with category and value axes', () => {
    const option = buildOption();

    expect(option.xAxis).toMatchObject({
      type: 'category',
      name: 'Year',
    });
    expect(option.yAxis).toMatchObject({
      name: 'Persons',
      min: 0,
    });
    expect(option.series).toEqual([
      expect.objectContaining({
        type: 'line',
        encode: { x: 'name', y: 'men' },
        emphasis: { scale: 1.5, focus: 'series' },
      }),
      expect.objectContaining({
        type: 'line',
        encode: { x: 'name', y: 'women' },
        emphasis: { scale: 1.5, focus: 'series' },
      }),
    ]);
  });

  it('maps horizontal bar series to value and category axes', () => {
    const option = buildOption({
      seriesType: 'bar',
      isHorizontal: true,
      isMediumOrSmallerScreen: true,
      resolvedColors: ['#111111', '#222222'],
      categoryLabelWidth: 0,
    });

    expect(option.xAxis).toMatchObject({
      type: 'value',
      name: 'Persons',
    });
    expect(option.yAxis).toMatchObject({
      type: 'category',
      name: 'Year',
      inverse: true,
      axisLabel: { width: 1 },
    });
    expect(option.series).toEqual([
      expect.objectContaining({
        type: 'bar',
        color: '#111111',
        encode: { x: 'men', y: 'name' },
        emphasis: { disabled: true },
      }),
      expect.objectContaining({
        type: 'bar',
        color: '#222222',
        encode: { x: 'women', y: 'name' },
        emphasis: { disabled: true },
      }),
    ]);
  });

  it('adds a value-axis break only when one is provided', () => {
    const withBreak = buildOption({
      valueAxisBreak: { start: 0, end: 40, gap: '48' },
      valueAxisInterval: 10,
    });
    const withoutBreak = buildOption();

    expect(withBreak.yAxis).toMatchObject({
      breaks: [{ start: 0, end: 40, gap: '48' }],
      breakArea: { show: false },
      interval: 10,
    });
    expect(withoutBreak.yAxis).not.toHaveProperty('breaks');
    expect(withoutBreak.yAxis).not.toHaveProperty('breakArea');
  });
});
