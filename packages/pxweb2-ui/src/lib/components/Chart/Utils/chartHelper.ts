import { PxTable } from '../../../shared-types/pxTable';
import { VartypeEnum } from '../../../shared-types/vartypeEnum';
import type { ScreenSize } from '../../../types/screenSize';

// Pixel gap between the x-axis labels and the chart legend.
const X_AXIS_LABEL_TO_LEGEND_GAP = 16;
// Height of plot area in pixels for different screen sizes.
const CHART_PLOT_HEIGHT_PX: Record<ScreenSize, number> = {
  xxlarge: 680,
  xlarge: 542,
  large: 528,
  medium: 500,
  small: 400,
  xsmall: 300,
};
// Minimum height of a horizontal category row in pixels.
const MIN_HORIZONTAL_CATEGORY_ROW_HEIGHT_PX = 24;
// Aspect ratio of the chart's height relative to its width (ideal ratio).
const CHART_ASPECT_HEIGHT_PER_WIDTH = 9 / 16;
// Minimum plot height in pixels.
const MIN_PLOT_HEIGHT_PX = 280;
// Offset to subtract from the viewport height to determine the maximum plot height.
const VIEWPORT_HEIGHT_OFFSET_PX = 400;

interface ChartLayoutInput {
  screenSize: ScreenSize;
  isHorizontal: boolean;
  chartWidth: number | null;
  viewportHeight: number | null;
  categoryCount: number;
  categoryLabelHeight: number;
  pixelsPerRem: number;
}

/**
 * Calculates the heights and spacing needed to display a Cartesian chart.
 *
 * When the chart width is known, the plot height starts at 9/16 of that width;
 * otherwise, it uses a default for the screen size. Horizontal charts grow to
 * fit their category rows. Vertical charts are limited by the viewport height
 * when available, but never shrink below the minimum plot height.
 *
 * @param input - The screen size, orientation, measured dimensions, category
 *   count and label height, and pixels per rem. Width and viewport height are
 *   in pixels and may be null before they are measured.
 * @returns The plot height in pixels and rem, fallback and current grid
 *   heights, x-axis label height, and the gap before the legend. Grid heights
 *   use pixels; the fallback is used in the initial ECharts configuration.
 */
export function calculateChartLayout({
  screenSize,
  isHorizontal,
  chartWidth,
  viewportHeight,
  categoryCount,
  categoryLabelHeight,
  pixelsPerRem,
}: ChartLayoutInput) {
  const xAxisLabelsHeight = isHorizontal ? 0 : categoryLabelHeight;
  const horizontalRowHeight = Math.max(
    MIN_HORIZONTAL_CATEGORY_ROW_HEIGHT_PX,
    categoryLabelHeight + 8,
  );
  // Minimum height for horizontal charts based on the number of rows and row height.
  const horizontalMinimumHeightPx =
    categoryCount * horizontalRowHeight + X_AXIS_LABEL_TO_LEGEND_GAP;

  // Fallback plot height for the chart, considering horizontal minimum height if applicable.
  const fallbackPlotHeightPx = isHorizontal
    ? Math.max(CHART_PLOT_HEIGHT_PX[screenSize], horizontalMinimumHeightPx)
    : CHART_PLOT_HEIGHT_PX[screenSize];

  // Base plot height for the chart, calculated from chart width and aspect ratio.
  const basePlotHeightPx =
    chartWidth === null
      ? CHART_PLOT_HEIGHT_PX[screenSize]
      : chartWidth * CHART_ASPECT_HEIGHT_PER_WIDTH;

  const viewportPlotHeightPx =
    viewportHeight === null
      ? basePlotHeightPx
      : Math.min(
          basePlotHeightPx,
          viewportHeight - VIEWPORT_HEIGHT_OFFSET_PX,
        );

  // Select the appropriate chart plot height based on orientation.
  const chartPlotHeightPx = isHorizontal
    ? Math.max(basePlotHeightPx, horizontalMinimumHeightPx)
    : Math.max(MIN_PLOT_HEIGHT_PX, viewportPlotHeightPx);

  return {
    chartPlotHeightPx,
    // Convert chart plot height from pixels to rem units.
    chartPlotHeightRem: chartPlotHeightPx / pixelsPerRem,
    // Fallback grid height accounts for X-axis labels and remains non-negative.
    fallbackGridHeight: Math.max(
      0,
      fallbackPlotHeightPx - X_AXIS_LABEL_TO_LEGEND_GAP + xAxisLabelsHeight,
    ),
    // Grid height for the chart, ensuring it is non-negative and accounts for X-axis labels.
    gridHeight: Math.max(
      0,
      chartPlotHeightPx - X_AXIS_LABEL_TO_LEGEND_GAP + xAxisLabelsHeight,
    ),
    xAxisLabelsHeight,
    xAxisLabelToLegendGap: X_AXIS_LABEL_TO_LEGEND_GAP,
  };
}

