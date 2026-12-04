import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import * as echarts from 'echarts';

import { CartesianChart, LegendToggleButton } from './CartesianChart';
import { mapPxTableToChartDataset } from '../Utils/chartDataMapper';
import { useEChartOption } from '../Utils/useEChartOption';
import {
  buildDatasetOption,
  buildSeriesOption,
} from '../Utils/chartOptionBuilder';
import {
  getChartCssVariables,
  getAdaptiveValueAxisInterval,
  getAdaptiveValueAxisMin,
  checkMultipleUnits,
  getValueAxisBreak,
} from '../Utils/chartHelper';
import {
  createRotatedAxisLabelConfig,
  getAxisFontSize,
  getAxisLineHeight,
} from '../Utils/chartAxisLabelHelper';
import * as Icons from '../../Icon/Icons';
import type { EChartsDataset } from '../Utils/chartTypes';
import type { PxTable } from '../../../shared-types/pxTable';

vi.mock('../Utils/chartDataMapper', () => ({
  mapPxTableToChartDataset: vi.fn(),
}));

vi.mock('../Utils/useEChartOption', () => ({
  applyYAxisBreakMark: vi.fn(),
  useEChartOption: vi.fn(),
}));

vi.mock('../Utils/chartLegendHelper', async () => {
  const actual = await vi.importActual<
    typeof import('../Utils/chartLegendHelper')
  >('../Utils/chartLegendHelper');

  return {
    ...actual,
    getFallbackLegendHeight: vi.fn(() => 120),
  };
});

vi.mock('../Utils/chartOptionBuilder', async () => {
  const actual = await vi.importActual<
    typeof import('../Utils/chartOptionBuilder')
  >('../Utils/chartOptionBuilder');

  return {
    ...actual,
    buildDatasetOption: vi.fn(),
    buildSeriesOption: vi.fn(),
  };
});

vi.mock('../Utils/chartHelper', async () => {
  const actual = await vi.importActual<typeof import('../Utils/chartHelper')>(
    '../Utils/chartHelper',
  );

  return {
    ...actual,
    getChartCssVariables: vi.fn(),
    getAdaptiveValueAxisMin: vi.fn(),
    getAdaptiveValueAxisMax: vi.fn(),
    getAdaptiveValueAxisInterval: vi.fn(),
    getValueAxisBreak: vi.fn(),
    checkMultipleUnits: vi.fn(),
  };
});

const mockDataset: EChartsDataset = {
  title: 'Population by year',
  origin: 'Statistics Demo',
  unit: 'persons',
  dimensions: ['name', 'men', 'women'],
  source: [{ name: '2024', men: 10, women: 12 }],
  formattedValues: [{ men: '10', women: '12' }],
  series: [
    { key: 'men', name: 'Men' },
    { key: 'women', name: 'Women' },
    { key: 'total', name: 'Total' },
  ],
};
const mockTranslations = {
  showMore: 'Show more',
  showLess: 'Show less',
  emptyStateTitle: 'Cannot display chart',
  emptyStateDescription:
    'The chart cannot be displayed because your selection includes contents with different units.',
};
const mockPxTable = {
  stub: [{ label: 'Year' }],
} as PxTable;

function renderChart(
  overrides: Partial<Parameters<typeof CartesianChart>[0]> = {},
) {
  return render(
    <CartesianChart
      pxtable={mockPxTable}
      translations={mockTranslations}
      staticTitle="Static title"
      seriesType="bar"
      getTooltipSymbolSvg={(color) => `<marker fill="${color}" />`}
      {...overrides}
    />,
  );
}

function getXAxisLabelHeight(labels: string[]) {
  const fontSize = getAxisFontSize(16);
  return createRotatedAxisLabelConfig(
    fontSize,
    getAxisLineHeight(fontSize),
  ).estimateHeight(labels);
}

function expectHeightInRem(element: HTMLElement, expectedHeight: number) {
  expect(element.style.height).toMatch(/rem$/);
  expect(Number.parseFloat(element.style.height)).toBeCloseTo(
    expectedHeight,
    3,
  );
}

function getTooltipFormatter(option: { tooltip?: unknown }) {
  const tooltip = Array.isArray(option.tooltip)
    ? option.tooltip[0]
    : option.tooltip;

  if (!tooltip || typeof tooltip !== 'object' || !('formatter' in tooltip)) {
    return undefined;
  }

  const formatter = tooltip.formatter;
  return typeof formatter === 'function'
    ? (formatter as (params: unknown) => string)
    : undefined;
}

