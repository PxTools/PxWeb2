import { fireEvent, render } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, useNavigate } from 'react-router';

import Presentation from './Presentation';
import classes from './Presentation.module.scss';
import type { PxTable } from '@pxweb2/pxweb2-ui';
import { DataViewModeType } from '../../context/DataViewModeType';

const mockSetHasExplicitChartPivot = vi.hoisted(() => vi.fn());
const mockFetchState = vi.hoisted(() => ({
  hasExplicitChartPivot: false,
  fetchTableData: vi.fn(),
}));
const mockSelection = vi.hoisted(() => ({
  selectedVBValues: [] as { id: string; values: string[] }[],
  getNumberOfSelectedValues: vi.fn(() => 0),
}));
const { table, mockLineChart, mockBarChart, mockT, mockApp, mockPivotToChart } =
  vi.hoisted(() => ({
    table: {
      metadata: {
        id: '1',
        language: 'en',
        availableLanguages: ['en'],
        label: 'Test table',
        updated: new Date('2026-01-01'),
        source: '',
        infofile: '',
        decimals: 0,
        officialStatistics: false,
        aggregationAllowed: false,
        contents: '',
        descriptionDefault: false,
        matrix: '',
        subjectCode: '',
        subjectArea: '',
        variables: [],
        contacts: [],
        definitions: {},
        notes: [],
      },
      data: { cube: {}, variableOrder: [], isLoaded: true },
      stub: [],
      heading: [],
    } satisfies PxTable,
    mockLineChart: vi.fn(
      (props: { numberFormatter: (value: number) => string }) => {
        void props.numberFormatter;
        return null;
      },
    ),
    mockBarChart: vi.fn(
      (props: {
        numberFormatter: (value: number) => string;
        orientation?: string;
      }) => {
        void props.numberFormatter;
        return (
          <div data-testid={`bar-chart-${props.orientation ?? 'vertical'}`} />
        );
      },
    ),
    mockT: vi.fn((key: string, options?: { value: string }) =>
      options ? `${key}:${options.value}` : key,
    ),
    mockApp: {
      isMobile: false,
      screenSize: 'large',
      getSavedQueryId: () => '',
    },
    mockPivotToChart: vi.fn(),
  }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: mockT, i18n: { language: 'en' } }),
}));
vi.mock('../../util/config/getConfig', () => ({
  getConfig: () => ({ features: { chartEnabled: true } }),
}));

vi.mock('../../context/useApp', () => ({
  default: () => mockApp,
}));
vi.mock('../../context/useTableData', () => {
  const tableData = {
    data: table,
    isFadingTable: false,
    setIsFadingTable: vi.fn(),
    pivotToDesktop: vi.fn(),
    pivotToChart: mockPivotToChart,
    setHasExplicitChartPivot: mockSetHasExplicitChartPivot,
    setChart: vi.fn(),
  };
  return { default: () => ({ ...tableData, ...mockFetchState }) };
});
vi.mock('../../context/useVariables', () => {
  const variables = {
    pxTableMetadata: table.metadata,
    hasLoadedInitialSelection: true,
    isLoadingMetadata: false,
    isMatrixSizeAllowed: true,
  };
  return { default: () => ({ ...variables, ...mockSelection }) };
});
vi.mock('@uidotdev/usehooks', () => ({
  useDebounce: <T,>(value: T) => value,
}));
vi.mock('../ContentTop/ContentTop', () => ({
  ContentTop: () => null,
}));
vi.mock('@pxweb2/pxweb2-ui', () => ({
  Table: () => <table aria-label="Test table" />,
  LineChart: mockLineChart,
  BarChart: mockBarChart,
  EmptyState: () => null,
  LocalAlert: () => null,
}));

type ScrollDimensions = {
  scrollWidth: number;
  clientWidth: number;
  scrollLeft: number;
};

function setScrollDimensions(
  element: HTMLDivElement,
  dimensions: ScrollDimensions,
) {
  Object.defineProperties(element, {
    scrollWidth: { configurable: true, value: dimensions.scrollWidth },
    clientWidth: { configurable: true, value: dimensions.clientWidth },
    scrollLeft: { configurable: true, value: dimensions.scrollLeft },
  });
}

function expectGradients(
  element: HTMLDivElement,
  leftHidden: boolean,
  rightHidden: boolean,
) {
  expect(element.classList.contains(classes.hidegradientLeft)).toBe(leftHidden);
  expect(element.classList.contains(classes.hidegradientRight)).toBe(
    rightHidden,
  );
}

