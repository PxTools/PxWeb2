import type * as echarts from 'echarts';

import {
  buildDatasetOption,
  buildSeriesOption,
} from '../Utils/chartOptionBuilder';
import { getAdaptiveValueAxisMax } from '../Utils/chartHelper';
import { getBarLegendSymbol } from '../Utils/chartSymbols';
import { getFallbackLegendHeight } from '../Utils/chartLegendHelper';
import type { EChartsDataset } from '../Utils/chartTypes';

export interface CartesianChartOptionParams {
  readonly dataset: EChartsDataset;
  readonly seriesType: 'line' | 'bar';
  readonly isHorizontal: boolean;
  readonly isSmallScreen: boolean;
  readonly isMediumOrSmallerScreen: boolean;
  readonly resolvedColors?: string[];
  readonly visibleLegendData: string[];
  readonly fallbackGridHeight: number;
  readonly xAxisLabelToLegendGap: number;
  readonly staticTitle: string;
  readonly wrappedCategoryAxisName: string;
  readonly wrappedValueAxisName: string;
  readonly axisFontSize: number;
  readonly axisLineHeight: number;
  readonly formatRotatedAxisLabel: (
    value: unknown,
    numberFormatter?: (value: number) => string,
  ) => string;
  readonly formatCategoryYAxisLabel: (value: unknown) => string;
  readonly categoryLabelWidth: number;
  readonly resolvedNumberFormatter: (value: number) => string;
  readonly valueAxisMin:
    number | ((value: { min: number; max: number }) => number);
  readonly tooltipClassName: string;
  readonly valueAxisInterval?: number;
  readonly valueAxisBreak?: { start: number; end: number; gap: string };
  readonly valueAxisZeroBased: boolean;
  readonly formatTooltip: (params: unknown) => string;
}