describe('CartesianChart', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(checkMultipleUnits).mockReturnValue(false);
    vi.mocked(mapPxTableToChartDataset).mockReturnValue(mockDataset);
    vi.mocked(buildDatasetOption).mockReturnValue({
      dataset: {
        dimensions: mockDataset.dimensions,
        source: mockDataset.source,
      },
      legend: {},
      tooltip: {},
    });
    vi.mocked(buildSeriesOption).mockReturnValue([
      { name: 'Men', type: 'bar' },
      { name: 'Women', type: 'bar' },
      { name: 'Total', type: 'bar' },
    ]);
    vi.mocked(getChartCssVariables).mockReturnValue({
      chartColors: ['#333333', '#444444'],
      axisColor: undefined,
      fontColor: undefined,
    });
    vi.mocked(getValueAxisBreak).mockReturnValue({
      start: 0,
      end: 9.7,
      gap: '48',
    });
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: null },
      estimatedLegendHeight: null,
    });
  });

  it('builds chart options from the mapped dataset and provided colors', () => {
    const colors = ['#111111', '#222222'];

    renderChart({ colors });

    expect(mapPxTableToChartDataset).toHaveBeenCalledWith(mockPxTable);
    expect(buildDatasetOption).toHaveBeenCalledWith(mockDataset);
    expect(buildSeriesOption).toHaveBeenCalledWith(mockDataset, 'bar', colors);
    expect(getChartCssVariables).not.toHaveBeenCalled();
    expect(getValueAxisBreak).not.toHaveBeenCalled();

    const option = vi.mocked(useEChartOption).mock.calls[0][0];

    expect(option.legend).toEqual({
      data: ['Men', 'Women', 'Total'],
      icon: expect.stringMatching(/^path:\/\//),
      orient: 'horizontal',
      textStyle: { overflow: 'break' },
    });
    expect(option.yAxis).toMatchObject({ min: 0 });
    expect(option.yAxis).not.toHaveProperty('breaks');
    expect(option.yAxis).not.toHaveProperty('breakArea');
    expect(
      (option.yAxis as echarts.YAXisComponentOption).name?.replaceAll(
        '\n',
        ' ',
      ),
    ).toBe(mockDataset.unit);
    expect(option.xAxis).toMatchObject({ axisLine: { onZero: false } });
    const labelHeight = getXAxisLabelHeight(['2024']);
    expect(option.grid).toEqual({
      top: 0,
      height: 512 + labelHeight,
      bottom: 136,
      left: 0,
      right: 0,
      outerBoundsContain: 'all',
      outerBoundsMode: 'same',
    });
    expect(option.tooltip).toMatchObject({
      trigger: 'axis',
      className: expect.any(String),
    });
    expect(option.series).toEqual([
      expect.objectContaining({
        encode: { x: 'name', y: 'men' },
        emphasis: { focus: 'series' },
      }),
      expect.objectContaining({
        encode: { x: 'name', y: 'women' },
        emphasis: { focus: 'series' },
      }),
      expect.objectContaining({
        encode: { x: 'name', y: 'total' },
        emphasis: { focus: 'series' },
      }),
    ]);
  });

  it('uses a category y-axis and maps each series to the horizontal value axis', () => {
    renderChart({ orientation: 'horizontal' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.xAxis).toMatchObject({
      type: 'value',
      name: mockDataset.unit,
      min: 0,
    });
    expect(option.yAxis).toMatchObject({
      type: 'category',
      name: 'Year',
      inverse: true,
      nameLocation: 'start',
    });
    expect(option.series).toEqual([
      expect.objectContaining({ encode: { x: 'men', y: 'name' } }),
      expect.objectContaining({ encode: { x: 'women', y: 'name' } }),
      expect.objectContaining({ encode: { x: 'total', y: 'name' } }),
    ]);
    expect(option.grid).toMatchObject({ left: expect.any(Number) });
    expect((option.grid as echarts.GridComponentOption).left).toBe(0);
    expect(option.yAxis).toMatchObject({
      axisLabel: {
        width: expect.any(Number),
        lineHeight: expect.any(Number),
        align: 'right',
        formatter: expect.any(Function),
      },
    });
    const horizontalYAxis = option.yAxis as echarts.YAXisComponentOption;
    expect(horizontalYAxis.axisLabel).not.toHaveProperty('rotate');
    expect(horizontalYAxis.axisLabel).not.toHaveProperty('overflow');
    expect(horizontalYAxis.axisLabel?.lineHeight).toBe(
      horizontalYAxis.nameTextStyle?.lineHeight,
    );
  });

  it('uses the responsive pixel font size for the horizontal value-axis name', () => {
    const previousFontSize = document.documentElement.style.fontSize;
    document.documentElement.style.fontSize = '20px';

    try {
      renderChart({ orientation: 'horizontal', screenSize: 'small' });

      const option = vi.mocked(useEChartOption).mock.calls[0][0];
      expect(option.xAxis).toMatchObject({
        nameTextStyle: {
          fontSize: getAxisFontSize(20),
        },
      });
    } finally {
      document.documentElement.style.fontSize = previousFontSize;
    }
  });

  it.each([
    ['vertical', 'bar', 'small'],
    ['vertical', 'line', 'small'],
    ['horizontal', 'bar', 'small'],
    ['horizontal', 'bar', 'large'],
  ] as const)(
    'uses responsive pixel label sizes and tick-label spacing for %s %s charts on %s screens',
    (orientation, seriesType, screenSize) => {
      const previousFontSize = document.documentElement.style.fontSize;
      document.documentElement.style.fontSize = '20px';

      try {
        renderChart({ orientation, seriesType, screenSize });

        const option = vi.mocked(useEChartOption).mock.calls[0][0];
        const axisLabel = { fontSize: getAxisFontSize(20), margin: 13 };
        expect(option.xAxis).toMatchObject({ axisLabel });
        expect(option.yAxis).toMatchObject({ axisLabel });
      } finally {
        document.documentElement.style.fontSize = previousFontSize;
      }
    },
  );

  it('grows horizontal chart height to fit category rows without rotated-label height', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: Array.from({ length: 20 }, (_, index) => ({
        name: `Category ${index}`,
        men: index,
        women: index + 1,
      })),
    });

    const { container } = renderChart({ orientation: 'horizontal' });
    const chartDiv = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.height,
    );

    expect(chartDiv).toBeTruthy();
    expect(Number.parseFloat(chartDiv?.style.height ?? '0')).toBeGreaterThan(
      (528 + 16 + 120) / 16,
    );
  });

  it('updates the plot and container heights when the chart width changes', () => {
    vi.stubGlobal('innerHeight', 1000);
    const { container } = renderChart({ seriesType: 'line' });
    const chartDiv = container.querySelector('div') as HTMLDivElement;
    const reportWidth = vi.mocked(useEChartOption).mock.calls[0][3];
    const labelHeight = getXAxisLabelHeight(['2024']);

    expectHeightInRem(chartDiv, (528 + labelHeight + 16 + 120) / 16);

    act(() => reportWidth?.(800));
    expect(vi.mocked(useEChartOption).mock.lastCall?.[4]).toBe(
      450 - 16 + labelHeight,
    );
    expectHeightInRem(chartDiv, (450 + labelHeight + 16 + 120) / 16);

    act(() => reportWidth?.(600));
    expect(vi.mocked(useEChartOption).mock.lastCall?.[4]).toBe(
      337.5 - 16 + labelHeight,
    );
    expectHeightInRem(chartDiv, (337.5 + labelHeight + 16 + 120) / 16);
  });

  it.each(['line', 'bar'] as const)(
    'clamps the %s plot height to the viewport and minimum',
    (seriesType) => {
      vi.stubGlobal('innerHeight', 1000);
      const { container } = renderChart({ seriesType });
      const chartDiv = container.querySelector('div') as HTMLDivElement;
      const reportWidth = vi.mocked(useEChartOption).mock.lastCall?.[3];
      const labelHeight = getXAxisLabelHeight(['2024']);
      const expectPlotHeight = (height: number) => {
        expectHeightInRem(chartDiv, (height + labelHeight + 16 + 120) / 16);
        expect(vi.mocked(useEChartOption).mock.lastCall?.[4]).toBe(
          height - 16 + labelHeight,
        );
      };

      act(() => reportWidth?.(800));
      expectPlotHeight(450);

      vi.stubGlobal('innerHeight', 700);
      act(() => reportWidth?.(800));
      expectPlotHeight(300);

      vi.stubGlobal('innerHeight', 1000);
      act(() => reportWidth?.(400));
      expectPlotHeight(280);

      vi.stubGlobal('innerHeight', 500);
      act(() => reportWidth?.(800));
      expectPlotHeight(280);

      vi.stubGlobal('innerHeight', 680);
      act(() => reportWidth?.(800));
      expectPlotHeight(280);

      vi.stubGlobal('innerHeight', 681);
      act(() => reportWidth?.(800));
      expectPlotHeight(281);

      vi.stubGlobal('innerHeight', 1440);
      act(() => reportWidth?.(2560));
      expectPlotHeight(1040);
    },
  );

  it('does not apply viewport height limits to horizontal bars', () => {
    vi.stubGlobal('innerHeight', 500);
    const { container } = renderChart({ orientation: 'horizontal' });
    const chartDiv = container.querySelector('div') as HTMLDivElement;
    const reportWidth = vi.mocked(useEChartOption).mock.lastCall?.[3];

    act(() => reportWidth?.(800));

    expect(chartDiv.style.height).toBe(`${(450 + 16 + 120) / 16}rem`);
    vi.stubGlobal('innerHeight', 1000);
    act(() => reportWidth?.(800));
    expect(chartDiv.style.height).toBe(`${(450 + 16 + 120) / 16}rem`);
  });

  it('tracks viewport height changes with a stable width callback', () => {
    vi.stubGlobal('innerHeight', 800);
    try {
      renderChart({ seriesType: 'line' });
      const reportWidth = vi.mocked(useEChartOption).mock.lastCall?.[3];

      act(() => reportWidth?.(800));
      const callsAfterWidthChange =
        vi.mocked(useEChartOption).mock.calls.length;

      vi.stubGlobal('innerHeight', 600);
      act(() => reportWidth?.(800));

      expect(vi.mocked(useEChartOption).mock.calls.length).toBeGreaterThan(
        callsAfterWidthChange,
      );
      expect(vi.mocked(useEChartOption).mock.lastCall?.[3]).toBe(reportWidth);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['line', 'bar'] as const)(
    'updates the %s chart on a height-only window resize without recreating it',
    async (seriesType) => {
      vi.useFakeTimers();
      vi.stubGlobal('innerHeight', 1000);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
        800,
      );
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
        function (this: HTMLElement) {
          return Number.parseFloat(this.style.height) * 16 || 0;
        },
      );
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      const actual = await vi.importActual<
        typeof import('../Utils/useEChartOption')
      >('../Utils/useEChartOption');
      vi.mocked(useEChartOption).mockImplementation(actual.useEChartOption);

      try {
        const { container, unmount } = renderChart({ seriesType });
        const chartDiv = container.querySelector('div') as HTMLDivElement;
        const initialHeight = Number.parseFloat(chartDiv.style.height) * 16;
        const chart = echarts.getInstanceByDom(chartDiv);
        expect(chart).toBeDefined();

        vi.stubGlobal('innerHeight', 700);
        act(() => {
          window.dispatchEvent(new Event('resize'));
          vi.advanceTimersToNextFrame();
        });

        expect(Number.parseFloat(chartDiv.style.height) * 16).toBeCloseTo(
          initialHeight - 150,
        );
        expect(echarts.getInstanceByDom(chartDiv)).toBe(chart);
        expect(chart?.isDisposed()).toBeFalsy();
        const grid = chart?.getOption().grid;
        expect(Array.isArray(grid) && grid[0]).toMatchObject({
          height: 300 - 16 + getXAxisLabelHeight(['2024']),
        });
        unmount();
      } finally {
        vi.mocked(useEChartOption).mockReset();
        vi.restoreAllMocks();
      }
    },
  );

  it('preserves horizontal category row height when the container narrows', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: Array.from({ length: 20 }, (_, index) => ({
        name: `Category ${index}`,
        men: index,
        women: index + 1,
      })),
    });
    renderChart({ orientation: 'horizontal' });
    const reportWidth = vi.mocked(useEChartOption).mock.calls[0][3];

    act(() => reportWidth?.(400));

    // Each single-line label needs 20px plus 8px of row spacing.
    expect(vi.mocked(useEChartOption).mock.lastCall?.[4]).toBe(20 * 28);
  });

  it('uses the adaptive value-axis minimum for horizontal bars with negative values', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: [{ name: '2024', men: -10, women: 12 }],
    });

    renderChart({ orientation: 'horizontal' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.xAxis).toMatchObject({
      type: 'value',
      min: getAdaptiveValueAxisMin,
    });
  });

  it('starts the bar chart y-axis at zero when all values are positive', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: [{ name: '2024', men: 10, women: 12 }],
    });

    renderChart();

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.yAxis).toMatchObject({ min: 0 });
    expect(option.yAxis).not.toHaveProperty('breaks');
  });

  it('uses the adaptive y-axis minimum for bar charts with negative values', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: [{ name: '2024', men: -10, women: 12 }],
    });

    renderChart();

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.yAxis).toMatchObject({ min: getAdaptiveValueAxisMin });
    expect(option.yAxis).not.toHaveProperty('breaks');
  });

  it('sets an adaptive y-axis interval for negative values', () => {
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      source: [
        { name: '2020', men: -1216, women: -262, total: 3498 },
        { name: '2021', men: 4190, women: 7090, total: 0 },
      ],
    });
    vi.mocked(getAdaptiveValueAxisInterval).mockReturnValueOnce(5000);

    renderChart({ seriesType: 'line', breakValueAxis: true });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(getAdaptiveValueAxisInterval).toHaveBeenCalledWith({
      min: -1216,
      max: 7090,
    });
    expect(option.yAxis).toMatchObject({ interval: 5000 });
    expect(option.yAxis).toMatchObject({
      breaks: [{ start: 0, end: 9.7, gap: '48' }],
      breakArea: { show: false },
    });
  });

  it('wraps long x-axis and y-axis names before passing them to ECharts', () => {
    const longXAxisName = 'A very long dimension label that needs wrapping';
    const longYAxisName = 'A very long unit label that needs wrapping';
    vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
      ...mockDataset,
      unit: longYAxisName,
    });
    const pxtable = { stub: [{ label: longXAxisName }] } as PxTable;

    renderChart({ pxtable });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.xAxis).toMatchObject({
      name: expect.stringContaining('\n'),
    });
    expect(option.yAxis).toMatchObject({
      name: expect.stringContaining('\n'),
    });
  });

  it('disables series emphasis on medium and smaller screens', () => {
    renderChart({ screenSize: 'medium' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.series).toEqual([
      expect.objectContaining({ emphasis: { disabled: true } }),
      expect.objectContaining({ emphasis: { disabled: true } }),
      expect.objectContaining({ emphasis: { disabled: true } }),
    ]);
  });

  it('preserves line marker scaling settings when configuring emphasis', () => {
    vi.mocked(buildSeriesOption).mockReturnValue([
      { type: 'line', name: 'Men', emphasis: { scale: false } },
    ]);

    renderChart({ seriesType: 'line' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    expect(option.series).toEqual([
      expect.objectContaining({
        emphasis: { focus: 'series', scale: false },
      }),
    ]);
  });

  it('uses fallback colors when colors are not provided', () => {
    const fallbackColors = ['#abcdef', '#fedcba'];
    vi.mocked(getChartCssVariables).mockReturnValue({
      chartColors: fallbackColors,
      axisColor: undefined,
      fontColor: undefined,
    });

    renderChart();

    expect(getChartCssVariables).toHaveBeenCalledTimes(1);
    expect(buildSeriesOption).toHaveBeenCalledWith(
      mockDataset,
      'bar',
      fallbackColors,
    );
  });

  it('uses fallback colors when the provided colors array is empty', () => {
    const fallbackColors = ['#121212', '#343434'];
    vi.mocked(getChartCssVariables).mockReturnValue({
      chartColors: fallbackColors,
      axisColor: undefined,
      fontColor: undefined,
    });

    renderChart({ colors: [] });

    expect(getChartCssVariables).toHaveBeenCalledTimes(1);
    expect(buildSeriesOption).toHaveBeenCalledWith(
      mockDataset,
      'bar',
      fallbackColors,
    );
  });

  it('uses the provided number formatter for y-axis labels', () => {
    const numberFormatter = vi.fn((value: number) => `formatted: ${value}`);

    renderChart({ numberFormatter });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const yAxis = option.yAxis as echarts.YAXisComponentOption;
    const formatter = yAxis.axisLabel?.formatter;

    expect(typeof formatter).toBe('function');
    expect((formatter as (value: string | number) => string)('1234.5')).toBe(
      'formatted: 1234.5',
    );
    expect(numberFormatter).toHaveBeenCalledWith(1234.5);
  });

  it('formats y-axis labels using the table language by default', () => {
    const language = 'de-DE';
    const pxtable = {
      ...mockPxTable,
      metadata: { language },
    } as PxTable;

    renderChart({ pxtable });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const yAxis = option.yAxis as echarts.YAXisComponentOption;
    const formatter = yAxis.axisLabel?.formatter;

    expect(typeof formatter).toBe('function');
    expect((formatter as (value: string | number) => string)(1234.5)).toBe(
      new Intl.NumberFormat(language).format(1234.5),
    );
  });

  it('uses the provided number formatter for horizontal value-axis labels', () => {
    const numberFormatter = vi.fn((value: number) => `formatted: ${value}`);

    renderChart({ orientation: 'horizontal', numberFormatter });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const xAxis = option.xAxis as echarts.XAXisComponentOption;
    const yAxis = option.yAxis as echarts.YAXisComponentOption;
    const formatter = xAxis.axisLabel?.formatter;

    expect(typeof formatter).toBe('function');
    expect((formatter as (value: string | number) => string)('1234.5')).toBe(
      'formatted: 1234.5',
    );
    expect(numberFormatter).toHaveBeenCalledWith(1234.5);
    expect(typeof yAxis.axisLabel?.formatter).toBe('function');
    expect(
      (yAxis.axisLabel?.formatter as (value: string | number) => string)(
        '2024',
      ),
    ).toBe('2024');
  });

  it.each(['small', 'xsmall'] as const)(
    'formats rotated horizontal value-axis labels on %s screens',
    (screenSize) => {
      const numberFormatter = vi.fn((value: number) => `formatted: ${value}`);
      renderChart({ orientation: 'horizontal', screenSize, numberFormatter });

      const option = vi.mocked(useEChartOption).mock.calls[0][0];
      const xAxis = option.xAxis as echarts.XAXisComponentOption;
      const yAxis = option.yAxis as echarts.YAXisComponentOption;
      const xFormatter = xAxis.axisLabel?.formatter as (
        value: string | number,
        index: number,
      ) => string;
      const yFormatter = yAxis.axisLabel?.formatter as (
        value: string | number,
        index: number,
      ) => string;

      expect(xFormatter('1234.5', 1)).toBe('formatted: 1234.5');
      expect(numberFormatter).toHaveBeenCalledWith(1234.5);
      expect(yFormatter('2024', 1)).toBe('2024');
      expect(numberFormatter).toHaveBeenCalledTimes(1);
    },
  );

  it('uses the table language for rotated horizontal value-axis labels', () => {
    const language = 'de-DE';
    const pxtable = { ...mockPxTable, metadata: { language } } as PxTable;
    renderChart({ pxtable, orientation: 'horizontal', screenSize: 'small' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const xAxis = option.xAxis as echarts.XAXisComponentOption;
    const formatter = xAxis.axisLabel?.formatter as (
      value: string | number,
      index: number,
    ) => string;
    expect(formatter(1234.5, 1)).toBe(
      new Intl.NumberFormat(language).format(1234.5),
    );
  });

  it('keeps vertical category labels unchanged when ECharts supplies an index', () => {
    renderChart({ numberFormatter: (value) => `formatted: ${value}` });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const xAxis = option.xAxis as echarts.XAXisComponentOption;
    const formatter = xAxis.axisLabel?.formatter as (
      value: string | number,
      index: number,
    ) => string;
    expect(formatter('2024', 1)).toBe('2024');
  });

  it('formats horizontal value-axis labels using the table language by default', () => {
    const language = 'de-DE';
    const pxtable = {
      ...mockPxTable,
      metadata: { language },
    } as PxTable;

    renderChart({ pxtable, orientation: 'horizontal' });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const xAxis = option.xAxis as echarts.XAXisComponentOption;
    const formatter = xAxis.axisLabel?.formatter;

    expect(typeof formatter).toBe('function');
    expect((formatter as (value: string | number) => string)(1234.5)).toBe(
      new Intl.NumberFormat(language).format(1234.5),
    );
  });

  it('reserves space for the x-axis and legend below the plot', () => {
    const { container } = renderChart();
    const chartDiv = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.height,
    );

    expect(chartDiv).toBeTruthy();
    const labelHeight = getXAxisLabelHeight(['2024']);

    // jsdom rounds CSS lengths to 4 decimals, so compare numerically
    expect(chartDiv?.style.height).toMatch(/rem$/);
    expect(parseFloat(chartDiv?.style.height ?? '')).toBeCloseTo(
      (528 + labelHeight + 16 + 120) / 16,
      3,
    );
  });

  it('allows vertical page scrolling but prevents horizontal page movement', () => {
    const { container } = renderChart();
    const chartDiv = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.height,
    );

    expect(chartDiv?.style.touchAction).toBe('pan-y');
  });

  it.each([false, true])(
    'cleans up chart listeners when disposed is %s',
    (disposed) => {
      const zrender = { on: vi.fn(), off: vi.fn() };
      const chart = {
        on: vi.fn(),
        off: vi.fn(),
        isDisposed: vi.fn(() => disposed),
        getZr: () => zrender,
      };
      vi.mocked(useEChartOption).mockReturnValue({
        divRef: { current: null },
        chartRef: { current: chart as unknown as echarts.EChartsType },
        estimatedLegendHeight: null,
      });

      const { unmount } = renderChart();
      unmount();

      if (disposed) {
        expect(chart.off).not.toHaveBeenCalled();
      } else {
        expect(chart.off).toHaveBeenCalledTimes(3);
        for (const [event, handler] of chart.on.mock.calls) {
          expect(chart.off).toHaveBeenCalledWith(event, handler);
        }
      }
      expect(zrender.off).toHaveBeenCalledWith(
        'click',
        zrender.on.mock.calls[0][1],
      );
    },
  );

  it.each([
    {
      orientation: 'vertical' as const,
      axisFinder: { xAxisIndex: 0 },
      pointerCoordinate: 42,
    },
    {
      orientation: 'horizontal' as const,
      axisFinder: { yAxisIndex: 0 },
      pointerCoordinate: 84,
    },
  ])(
    'uses the category-axis coordinate for $orientation bars on small screens',
    ({ orientation, axisFinder, pointerCoordinate }) => {
      const zrender = { on: vi.fn(), off: vi.fn() };
      const chart = {
        on: vi.fn(),
        off: vi.fn(),
        isDisposed: vi.fn(() => false),
        getZr: () => zrender,
        convertFromPixel: vi.fn(() => 1.2),
        dispatchAction: vi.fn(),
      };
      vi.mocked(mapPxTableToChartDataset).mockReturnValueOnce({
        ...mockDataset,
        source: [
          { name: '2022', men: 10, women: 12 },
          { name: '2023', men: 11, women: 13 },
          { name: '2024', men: 12, women: 14 },
        ],
      });
      vi.mocked(useEChartOption).mockReturnValue({
        divRef: { current: null },
        chartRef: { current: chart as unknown as echarts.EChartsType },
        estimatedLegendHeight: null,
      });

      renderChart({ orientation, screenSize: 'small' });

      const clickHandler = zrender.on.mock.calls.find(
        ([eventName]) => eventName === 'click',
      )?.[1] as (event: { offsetX: number; offsetY: number }) => void;
      clickHandler({ offsetX: 42, offsetY: 84 });

      expect(chart.convertFromPixel).toHaveBeenCalledWith(
        axisFinder,
        pointerCoordinate,
      );
      expect(chart.dispatchAction).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'showTip', dataIndex: 1 }),
      );
    },
  );

  it.each([{ params: [] }, { params: null }, { params: undefined }])(
    'returns empty tooltip text for params $params',
    ({ params }) => {
      renderChart();

      const option = vi.mocked(useEChartOption).mock.calls[0][0];
      const formatter = getTooltipFormatter(option);
      expect(formatter).toBeTypeOf('function');
      expect(formatter?.(params)).toBe('');
    },
  );

  it('formats tooltip text only for the hovered series', () => {
    const chart = { on: vi.fn(), off: vi.fn(), isDisposed: vi.fn(() => false) };
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: chart as unknown as echarts.EChartsType },
      estimatedLegendHeight: null,
    });

    renderChart();

    const mouseOverHandler = chart.on.mock.calls.find(
      ([eventName]) => eventName === 'mouseover',
    )?.[1] as (params: { componentType: string; seriesIndex: number }) => void;
    mouseOverHandler({ componentType: 'series', seriesIndex: 1 });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const formatter = getTooltipFormatter(option);
    const html = formatter?.([
      {
        axisValueLabel: '2024',
        dataIndex: 0,
        seriesIndex: 0,
        seriesName: 'Men',
        data: { men: 10, women: 12 },
      },
      {
        axisValueLabel: '2024',
        dataIndex: 0,
        seriesIndex: 1,
        seriesName: 'Women',
        color: '#ff0000',
        data: { men: 10, women: 12 },
      },
    ]);

    expect(html).toContain('2024');
    expect(html).toContain('Women: <strong>12</strong>');
    expect(html).not.toContain('Men: <strong>10</strong>');
    expect(html).toContain('<marker fill="#ff0000" />');
  });

  it('moves the active marker with the tooltip and removes it when hidden', () => {
    vi.useFakeTimers();
    const zrender = {
      on: vi.fn(),
      off: vi.fn(),
    };
    const chart = {
      on: vi.fn(),
      off: vi.fn(),
      getZr: vi.fn(() => zrender),
      setOption: vi.fn(),
      isDisposed: vi.fn(() => false),
      convertToPixel: vi.fn((_finder, value: number[]) => [
        value[0] * 10 + 1,
        value[1] * 10,
      ]),
    };
    vi.mocked(mapPxTableToChartDataset).mockReturnValue({
      ...mockDataset,
      source: [
        { name: '2023', men: 5, women: 8 },
        { name: '2024', men: 10, women: 12 },
      ],
    });
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: chart as unknown as echarts.EChartsType },
      estimatedLegendHeight: null,
    });
    const { unmount } = renderChart({
      seriesType: 'line',
      screenSize: 'small',
      getTooltipSymbolSvg: (color, index) =>
        index === 0
          ? `<svg><circle fill="${color}"/></svg>`
          : `<svg><rect fill="${color}"/></svg>`,
    });
    const formatter = getTooltipFormatter(
      vi.mocked(useEChartOption).mock.calls[0][0],
    );
    const params = [
      {
        axisValueLabel: '2023',
        dataIndex: 0,
        seriesIndex: 0,
        seriesName: 'Men',
        color: '#123456',
        data: { men: 5, women: 8 },
      },
      {
        axisValueLabel: '2023',
        dataIndex: 0,
        seriesIndex: 1,
        seriesName: 'Women',
        color: '#abcdef',
        data: { men: 5, women: 8 },
      },
    ];

    formatter?.(params);
    expect(chart.setOption).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        graphic: [
          expect.objectContaining({
            type: 'circle',
            x: -6.5,
            y: 42.5,
            scaleX: 1.5,
            scaleY: 1.5,
            style: expect.objectContaining({
              fill: '#123456',
            }),
          }),
        ],
      }),
      { silent: true },
    );

    const mouseMove = chart.on.mock.calls.find(
      ([name]) => name === 'mousemove',
    )?.[1] as (params: { componentType: string; seriesIndex: number }) => void;
    mouseMove({ componentType: 'series', seriesIndex: 1 });
    formatter?.(params);
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        graphic: [
          expect.objectContaining({
            type: 'rect',
            x: -6.5,
            y: 72.5,
            style: expect.objectContaining({
              fill: '#abcdef',
            }),
          }),
        ],
      }),
      { silent: true },
    );

    formatter?.([{ ...params[1], dataIndex: 1 }]);
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        graphic: [expect.objectContaining({ x: 3.5, y: 112.5 })],
      }),
      { silent: true },
    );
    chart.convertToPixel.mockReturnValue([30, 40]);
    const finished = chart.on.mock.calls.find(
      ([name]) => name === 'finished',
    )?.[1] as () => void;
    finished();
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        graphic: [expect.objectContaining({ x: 22.5, y: 32.5 })],
      }),
      { silent: true },
    );

    const hideTip = chart.on.mock.calls.find(
      ([name]) => name === 'hideTip',
    )?.[1] as () => void;
    hideTip();
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      { graphic: [{ id: 'pxweb-active-line-marker', $action: 'remove' }] },
      { silent: true },
    );
    chart.setOption.mockClear();
    formatter?.(params);
    hideTip();
    vi.advanceTimersByTime(20);
    expect(chart.setOption).not.toHaveBeenCalled();

    formatter?.(params);
    vi.advanceTimersByTime(20);
    chart.setOption.mockClear();
    formatter?.([params[0]]);
    vi.advanceTimersByTime(20);
    expect(chart.setOption).toHaveBeenLastCalledWith(
      { graphic: [{ id: 'pxweb-active-line-marker', $action: 'remove' }] },
      { silent: true },
    );
    chart.setOption.mockClear();

    formatter?.([{ ...params[1], dataIndex: 99 }]);
    vi.advanceTimersByTime(20);
    expect(chart.setOption).not.toHaveBeenCalled();
    formatter?.(params);
    unmount();
    vi.advanceTimersByTime(20);
    expect(chart.setOption).not.toHaveBeenCalled();
    expect(chart.off).toHaveBeenCalledWith('finished', finished);
  });

  it('refreshes the tooltip when hovering a different line at the same category', () => {
    const chart = {
      on: vi.fn(),
      off: vi.fn(),
      dispatchAction: vi.fn(),
      isDisposed: vi.fn(() => false),
    };
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: chart as unknown as echarts.EChartsType },
      estimatedLegendHeight: null,
    });
    const { unmount } = renderChart({ seriesType: 'line' });
    const mouseMoveHandler = chart.on.mock.calls.find(
      ([eventName]) => eventName === 'mousemove',
    )?.[1] as (params: {
      componentType: string;
      seriesIndex: number;
      event: { offsetX: number; offsetY: number };
    }) => void;
    const formatter = getTooltipFormatter(
      vi.mocked(useEChartOption).mock.calls[0][0],
    );
    const params = [
      {
        axisValueLabel: '2024',
        dataIndex: 0,
        seriesIndex: 0,
        seriesName: 'Men',
        data: { men: 10, women: 12 },
      },
      {
        axisValueLabel: '2024',
        dataIndex: 0,
        seriesIndex: 1,
        seriesName: 'Women',
        data: { men: 10, women: 12 },
      },
    ];
    const event = { offsetX: 42, offsetY: 84 };

    mouseMoveHandler({ componentType: 'series', seriesIndex: 0, event });
    expect(formatter?.(params)).toContain('Men: <strong>10</strong>');
    mouseMoveHandler({ componentType: 'series', seriesIndex: 1, event });
    expect(formatter?.(params)).toContain('Women: <strong>12</strong>');
    mouseMoveHandler({ componentType: 'series', seriesIndex: 1, event });
    expect(chart.dispatchAction).toHaveBeenCalledTimes(4);
    expect(chart.dispatchAction).toHaveBeenCalledWith({ type: 'hideTip' });
    expect(chart.dispatchAction).toHaveBeenCalledWith({
      type: 'showTip',
      x: 42,
      y: 84,
    });

    unmount();
    expect(chart.off).toHaveBeenCalledWith('mousemove', mouseMoveHandler);
  });

  it('shows tooltips for unmarked isolated values without selecting hidden series', () => {
    const zrender = { on: vi.fn(), off: vi.fn() };
    const chart = {
      on: vi.fn(),
      off: vi.fn(),
      isDisposed: vi.fn(() => false),
      getZr: vi.fn(() => zrender),
      getOption: vi.fn(() => ({
        legend: [{ selected: { Men: false, Women: true } }],
      })),
      convertFromPixel: vi.fn(() => 1),
      convertToPixel: vi.fn((_finder, value: number[]) =>
        value[1] === 10 ? [42, 84] : [44, 84],
      ),
      dispatchAction: vi.fn(),
    };
    vi.mocked(mapPxTableToChartDataset).mockReturnValue({
      ...mockDataset,
      source: [
        { name: '2021', men: null, women: null },
        { name: '2022', men: 10, women: 12 },
        { name: '2023', men: null, women: null },
        { name: '2024', men: 20, women: 22 },
      ],
    });
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: chart as unknown as echarts.EChartsType },
      estimatedLegendHeight: null,
    });

    const { unmount } = renderChart({ seriesType: 'line' });
    const handler = zrender.on.mock.calls.find(
      ([eventName]) => eventName === 'mousemove',
    )?.[1] as (event: { offsetX: number; offsetY: number }) => void;
    handler({ offsetX: 42, offsetY: 84 });

    expect(chart.dispatchAction).toHaveBeenCalledWith({
      type: 'showTip',
      seriesIndex: 1,
      dataIndex: 1,
    });
    chart.dispatchAction.mockClear();
    handler({ offsetX: 42, offsetY: 100 });
    expect(chart.dispatchAction).not.toHaveBeenCalled();

    unmount();
    expect(zrender.off).toHaveBeenCalledWith('mousemove', handler);
    expect(zrender.off).toHaveBeenCalledWith('click', handler);
  });

  it('uses formatted values in the tooltip', () => {
    const chart = { on: vi.fn(), off: vi.fn(), isDisposed: vi.fn(() => false) };
    vi.mocked(mapPxTableToChartDataset).mockReturnValue({
      ...mockDataset,
      formattedValues: [{ men: '10', women: '12.35' }],
    });
    vi.mocked(useEChartOption).mockReturnValue({
      divRef: { current: null },
      chartRef: { current: chart as unknown as echarts.EChartsType },
      estimatedLegendHeight: null,
    });

    renderChart();

    const mouseOverHandler = chart.on.mock.calls.find(
      ([eventName]) => eventName === 'mouseover',
    )?.[1] as (params: { componentType: string; seriesIndex: number }) => void;
    mouseOverHandler({ componentType: 'series', seriesIndex: 1 });

    const option = vi.mocked(useEChartOption).mock.calls[0][0];
    const formatter = getTooltipFormatter(option);
    const html = formatter?.([
      {
        axisValueLabel: '2024',
        dataIndex: 0,
        seriesIndex: 1,
        seriesName: 'Women',
        data: { men: 10, women: 12.345 },
      },
    ]);

    expect(html).toContain('Women: <strong>12.35</strong>');
    expect(html).not.toContain('<strong>12.35 persons</strong>');
    expect(html).not.toContain('Women: 12.345');
  });

  describe('legends', () => {
    it('shows a "Show more" button on small screens with more than 5 series', () => {
      vi.mocked(mapPxTableToChartDataset).mockReturnValue({
        ...mockDataset,
        series: ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => ({
          key,
          name: key.toUpperCase(),
        })),
      });

      renderChart({ screenSize: 'small' });

      expect(
        screen.getByRole('button', { name: /Show More/i }),
      ).toBeInTheDocument();
    });

    it('does not show a "Show more" button on large screens', () => {
      vi.mocked(mapPxTableToChartDataset).mockReturnValue({
        ...mockDataset,
        series: ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => ({
          key,
          name: key.toUpperCase(),
        })),
      });

      renderChart({ screenSize: 'large' });

      expect(
        screen.queryByRole('button', { name: /Show More/i }),
      ).not.toBeInTheDocument();
    });

    it('does not show a "Show more" button on small screens with 5 or fewer series', () => {
      renderChart({ screenSize: 'small' });

      expect(
        screen.queryByRole('button', { name: /Show More/i }),
      ).not.toBeInTheDocument();
    });

    it('toggles the legend expansion state', () => {
      vi.mocked(mapPxTableToChartDataset).mockReturnValue({
        ...mockDataset,
        series: ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => ({
          key,
          name: key.toUpperCase(),
        })),
      });

      renderChart({ screenSize: 'small' });
      const showMoreButton = screen.getByRole('button', {
        name: /Show More/i,
      });

      fireEvent.click(showMoreButton);
      expect(
        screen.getByRole('button', { name: /Show Less/i }),
      ).toBeInTheDocument();

      fireEvent.click(showMoreButton);
      expect(
        screen.getByRole('button', { name: /Show More/i }),
      ).toBeInTheDocument();
    });
  });

  describe('LegendToggleButton', () => {
    it('renders the collapsed label and icon', () => {
      const { container } = render(
        <LegendToggleButton
          onClick={vi.fn()}
          text="Show More"
          isExpanded={false}
        />,
      );

      expect(
        screen.getByRole('button', { name: /Show More/i }),
      ).toBeInTheDocument();
      expect(container.querySelector('button svg path')).toHaveAttribute(
        'd',
        Icons.ChevronDown.props.d,
      );
    });

    it('renders the expanded label and icon', () => {
      const { container } = render(
        <LegendToggleButton
          onClick={vi.fn()}
          text="Show Less"
          isExpanded={true}
        />,
      );

      expect(
        screen.getByRole('button', { name: /Show Less/i }),
      ).toBeInTheDocument();
      expect(container.querySelector('button svg path')).toHaveAttribute(
        'd',
        Icons.ChevronUp.props.d,
      );
    });
  });

  it('renders empty state when multiple units are selected', () => {
    vi.mocked(checkMultipleUnits).mockReturnValue(true);

    renderChart();

    expect(screen.getByText('Cannot display chart')).toBeInTheDocument();
  });
});