function resolveCssVariableValue(
  value: string,
  styles: CSSStyleDeclaration,
  maxDepth = 10,
): string {
  let resolvedValue = value.trim();
  const cssVarPattern = new RegExp(/^var\((--[A-Za-z0-9-_]+)\)$/);

  for (let depth = 0; depth < maxDepth; depth += 1) {
    const match = cssVarPattern.exec(resolvedValue);
    if (!match) {
      break;
    }

    const variableValue = styles.getPropertyValue(match[1]).trim();
    if (!variableValue || variableValue === resolvedValue) {
      break;
    }

    resolvedValue = variableValue;
  }

  return resolvedValue;
}

type ChartCssValues = {
  chartColors: string[] | undefined;
  axisColor: string | undefined;
  fontColor: string | undefined;
};
export function getChartCssVariables(): ChartCssValues | undefined {
  if (globalThis.window === undefined || globalThis.document === undefined) {
    return undefined;
  }

  const styles = getComputedStyle(globalThis.document.documentElement);
  const csvColorList = styles
    .getPropertyValue('--px-color-chart-series')
    .trim();
  let parsedColors: string[] = [];

  if (csvColorList) {
    parsedColors = csvColorList
      .split(',')
      .map((color) => resolveCssVariableValue(color, styles))
      .map((color) => color.trim())
      .filter(Boolean);
  }

  const axisColor = styles.getPropertyValue('--px-color-border-default').trim();
  const fontColor = styles.getPropertyValue('--px-color-text-default').trim();

  return {
    chartColors: parsedColors.length > 0 ? parsedColors : undefined,
    axisColor: axisColor
      ? resolveCssVariableValue(axisColor, styles)
      : undefined,
    fontColor: fontColor
      ? resolveCssVariableValue(fontColor, styles)
      : undefined,
  };
}

/**
 * Rounds a positive number up to a nearby convenient value, such as 2, 5, or
 * 10, to make chart-axis labels easier to read. Non-positive or non-finite
 * values use `1` as a safe default.
 *
 * @param value - The number to round.
 * @returns A convenient rounded number, or `1` when the input is invalid or
 *   not positive.
 */
function getNiceNumber(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }

  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const fraction = value / base;

  if (fraction <= 1) {
    return 1 * base;
  }
  if (fraction <= 2) {
    return 2 * base;
  }
  if (fraction <= 5) {
    return 5 * base;
  }
  return 10 * base;
}

/**
 * Chooses a convenient rounding step based on the size of the data range.
 * A zero-based axis uses a smaller step so it can show more intervals.
 *
 * @param min - The lower bound of the range used to calculate the step.
 * @param max - The upper bound of the range used to calculate the step.
 * @param zeroBased - Whether the axis starts at zero; defaults to `false`.
 * @returns A rounded step size suitable for axis limits or tick marks.
 */
function getAdaptiveSnapUnit(
  min: number,
  max: number,
  zeroBased = false,
): number {
  const span = Math.max(max - min, 1);
  const stepCount = zeroBased ? 6 : 3;

  return getNiceNumber(span / stepCount);
}

const Y_AXIS_BREAK_GAP = '13%';