function renderPresentation(
  dimensions: ScrollDimensions = {
    scrollWidth: 1000,
    clientWidth: 500,
    scrollLeft: 0,
  },
  initialEntry = '/',
) {
  // jsdom has no layout; provide dimensions before the mount effect runs.
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(
    dimensions.scrollWidth,
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
    dimensions.clientWidth,
  );
  vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'get').mockReturnValue(
    dimensions.scrollLeft,
  );

  const result = render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Presentation
        selectedTabId="1"
        isExpanded={false}
        setIsExpanded={vi.fn()}
      />
    </MemoryRouter>,
  );
  const tableContainer = result.container.querySelector<HTMLDivElement>(
    `.${classes.tableContainer}`,
  );
  const gradientContainer = result.container.querySelector<HTMLDivElement>(
    `.${classes.gradientContainer}`,
  );

  if (!tableContainer || !gradientContainer) {
    throw new Error(
      'Presentation must render the table and gradient containers',
    );
  }

  if (initialEntry === '/') {
    expect(
      result.getByRole('table', { name: 'Test table' }),
    ).toBeInTheDocument();
  } else {
    expect(
      result.container.querySelector('table[aria-label="Test table"]'),
    ).toBeInTheDocument();
  }

  return { ...result, tableContainer, gradientContainer };
}