export function buildCartesianChartOption({
  dataset,
  seriesType,
  isHorizontal,
  isSmallScreen,
  isMediumOrSmallerScreen,
  resolvedColors,
  visibleLegendData,
  fallbackGridHeight,
  xAxisLabelToLegendGap,
  staticTitle,
  wrappedCategoryAxisName,
  wrappedValueAxisName,
  axisFontSize,
  axisLineHeight,
  formatRotatedAxisLabel,
  formatCategoryYAxisLabel,
  categoryLabelWidth,
  resolvedNumberFormatter,
  valueAxisMin,
  tooltipClassName,
  valueAxisInterval,
  valueAxisBreak,
  valueAxisZeroBased,
  formatTooltip,
}: CartesianChartOptionParams): echarts.EChartsOption {
  const fallbackLegendHeight = getFallbackLegendHeight(visibleLegendData);
  const series = buildSeriesOption(dataset, seriesType, resolvedColors).map(
    (seriesOption, index) => ({
      ...seriesOption,
      emphasis: {
        ...seriesOption.emphasis,
        ...(isMediumOrSmallerScreen
          ? { disabled: true }
          : { focus: 'series' as const }),
      },
      encode: isHorizontal
        ? { x: dataset.series[index].key, y: 'name' }
        : { x: 'name', y: dataset.series[index].key },
    }),
  ) as echarts.EChartsOption['series'];

  const valueAxisBreakOptions = valueAxisBreak
    ? {
        breaks: [valueAxisBreak],
        breakArea: { show: false },
      }
    : {};

  return {
    ...buildDatasetOption(dataset),
    grid: {
      top: 0,
      // Initial grid height before any responsive adjustments are applied.
      height: fallbackGridHeight,
      bottom: fallbackLegendHeight + xAxisLabelToLegendGap,
      left: 0,
      right: 0,
      //'same' keeps axis labels inside the grid rect
      outerBoundsMode: 'same',
      // 'all' keeps the axis names inside the grid rect
      outerBoundsContain: 'all',
    },
    title: [
      {
        text: dataset.title,
        left: 'left',
        show: false,
        top: 'top',
      },
      {
        text: dataset.origin,
        subtext: staticTitle,
        left: 'left',
        show: false,
        bottom: '0',
      },
    ],
    xAxis: isHorizontal
      ? {
          type: 'value' as const,
          name: wrappedValueAxisName,
          axisLabel: isSmallScreen
            ? {
                fontSize: axisFontSize,
                margin: 13,
                rotate: 45,
                interval: 0,
                align: 'right',
                lineHeight: axisLineHeight,
                verticalAlign: 'top',
                overflow: 'break',
                hideOverlap: true,
                formatter: (value: string | number) =>
                  formatRotatedAxisLabel(value, resolvedNumberFormatter),
              }
            : {
                fontSize: axisFontSize,
                margin: 13,
                hideOverlap: true,
                formatter: (value: string | number) =>
                  resolvedNumberFormatter(Number(value)),
              },
          nameTextStyle: {
            fontSize: axisFontSize,
            lineHeight: axisLineHeight,
          },
          scale: false,
          min: valueAxisMin,
          max: (value) => getAdaptiveValueAxisMax(value, valueAxisZeroBased),
          axisLine: { show: true },
          axisTick: { show: true, length: 10 },
        }
      : {
          type: 'category' as const,
          name: wrappedCategoryAxisName,
          nameLocation: 'end',
          // Keeps the axis name clear of the rotated labels instead of using a hardcoded nameGap.
          nameMoveOverlap: true,
          nameTextStyle: {
            fontSize: axisFontSize,
            lineHeight: axisLineHeight,
          },
          axisLabel: {
            fontSize: axisFontSize,
            margin: 13,
            rotate: 45,
            interval: 0,
            align: 'right',
            lineHeight: axisLineHeight,
            verticalAlign: 'top',
            overflow: 'break',
            hideOverlap: true,
            formatter: (value: string | number) =>
              formatRotatedAxisLabel(value),
          },
          axisLine: {
            show: true,
            onZero: false,
          },
          axisTick: { show: true, alignWithLabel: true, length: 10 },
        },
    yAxis: isHorizontal
      ? {
          type: 'category' as const,
          name: wrappedCategoryAxisName,
          inverse: true,
          nameLocation: 'start',
          nameTextStyle: {
            fontSize: axisFontSize,
            lineHeight: axisLineHeight,
          },
          axisLabel: {
            fontSize: axisFontSize,
            margin: 13,
            width: Math.max(1, categoryLabelWidth),
            lineHeight: axisLineHeight,
            align: 'right',
            formatter: formatCategoryYAxisLabel,
          },
          axisLine: { show: true, onZero: false },
          axisTick: { show: true, alignWithLabel: true, length: 10 },
        }
      : {
          name: wrappedValueAxisName,
          axisLabel: {
            fontSize: axisFontSize,
            margin: 13,
            formatter: (value: string | number) =>
              resolvedNumberFormatter(Number(value)),
          },
          nameTextStyle: {
            fontSize: axisFontSize,
            lineHeight: axisLineHeight,
          },
          scale: false,
          min: valueAxisMin,
          max: (value) => getAdaptiveValueAxisMax(value, valueAxisZeroBased),
          interval: valueAxisInterval,
          ...valueAxisBreakOptions,
          axisLine: {
            show: true,
            breakLine: false,
          },
          axisTick: { show: true, length: 10 },
        },
    legend: {
      data: visibleLegendData,
      ...(seriesType === 'bar' ? { icon: getBarLegendSymbol() } : {}),
      orient: 'horizontal',
      textStyle: {
        overflow: 'break',
      },
    },
    series,
    tooltip: {
      trigger: 'axis',
      triggerOn: 'mousemove|click|mousewheel',
      confine: true,
      appendToBody: true,
      className: tooltipClassName,
      formatter: formatTooltip,
    },
  };
}