/**
 * Calculates a readable lower limit for the value-axis by adding a small margin
 * below the smallest data value and rounding down to a convenient step.
 * When all values are non-negative, the limit will not go below zero.
 *
 * @param value - The data range, with `min` as its lowest value and `max` as
 *   its highest value.
 * @returns The rounded lower limit to use for the value-axis.
 */
export function getAdaptiveValueAxisMin(value: {
  min: number;
  max: number;
}): number {
  const min = Number(value.min);
  const max = Number(value.max);
  const span = Math.max(max - min, 1);
  const pad = span * 0.03;
  const snap = getAdaptiveSnapUnit(min, max);
  const paddedMin = min - pad;
  const roundedMin = Math.floor(paddedMin / snap) * snap;

  // Keep non-negative axes non-negative.
  if (min >= 0) {
    return Math.max(0, roundedMin);
  }
  return roundedMin;
}

/**
 * Calculates a readable upper limit for the value-axis by adding a small margin
 * above the largest data value and rounding it up to a convenient step.
 *
 * @param value - The data range, with `min` as its lowest value and `max` as
 *   its highest value.
 * @param zeroBased - Whether to calculate the range as starting at zero when
 *   all data values are non-negative.
 * @returns The rounded upper limit to use for the value-axis.
 */
export function getAdaptiveValueAxisMax(
  value: {
    min: number;
    max: number;
  },
  zeroBased: boolean,
): number {
  const valueMin = Number(value.min);
  let min = valueMin;

  if (zeroBased && valueMin >= 0) {
    min = 0;
  }

  const max = Number(value.max);
  const span = Math.max(max - min, 1);
  const pad = span * 0.03;
  const snap = getAdaptiveSnapUnit(min, max, zeroBased);
  const paddedMax = max + pad;

  return Math.ceil(paddedMax / snap) * snap;
}

/**
 * Chooses a clean interval for value-axis tick marks based on the data range.
 * The interval is rounded to a convenient value so the axis is easier to read.
 *
 * @param value - The data range, with `min` as its lowest value and `max` as
 *   its highest value.
 * @returns The numeric distance between consecutive y-axis tick marks.
 */
export function getAdaptiveValueAxisInterval(value: {
  min: number;
  max: number;
}): number {
  const min = Number(value.min);
  const max = Number(value.max);

  return getAdaptiveSnapUnit(min, max);
}

/**
 * Creates a visual break on the value-axis when all values are positive and the
 * adaptive axis minimum is above zero. The break skips the empty range between
 * zero and that minimum so the chart can focus on the data.
 *
 * @param value - The data range, with `min` as its lowest value and `max` as
 *   its highest value.
 * @returns The break range (`start` and `end`) and its visual gap size, or
 *   `undefined` when a break is not appropriate.
 */
export function getValueAxisBreak(value: {
  min: number;
  max: number;
}): { start: number; end: number; gap: string } | undefined {
  const lowestValue = Number(value.min);
  const highestValue = Number(value.max);
  if (!Number.isFinite(lowestValue) || lowestValue <= 0) {
    return undefined;
  }

  const adaptiveMin = getAdaptiveValueAxisMin({
    min: lowestValue,
    max: highestValue,
  });

  if (adaptiveMin <= 0) {
    return undefined;
  }

  return {
    start: 0,
    end: adaptiveMin,
    gap: Y_AXIS_BREAK_GAP,
  };
}

// Check if the contents variable has multiple units selected.
// If so, we cannot display the chart since the y-axis will be ambiguous.
export function checkMultipleUnits(pxtable: PxTable): boolean {
  const contentsVariable = pxtable.metadata.variables.find(
    (variable) => variable.type === VartypeEnum.CONTENTS_VARIABLE,
  );

  if (!contentsVariable || contentsVariable.values.length < 2) {
    return false;
  }

  const units = contentsVariable.values
    .map((value) => value.contentInfo?.unit)
    .filter((unit): unit is NonNullable<typeof unit> => unit !== undefined);

  if (units.length < 2) {
    return false;
  }

  return units.some((unit) => unit !== units[0]);
}