describe('Presentation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockLineChart.mockClear();
    mockBarChart.mockClear();
    mockT.mockClear();
    mockPivotToChart.mockClear();
    mockSetHasExplicitChartPivot.mockClear();
    mockFetchState.hasExplicitChartPivot = false;
    mockFetchState.fetchTableData.mockReset();
    mockSelection.selectedVBValues = [];
    mockSelection.getNumberOfSelectedValues.mockReset().mockReturnValue(0);
    mockApp.isMobile = false;
  });

  it('renders the table and gradient containers', () => {
    const { tableContainer, gradientContainer } = renderPresentation();
    expect(tableContainer).toBeInTheDocument();
    expect(gradientContainer).toBeInTheDocument();
  });

  it('resets the explicit chart pivot only when the view changes, including history navigation', () => {
    function NavigationControls() {
      const navigate = useNavigate();
      return (
        <>
          <button onClick={() => navigate('?view=linechart&other=value')}>
            Same view
          </button>
          <button onClick={() => navigate('?view=barchart')}>Bar chart</button>
          <button onClick={() => navigate('?view=table')}>Table</button>
          <button onClick={() => navigate(-1)}>Back</button>
          <button onClick={() => navigate(1)}>Forward</button>
        </>
      );
    }

    const { getByText } = render(
      <MemoryRouter initialEntries={['/?view=linechart']}>
        <Presentation
          selectedTabId="1"
          isExpanded={false}
          setIsExpanded={vi.fn()}
        />
        <NavigationControls />
      </MemoryRouter>,
    );

    mockFetchState.fetchTableData.mockClear();
    expect(mockSetHasExplicitChartPivot).not.toHaveBeenCalled();
    fireEvent.click(getByText('Same view'));
    expect(mockSetHasExplicitChartPivot).not.toHaveBeenCalled();

    fireEvent.click(getByText('Bar chart'));
    expect(mockSetHasExplicitChartPivot).toHaveBeenCalledTimes(1);
    fireEvent.click(getByText('Table'));
    expect(mockSetHasExplicitChartPivot).toHaveBeenCalledTimes(2);
    fireEvent.click(getByText('Back'));
    expect(mockSetHasExplicitChartPivot).toHaveBeenCalledTimes(3);
    fireEvent.click(getByText('Forward'));
    expect(mockSetHasExplicitChartPivot).toHaveBeenCalledTimes(4);
    expect(mockSetHasExplicitChartPivot.mock.calls).toEqual([
      [false],
      [false],
      [false],
      [false],
    ]);
    expect(mockFetchState.fetchTableData).not.toHaveBeenCalled();
  });

  it('uses the current chart pivot and fetch callback only when the selection changes', () => {
    mockSelection.getNumberOfSelectedValues.mockReturnValue(1);
    const view = () => (
      <MemoryRouter initialEntries={['/?view=linechart']}>
        <Presentation
          selectedTabId="1"
          isExpanded={false}
          setIsExpanded={vi.fn()}
        />
      </MemoryRouter>
    );
    const { rerender } = render(view());

    mockSelection.selectedVBValues = [{ id: 'a', values: ['1'] }];
    rerender(view());
    expect(mockFetchState.fetchTableData).toHaveBeenLastCalledWith(
      '1',
      { language: 'en' },
      DataViewModeType.Chart,
      false,
    );

    mockFetchState.fetchTableData.mockClear();
    mockFetchState.hasExplicitChartPivot = true;
    const oldFetch = mockFetchState.fetchTableData;
    mockFetchState.fetchTableData = vi.fn();
    rerender(view());
    expect(mockFetchState.fetchTableData).not.toHaveBeenCalled();

    mockSelection.selectedVBValues = [{ id: 'a', values: ['2'] }];
    rerender(view());
    expect(mockFetchState.fetchTableData).toHaveBeenLastCalledWith(
      '1',
      { language: 'en' },
      DataViewModeType.Chart,
      true,
    );
    expect(oldFetch).not.toHaveBeenCalled();

    mockSelection.selectedVBValues = [{ id: 'a', values: ['3'] }];
    rerender(view());
    expect(mockFetchState.fetchTableData).toHaveBeenLastCalledWith(
      '1',
      { language: 'en' },
      DataViewModeType.Chart,
      true,
    );
  });

  it('does not preserve the previous pivot when the view and selection change together', () => {
    mockSelection.getNumberOfSelectedValues.mockReturnValue(1);
    mockFetchState.hasExplicitChartPivot = true;

    function ChangeViewAndSelection() {
      const navigate = useNavigate();
      return (
        <button
          onClick={() => {
            mockSelection.selectedVBValues = [{ id: 'a', values: ['1'] }];
            navigate('?view=barchart');
          }}
        >
          Change view and selection
        </button>
      );
    }

    const { getByText } = render(
      <MemoryRouter initialEntries={['/?view=linechart']}>
        <Presentation
          selectedTabId="1"
          isExpanded={false}
          setIsExpanded={vi.fn()}
        />
        <ChangeViewAndSelection />
      </MemoryRouter>,
    );

    fireEvent.click(getByText('Change view and selection'));
    expect(mockFetchState.fetchTableData).toHaveBeenCalledTimes(1);
    expect(mockFetchState.fetchTableData).toHaveBeenCalledWith(
      '1',
      { language: 'en' },
      DataViewModeType.Chart,
      false,
    );
  });

  it('never preserves a chart pivot when fetching table data', () => {
    mockSelection.getNumberOfSelectedValues.mockReturnValue(1);
    mockFetchState.hasExplicitChartPivot = true;
    const view = () => (
      <MemoryRouter>
        <Presentation
          selectedTabId="1"
          isExpanded={false}
          setIsExpanded={vi.fn()}
        />
      </MemoryRouter>
    );
    const { rerender } = render(view());

    mockSelection.selectedVBValues = [{ id: 'a', values: ['1'] }];
    rerender(view());
    expect(mockFetchState.fetchTableData).toHaveBeenCalledWith(
      '1',
      { language: 'en' },
      DataViewModeType.DesktopTable,
      false,
    );
  });

  it('removes its resize listener on rerender and unmount', () => {
    const addListener = vi.spyOn(window, 'addEventListener');
    const removeListener = vi.spyOn(window, 'removeEventListener');
    const { rerender, unmount } = renderPresentation();

    for (let index = 0; index < 3; index += 1) {
      rerender(
        <MemoryRouter>
          <Presentation
            selectedTabId="1"
            isExpanded={false}
            setIsExpanded={vi.fn()}
          />
        </MemoryRouter>,
      );
    }
    unmount();

    const listeners = addListener.mock.calls
      .filter(
        ([type, listener]) =>
          type === 'resize' &&
          typeof listener === 'function' &&
          listener.name === 'checkScrollAndGradient',
      )
      .map(([, listener]) => listener);
    expect(listeners.length).toBeGreaterThan(1);
    for (const listener of listeners) {
      expect(removeListener).toHaveBeenCalledWith('resize', listener);
    }
  });

  it.each([
    { view: 'linechart', chart: mockLineChart },
    { view: 'barchart', chart: mockBarChart },
  ])('passes translated number formatting to the $view', ({ view, chart }) => {
    renderPresentation(undefined, `/?view=${view}`);

    const chartProps = chart.mock.calls[0]?.[0];
    expect(chartProps).toBeDefined();
    if (!chartProps) {
      throw new Error('The selected chart was not rendered');
    }
    const numberFormatter = chartProps.numberFormatter;

    expect(numberFormatter(1234.5)).toBe('number.simple_number:1234.5');
    expect(mockT).toHaveBeenCalledWith('number.simple_number', {
      value: '1234.5',
    });
  });

  it('keeps the chart number formatter stable across presentation rerenders', () => {
    const { rerender } = renderPresentation(undefined, '/?view=linechart');
    const numberFormatter = mockLineChart.mock.lastCall?.[0].numberFormatter;
    expect(numberFormatter).toBeDefined();

    rerender(
      <MemoryRouter initialEntries={['/?view=linechart']}>
        <Presentation
          selectedTabId="1"
          isExpanded={false}
          setIsExpanded={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(mockLineChart.mock.lastCall?.[0].numberFormatter).toBe(
      numberFormatter,
    );
  });

  it('renders the horizontal bar chart with translated number formatting', () => {
    const { getByTestId } = renderPresentation(
      undefined,
      '/?view=horizontalbarchart',
    );

    expect(getByTestId('bar-chart-horizontal')).toBeVisible();
    expect(getByTestId('bar-chart-vertical')).not.toBeVisible();
    const chartProps = mockBarChart.mock.calls.find(
      ([props]) => props.orientation === 'horizontal',
    )?.[0];
    expect(chartProps?.numberFormatter(1234.5)).toBe(
      'number.simple_number:1234.5',
    );
  });

  it.each(['linechart', 'barchart', 'horizontalbarchart'])(
    'preserves the %s chart pivot when the screen size changes',
    (view) => {
      const { rerender } = renderPresentation(undefined, `/?view=${view}`);
      mockPivotToChart.mockClear();
      mockApp.isMobile = true;

      rerender(
        <MemoryRouter initialEntries={[`/?view=${view}`]}>
          <Presentation
            selectedTabId="1"
            isExpanded={false}
            setIsExpanded={vi.fn()}
          />
        </MemoryRouter>,
      );

      expect(mockPivotToChart).not.toHaveBeenCalled();
    },
  );

  describe('Presentation gradient handling', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      {
        name: 'content narrower than container',
        scrollWidth: 400,
        scrollLeft: 0,
        leftHidden: true,
        rightHidden: true,
      },
      {
        name: 'content fitting exactly',
        scrollWidth: 500,
        scrollLeft: 0,
        leftHidden: true,
        rightHidden: true,
      },
      {
        name: 'overflow at the 3px tolerance',
        scrollWidth: 503,
        scrollLeft: 0,
        leftHidden: true,
        rightHidden: true,
      },
      {
        name: 'overflow just beyond the 3px tolerance',
        scrollWidth: 504,
        scrollLeft: 0,
        leftHidden: true,
        rightHidden: false,
      },
      {
        name: 'scrollable content at the start',
        scrollWidth: 1000,
        scrollLeft: 0,
        leftHidden: true,
        rightHidden: false,
      },
      {
        name: 'scrollable content in the middle',
        scrollWidth: 1000,
        scrollLeft: 250,
        leftHidden: false,
        rightHidden: false,
      },
      {
        name: 'just before the right-edge tolerance',
        scrollWidth: 1000,
        scrollLeft: 496,
        leftHidden: false,
        rightHidden: false,
      },
      {
        name: 'exactly at the right-edge tolerance',
        scrollWidth: 1000,
        scrollLeft: 497,
        leftHidden: false,
        rightHidden: true,
      },
      {
        name: 'fully scrolled to the right',
        scrollWidth: 1000,
        scrollLeft: 500,
        leftHidden: false,
        rightHidden: true,
      },
    ])(
      'initializes gradients for $name',
      ({ scrollWidth, scrollLeft, leftHidden, rightHidden }) => {
        const { gradientContainer } = renderPresentation({
          scrollWidth,
          clientWidth: 500,
          scrollLeft,
        });

        expectGradients(gradientContainer, leftHidden, rightHidden);
      },
    );

    it.each([
      { event: 'scroll', dispatch: fireEvent.scroll },
      { event: 'resize', dispatch: () => fireEvent.resize(window) },
    ])(
      'updates both gradients on $event through scrolling and fitting states',
      ({ dispatch }) => {
        const { tableContainer, gradientContainer } = renderPresentation();

        expectGradients(gradientContainer, true, false);

        for (const { scrollWidth, scrollLeft, leftHidden, rightHidden } of [
          {
            scrollWidth: 1000,
            scrollLeft: 250,
            leftHidden: false,
            rightHidden: false,
          },
          {
            scrollWidth: 1000,
            scrollLeft: 497,
            leftHidden: false,
            rightHidden: true,
          },
          {
            scrollWidth: 1000,
            scrollLeft: 250,
            leftHidden: false,
            rightHidden: false,
          },
          {
            scrollWidth: 1000,
            scrollLeft: 0,
            leftHidden: true,
            rightHidden: false,
          },
          {
            scrollWidth: 400,
            scrollLeft: 0,
            leftHidden: true,
            rightHidden: true,
          },
          {
            scrollWidth: 1000,
            scrollLeft: 0,
            leftHidden: true,
            rightHidden: false,
          },
        ]) {
          setScrollDimensions(tableContainer, {
            scrollWidth,
            clientWidth: 500,
            scrollLeft,
          });
          dispatch(tableContainer);

          expectGradients(gradientContainer, leftHidden, rightHidden);
        }
      },
    );
  });
});
