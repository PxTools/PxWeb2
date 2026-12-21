import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { i18n } from 'i18next';

import {
  TableDataContext,
  TableDataContextType,
  TableDataProvider,
} from './TableDataProvider';
import { DataViewModeType } from './DataViewModeType';
import { PivotType } from './PivotType';
import { SavedQueriesService, TablesService } from '@pxweb2/pxweb2-api-client';
import { mapJsonStat2Response } from '../../mappers/JsonStat2ResponseMapper';
import {
  addFormattingToPxTable,
  initStubAndHeadingChart,
  initStubAndHeadingDesktop,
  initStubAndHeadingMobile,
} from './TableDataProviderUtils';
import { PxTable, VartypeEnum } from '@pxweb2/pxweb2-ui';
import { mapPxTableToChartDataset } from '../../../../pxweb2-ui/src/lib/components/Chart/Utils/chartDataMapper';

const mockVariables = vi.hoisted(() => ({
  getUniqueIds: vi.fn((): string[] => []),
  getSelectedCodelistById: vi.fn<(id: string) => string | undefined>(),
  getSelectedValuesByIdSorted: vi.fn<(id: string) => string[]>(() => []),
}));

vi.mock('./useVariables', () => ({
  default: () => ({
    hasLoadedInitialSelection: false,
    ...mockVariables,
    pxTableMetadata: undefined,
  }),
}));

vi.mock('../../mappers/JsonStat2ResponseMapper', () => ({
  mapJsonStat2Response: vi.fn(),
}));

vi.mock('./TableDataProviderUtils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('./TableDataProviderUtils')>();

  return {
    ...actual,
    addFormattingToPxTable: vi.fn(async () => true),
    initStubAndHeadingDesktop: vi.fn(),
    initStubAndHeadingMobile: vi.fn(),
    initStubAndHeadingChart: vi.fn(),
  };
});

vi.mock('@pxweb2/pxweb2-api-client', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@pxweb2/pxweb2-api-client')>();

  return {
    ...actual,
    SavedQueriesService: {
      ...actual.SavedQueriesService,
      runSaveQuery: vi.fn(),
    },
    TablesService: {
      ...actual.TablesService,
      getTableDataByPost: vi.fn(),
    },
  };
});

type ProbeProps = {
  mode: DataViewModeType;
  onDataChange: (data: PxTable | undefined) => void;
  refetchAfterFirstData?: boolean;
};

function ProviderProbe({
  mode,
  onDataChange,
  refetchAfterFirstData = false,
}: ProbeProps) {
  const context = React.useContext(TableDataContext);
  const hasRequestedRef = React.useRef(false);
  const hasRefetchedRef = React.useRef(false);

  React.useEffect(() => {
    if (context?.data !== undefined) {
      onDataChange(context.data);
    }
  }, [context?.data, onDataChange]);

  React.useEffect(() => {
    if (context && !hasRequestedRef.current) {
      hasRequestedRef.current = true;
      context.fetchSavedQuery(
        'saved-query-id',
        {
          language: 'en',
        } as i18n,
        mode,
      );
    }
  }, [context, mode]);

  React.useEffect(() => {
    if (context?.data && refetchAfterFirstData && !hasRefetchedRef.current) {
      hasRefetchedRef.current = true;
      void context.fetchSavedQuery(
        'saved-query-id',
        {
          language: 'en',
        } as i18n,
        mode,
      );
    }
  }, [context, mode, refetchAfterFirstData]);

  return null;
}

function createPxTable(): PxTable {
  const desktopStub = {
    id: 'desktopStub',
    label: 'Desktop stub',
    mandatory: false,
    type: VartypeEnum.REGULAR_VARIABLE,
    values: [{ code: '1', label: 'One' }],
  };

  const desktopHeading = {
    id: 'desktopHeading',
    label: 'Desktop heading',
    mandatory: false,
    type: VartypeEnum.REGULAR_VARIABLE,
    values: [{ code: '1', label: 'One' }],
  };

  const mobileStub = {
    id: 'mobileStub',
    label: 'Mobile stub',
    mandatory: false,
    type: VartypeEnum.GEOGRAPHICAL_VARIABLE,
    values: [{ code: '1', label: 'One' }],
  };

  const chartStub = {
    id: 'chartStub',
    label: 'Chart stub',
    mandatory: false,
    type: VartypeEnum.TIME_VARIABLE,
    values: [{ code: '1', label: 'One' }],
  };

  const chartHeading = {
    id: 'chartHeading',
    label: 'Chart heading',
    mandatory: false,
    type: VartypeEnum.CONTENTS_VARIABLE,
    values: [{ code: '1', label: 'One' }],
  };

  return {
    metadata: {
      id: 'table-id',
      language: 'en',
      label: 'Table',
      updated: new Date(2023, 0, 1),
      source: '',
      infofile: '',
      decimals: 0,
      officialStatistics: false,
      aggregationAllowed: true,
      contents: '',
      descriptionDefault: false,
      matrix: '',
      subjectCode: '',
      subjectArea: '',
      contacts: [],
      definitions: {},
      notes: [],
      availableLanguages: [],
      variables: [
        desktopStub,
        desktopHeading,
        mobileStub,
        chartStub,
        chartHeading,
      ],
    },
    data: {
      cube: {},
      variableOrder: [],
      isLoaded: true,
    },
    stub: [desktopStub],
    heading: [desktopHeading],
  };
}

describe('TableDataProvider explicit chart pivot state', () => {
  it('shares and resets the explicit chart pivot flag', () => {
    let context: TableDataContextType | undefined;

    function Consumer() {
      context = React.useContext(TableDataContext);
      return null;
    }

    render(
      <TableDataProvider>
        <Consumer />
      </TableDataProvider>,
    );

    expect(context!.hasExplicitChartPivot).toBe(false);
    act(() => context!.setHasExplicitChartPivot(true));
    expect(context!.hasExplicitChartPivot).toBe(true);
    act(() => context!.setHasExplicitChartPivot(false));
    expect(context!.hasExplicitChartPivot).toBe(false);
  });
});

describe('TableDataProvider initializeStubAndHeading callbacks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVariables.getUniqueIds.mockReset().mockReturnValue([]);
    mockVariables.getSelectedCodelistById
      .mockReset()
      .mockReturnValue(undefined);
    mockVariables.getSelectedValuesByIdSorted.mockReset().mockReturnValue([]);

    vi.mocked(SavedQueriesService.runSaveQuery).mockResolvedValue('mock-data');

    vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
      stubOrderDesktop: ['desktopStub'],
      headingOrderDesktop: ['desktopHeading'],
    });

    vi.mocked(initStubAndHeadingMobile).mockReturnValue({
      stubOrderMobile: ['mobileStub', 'desktopStub'],
      headingOrderMobile: [],
    });

    vi.mocked(initStubAndHeadingChart).mockReturnValue({
      stubOrderChart: ['chartStub'],
      headingOrderChart: ['chartHeading'],
    });
  });

  it.each([
    { mode: DataViewModeType.Chart, action: 'auto' },
    { mode: DataViewModeType.Chart, action: 'clockwise' },
    { mode: DataViewModeType.Chart, action: 'manual' },
    { mode: DataViewModeType.DesktopTable, action: 'auto' },
    { mode: DataViewModeType.DesktopTable, action: 'clockwise' },
    { mode: DataViewModeType.DesktopTable, action: 'manual' },
  ])('tracks $action pivots only in chart mode', async ({ mode, action }) => {
    vi.mocked(mapJsonStat2Response).mockReturnValue(createPxTable());
    let context: TableDataContextType | undefined;

    function Consumer() {
      context = React.useContext(TableDataContext);
      return null;
    }

    render(
      <TableDataProvider>
        <Consumer />
      </TableDataProvider>,
    );

    await act(async () => {
      context!.fetchSavedQuery(
        'saved-query-id',
        { language: 'en' } as i18n,
        mode,
      );
    });

    act(() => {
      if (action === 'manual') {
        context!.pivotManual(['desktopHeading'], ['desktopStub'], false);
      } else {
        context!.pivot(
          action === 'auto' ? PivotType.Auto : PivotType.Clockwise,
        );
      }
    });

    expect(context!.hasExplicitChartPivot).toBe(
      mode === DataViewModeType.Chart,
    );
  });

  it.each(
    ['cached', 'merged', 'codelist', 'variable'].flatMap((refresh) =>
      ['auto', 'clockwise', 'manual'].map((action) => ({ refresh, action })),
    ),
  )(
    'preserves a $action chart pivot on a $refresh filter update',
    async ({ refresh, action }) => {
      const initialTable = createPxTable();
      const axis = initialTable.metadata.variables.find(
        (variable) => variable.id === 'chartStub',
      )!;
      const series = initialTable.metadata.variables.find(
        (variable) => variable.id === 'chartHeading',
      )!;
      axis.values = [
        { code: '1', label: 'One' },
        { code: '2', label: 'Two' },
      ];
      series.values = [
        { code: '1', label: 'One' },
        { code: '2', label: 'Two' },
      ];
      initialTable.metadata.variables = [axis, series];
      initialTable.stub = [axis];
      initialTable.heading = [series];
      initialTable.data.variableOrder = [axis.id, series.id];
      initialTable.data.cube = {
        '1': { '1': { value: 1 }, '2': { value: 2 } },
        '2': { '1': { value: 3 }, '2': { value: 4 } },
      };
      if (action === 'auto') {
        initialTable.stub = [series];
        initialTable.heading = [axis];
      }

      const updatedTable = structuredClone(initialTable);
      if (refresh === 'merged') {
        updatedTable.metadata.variables[1].values.push({
          code: '3',
          label: 'Three',
        });
        updatedTable.data.cube = {
          '1': { '3': { value: 5 } },
          '2': { '3': { value: 6 } },
        };
      } else if (refresh === 'codelist' || refresh === 'variable') {
        updatedTable.metadata.variables[1].values = [
          { code: '1', label: 'One' },
        ];
        if (refresh === 'variable') {
          updatedTable.metadata.variables.push({
            id: 'newVariable',
            label: 'New variable',
            mandatory: false,
            type: VartypeEnum.REGULAR_VARIABLE,
            values: [{ code: '1', label: 'One' }],
          });
        }
      }

      vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
        stubOrderDesktop: [axis.id],
        headingOrderDesktop: [series.id],
      });
      vi.mocked(initStubAndHeadingMobile).mockReturnValue({
        stubOrderMobile: [axis.id, series.id],
        headingOrderMobile: [],
      });
      vi.mocked(mapJsonStat2Response)
        .mockReturnValueOnce(initialTable)
        .mockReturnValue(updatedTable);
      vi.mocked(TablesService.getTableDataByPost).mockResolvedValue(
        'mock-data',
      );
      mockVariables.getUniqueIds.mockReturnValue(
        refresh === 'variable'
          ? [axis.id, series.id, 'newVariable']
          : [axis.id, series.id],
      );
      mockVariables.getSelectedValuesByIdSorted.mockImplementation((id) =>
        id === axis.id ? ['1', '2'] : refresh === 'merged' ? ['1', '3'] : ['1'],
      );

      let context: TableDataContextType | undefined;
      function ContextProbe() {
        context = React.useContext(TableDataContext);
        return null;
      }
      render(
        <TableDataProvider>
          <ContextProbe />
        </TableDataProvider>,
      );
      const language = { language: 'en' } as i18n;
      await act(async () => {
        context!.fetchSavedQuery(
          'saved-query-id',
          language,
          DataViewModeType.Chart,
        );
      });
      act(() => {
        if (action === 'manual') {
          context!.pivotManual([axis.id], [series.id], false);
        } else {
          context!.pivot(
            action === 'auto' ? PivotType.Auto : PivotType.Clockwise,
          );
        }
      });
      const expectedStub = action === 'auto' ? axis.id : series.id;
      const expectedHeading = action === 'auto' ? series.id : axis.id;
      expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
        expectedStub,
      ]);

      if (refresh === 'codelist') {
        mockVariables.getSelectedCodelistById.mockImplementation((id) =>
          id === axis.id ? 'new-codelist' : undefined,
        );
      }

      await act(async () => {
        context!.fetchTableData(
          'table-id',
          language,
          DataViewModeType.Chart,
          true,
        );
      });
      await waitFor(() => {
        expect(
          context!.data?.stub[0]?.values.map((value) => value.code),
        ).toEqual(
          expectedStub === axis.id
            ? ['1', '2']
            : refresh === 'merged'
              ? ['1', '3']
              : ['1'],
        );
      });

      expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
        expectedStub,
      ]);
      expect(context!.data!.heading.map((variable) => variable.id)).toEqual(
        refresh === 'variable'
          ? [expectedHeading, 'newVariable']
          : [expectedHeading],
      );
      expect(TablesService.getTableDataByPost).toHaveBeenCalledTimes(
        refresh === 'cached' ? 0 : 1,
      );
      expect(initStubAndHeadingChart).not.toHaveBeenCalled();
    },
  );

  it.each([
    { scenario: 'codelist', preservePivot: false, expectedStub: 'chartStub' },
    { scenario: 'language', preservePivot: true, expectedStub: 'chartHeading' },
    { scenario: 'new table', preservePivot: true, expectedStub: 'chartStub' },
  ])(
    'uses the correct chart orders for a $scenario refresh',
    async ({ scenario, preservePivot, expectedStub }) => {
      const initialTable = createPxTable();
      const axis = initialTable.metadata.variables.find(
        (variable) => variable.id === 'chartStub',
      )!;
      const series = initialTable.metadata.variables.find(
        (variable) => variable.id === 'chartHeading',
      )!;
      axis.values = [
        { code: '1', label: 'One' },
        { code: '2', label: 'Two' },
      ];
      initialTable.metadata.variables = [axis, series];
      initialTable.stub = [axis];
      initialTable.heading = [series];

      const updatedTable = structuredClone(initialTable);
      if (scenario === 'language') {
        updatedTable.metadata.language = 'fr';
        updatedTable.metadata.variables.push({
          id: 'newVariable',
          label: 'New variable',
          mandatory: false,
          type: VartypeEnum.REGULAR_VARIABLE,
          values: [{ code: '1', label: 'One' }],
        });
      } else if (scenario === 'new table') {
        updatedTable.metadata.id = 'other-table';
      }

      vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
        stubOrderDesktop: [axis.id],
        headingOrderDesktop: [series.id],
      });
      vi.mocked(initStubAndHeadingMobile).mockReturnValue({
        stubOrderMobile: [axis.id, series.id],
        headingOrderMobile: [],
      });
      vi.mocked(initStubAndHeadingChart).mockReturnValue({
        stubOrderChart: [axis.id],
        headingOrderChart: [series.id],
      });
      vi.mocked(mapJsonStat2Response)
        .mockReturnValueOnce(initialTable)
        .mockReturnValueOnce(updatedTable);
      vi.mocked(TablesService.getTableDataByPost).mockResolvedValue(
        'mock-data',
      );
      mockVariables.getUniqueIds.mockReturnValue([axis.id, series.id]);
      mockVariables.getSelectedValuesByIdSorted.mockReturnValue(['1']);
      if (scenario === 'codelist') {
        mockVariables.getSelectedCodelistById.mockReturnValue('new-codelist');
      }

      let context: TableDataContextType | undefined;
      function Consumer() {
        context = React.useContext(TableDataContext);
        return null;
      }
      render(
        <TableDataProvider>
          <Consumer />
        </TableDataProvider>,
      );
      await act(async () => {
        context!.fetchSavedQuery(
          'saved-query-id',
          { language: 'en' } as i18n,
          DataViewModeType.Chart,
        );
      });
      act(() => context!.pivotManual([axis.id], [series.id], false));
      expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
        series.id,
      ]);

      await act(async () => {
        context!.fetchTableData(
          scenario === 'new table' ? 'other-table' : 'table-id',
          { language: scenario === 'language' ? 'fr' : 'en' } as i18n,
          DataViewModeType.Chart,
          preservePivot,
        );
      });
      await waitFor(() => {
        expect(TablesService.getTableDataByPost).toHaveBeenCalledTimes(1);
        expect(context!.data?.metadata.language).toBe(
          scenario === 'language' ? 'fr' : 'en',
        );
        expect(context!.data?.metadata.id).toBe(
          scenario === 'new table' ? 'other-table' : 'table-id',
        );
        expect(context!.data?.stub.map((variable) => variable.id)).toEqual([
          expectedStub,
        ]);
      });
      expect(context!.data!.heading.map((variable) => variable.id)).toEqual(
        scenario === 'language'
          ? [axis.id, 'newVariable']
          : [expectedStub === axis.id ? series.id : axis.id],
      );
    },
  );

  it.each([
    { isMobile: false, expectedStub: ['desktopStub'] },
    { isMobile: true, expectedStub: ['mobileStub', 'desktopStub'] },
  ])(
    'keeps manual chart pivots separate from table orders (mobile: $isMobile)',
    async ({ isMobile, expectedStub }) => {
      vi.mocked(mapJsonStat2Response).mockReturnValue(createPxTable());
      let context: TableDataContextType | undefined;
      function Consumer() {
        context = React.useContext(TableDataContext);
        return null;
      }
      render(
        <TableDataProvider>
          <Consumer />
        </TableDataProvider>,
      );
      await act(async () => {
        context!.fetchSavedQuery(
          'saved-query-id',
          { language: 'en' } as i18n,
          DataViewModeType.Chart,
        );
      });
      act(() =>
        context!.pivotManual(['desktopStub'], ['desktopHeading'], isMobile),
      );
      act(() => context!.pivotToTable(isMobile));

      expect(context!.data!.stub.map((variable) => variable.id)).toEqual(
        expectedStub,
      );
    },
  );

  it.each([
    {
      removedId: 'chartStub',
      expectedStub: ['chartHeading'],
      expectedHeading: ['desktopStub'],
      restoredHeading: ['desktopStub', 'chartStub'],
    },
    {
      removedId: 'desktopStub',
      expectedStub: ['chartStub', 'chartHeading'],
      expectedHeading: [],
      restoredHeading: ['desktopStub'],
    },
  ])(
    'removes $removedId from the chart orders when it is deselected',
    async ({ removedId, expectedStub, expectedHeading, restoredHeading }) => {
      const initialTable = createPxTable();
      const variables = initialTable.metadata.variables.filter((variable) =>
        ['desktopStub', 'chartStub', 'chartHeading'].includes(variable.id),
      );
      initialTable.metadata.variables = variables;
      initialTable.stub = [variables[0], variables[1]];
      initialTable.heading = [variables[2]];

      const updatedTable = structuredClone(initialTable);
      updatedTable.metadata.variables = updatedTable.metadata.variables.filter(
        (variable) => variable.id !== removedId,
      );
      const restoredTable = structuredClone(initialTable);

      vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
        stubOrderDesktop: ['desktopStub', 'chartStub'],
        headingOrderDesktop: ['chartHeading'],
      });
      vi.mocked(initStubAndHeadingMobile).mockReturnValue({
        stubOrderMobile: ['desktopStub', 'chartStub', 'chartHeading'],
        headingOrderMobile: [],
      });
      vi.mocked(mapJsonStat2Response)
        .mockReturnValueOnce(initialTable)
        .mockReturnValueOnce(updatedTable)
        .mockReturnValueOnce(restoredTable);
      vi.mocked(TablesService.getTableDataByPost).mockResolvedValue(
        'mock-data',
      );
      mockVariables.getSelectedValuesByIdSorted.mockReturnValue(['1']);
      mockVariables.getUniqueIds.mockReturnValue(
        variables
          .filter((variable) => variable.id !== removedId)
          .map((v) => v.id),
      );

      let context: TableDataContextType | undefined;
      function ContextProbe() {
        context = React.useContext(TableDataContext);
        return null;
      }
      render(
        <TableDataProvider>
          <ContextProbe />
        </TableDataProvider>,
      );
      const language = { language: 'en' } as i18n;
      await act(async () => {
        context!.fetchSavedQuery(
          'saved-query-id',
          language,
          DataViewModeType.Chart,
        );
      });
      act(() => context!.pivot(PivotType.Clockwise));

      await act(async () => {
        context!.fetchTableData(
          'table-id',
          language,
          DataViewModeType.Chart,
          true,
        );
      });
      await waitFor(() => {
        expect(context!.data?.metadata.variables).toHaveLength(2);
      });
      expect(context!.data!.stub.map((variable) => variable.id)).toEqual(
        expectedStub,
      );
      expect(context!.data!.heading.map((variable) => variable.id)).toEqual(
        expectedHeading,
      );

      mockVariables.getUniqueIds.mockReturnValue(variables.map((v) => v.id));
      await act(async () => {
        context!.fetchTableData(
          'table-id',
          language,
          DataViewModeType.Chart,
          true,
        );
      });
      await waitFor(() => {
        expect(context!.data?.metadata.variables).toHaveLength(3);
      });
      expect(context!.data!.stub.map((variable) => variable.id)).toEqual(
        expectedStub,
      );
      expect(context!.data!.heading.map((variable) => variable.id)).toEqual(
        restoredHeading,
      );
      expect(initStubAndHeadingChart).not.toHaveBeenCalled();
    },
  );

  it('uses a remaining variable for chart categories when the selected axis is removed', async () => {
    const initialTable = createPxTable();
    const sex = initialTable.metadata.variables.find(
      (variable) => variable.id === 'desktopStub',
    )!;
    const year = initialTable.metadata.variables.find(
      (variable) => variable.id === 'chartStub',
    )!;
    const contents = initialTable.metadata.variables.find(
      (variable) => variable.id === 'chartHeading',
    )!;
    sex.values = [
      { code: 'M', label: 'Men' },
      { code: 'F', label: 'Women' },
    ];
    year.values = [
      { code: '2023', label: '2023' },
      { code: '2024', label: '2024' },
    ];
    contents.values = [{ code: 'population', label: 'Population' }];
    initialTable.metadata.variables = [sex, year, contents];
    initialTable.stub = [contents];
    initialTable.heading = [year, sex];

    const updatedTable = structuredClone(initialTable);
    updatedTable.metadata.variables = updatedTable.metadata.variables.filter(
      (variable) => variable.id !== sex.id,
    );
    updatedTable.data.variableOrder = [year.id, contents.id];
    updatedTable.data.cube = {
      '2023': { population: { value: 10 } },
      '2024': { population: { value: 12 } },
    };

    vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
      stubOrderDesktop: [sex.id, year.id],
      headingOrderDesktop: [contents.id],
    });
    vi.mocked(initStubAndHeadingMobile).mockReturnValue({
      stubOrderMobile: [sex.id, year.id, contents.id],
      headingOrderMobile: [],
    });
    vi.mocked(mapJsonStat2Response)
      .mockReturnValueOnce(initialTable)
      .mockReturnValueOnce(updatedTable);
    vi.mocked(TablesService.getTableDataByPost).mockResolvedValue('mock-data');
    mockVariables.getUniqueIds.mockReturnValue([year.id, contents.id]);
    mockVariables.getSelectedValuesByIdSorted.mockImplementation((id) =>
      id === year.id ? ['2023', '2024'] : ['population'],
    );

    let context: TableDataContextType | undefined;
    function ContextProbe() {
      context = React.useContext(TableDataContext);
      return null;
    }
    render(
      <TableDataProvider>
        <ContextProbe />
      </TableDataProvider>,
    );
    const language = { language: 'en' } as i18n;
    await act(async () => {
      context!.fetchSavedQuery(
        'saved-query-id',
        language,
        DataViewModeType.Chart,
      );
    });
    act(() => context!.pivot(PivotType.Clockwise));
    expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
      sex.id,
    ]);

    await act(async () => {
      context!.fetchTableData(
        'table-id',
        language,
        DataViewModeType.Chart,
        true,
      );
    });
    await waitFor(() => {
      expect(context!.data?.metadata.variables).toHaveLength(2);
    });

    expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
      year.id,
    ]);
    expect(context!.data!.heading.map((variable) => variable.id)).toEqual([
      contents.id,
    ]);
    expect(mapPxTableToChartDataset(context!.data!).source).toEqual([
      { name: '2023', population: 10 },
      { name: '2024', population: 12 },
    ]);

    mockVariables.getSelectedValuesByIdSorted.mockImplementation((id) =>
      id === year.id ? ['2023'] : ['population'],
    );
    await act(async () => {
      context!.fetchTableData(
        'table-id',
        language,
        DataViewModeType.Chart,
        true,
      );
    });
    await waitFor(() => {
      expect(context!.data?.stub[0]?.values).toHaveLength(1);
    });
    expect(mapPxTableToChartDataset(context!.data!).source).toEqual([
      { name: '2023', population: 10 },
    ]);
    expect(TablesService.getTableDataByPost).toHaveBeenCalledTimes(1);
  });

  async function fetchDataForMode(mode: DataViewModeType): Promise<PxTable> {
    const mappedTable = createPxTable();
    vi.mocked(mapJsonStat2Response).mockReturnValue(mappedTable);

    let latestData: PxTable | undefined;

    render(
      <TableDataProvider>
        <ProviderProbe
          mode={mode}
          onDataChange={(data) => {
            latestData = data;
          }}
        />
      </TableDataProvider>,
    );

    await waitFor(() => {
      expect(latestData).toBeDefined();
    });

    expect(SavedQueriesService.runSaveQuery).toHaveBeenCalledWith(
      'saved-query-id',
      'en',
      'json-stat2',
    );

    expect(mapJsonStat2Response).toHaveBeenCalledTimes(1);
    expect(addFormattingToPxTable).toHaveBeenCalledWith(mappedTable);
    expect(initStubAndHeadingDesktop).toHaveBeenCalledWith(mappedTable);
    expect(initStubAndHeadingMobile).toHaveBeenCalledWith(mappedTable);
    expect(initStubAndHeadingChart).not.toHaveBeenCalled();

    return latestData as PxTable;
  }

  it.each(['table', 'chart'])(
    'automatically initializes the chart pivot on a transition from %s',
    async (startingView) => {
      vi.mocked(mapJsonStat2Response).mockReturnValue(createPxTable());
      let context: TableDataContextType | undefined;
      function ContextProbe() {
        context = React.useContext(TableDataContext);
        return null;
      }

      render(
        <TableDataProvider>
          <ContextProbe />
        </TableDataProvider>,
      );
      await act(async () => {
        context!.fetchSavedQuery(
          'saved-query-id',
          { language: 'en' } as i18n,
          startingView === 'table'
            ? DataViewModeType.DesktopTable
            : DataViewModeType.Chart,
        );
      });
      if (startingView === 'chart') {
        act(() => context!.pivot(PivotType.Clockwise));
      }
      act(() => context!.pivotToChart());

      expect(initStubAndHeadingChart).toHaveBeenCalledTimes(1);
      expect(context!.data!.stub.map((variable) => variable.id)).toEqual([
        'chartStub',
      ]);
      expect(context!.data!.heading.map((variable) => variable.id)).toEqual([
        'chartHeading',
      ]);
    },
  );

  it('uses desktop stub/heading order when mode is DesktopTable', async () => {
    const data = await fetchDataForMode(DataViewModeType.DesktopTable);

    expect(data.stub.map((v) => v.id)).toEqual(['desktopStub']);
    expect(data.heading.map((v) => v.id)).toEqual(['desktopHeading']);
  });

  it('uses mobile stub/heading order when mode is MobileTable', async () => {
    const data = await fetchDataForMode(DataViewModeType.MobileTable);

    expect(data.stub.map((v) => v.id)).toEqual(['mobileStub', 'desktopStub']);
    expect(data.heading.map((v) => v.id)).toEqual([]);
  });

  it('preserves the incoming pivot when a saved query is shown as a chart', async () => {
    const data = await fetchDataForMode(DataViewModeType.Chart);

    expect(data.stub.map((v) => v.id)).toEqual(['desktopStub']);
    expect(data.heading.map((v) => v.id)).toEqual(['desktopHeading']);
  });

  it('preserves the incoming saved-query pivot when selected value counts change', async () => {
    const initialTable = createPxTable();
    initialTable.metadata.variables.find(
      (variable) => variable.id === 'chartStub',
    )!.values = [{ code: '1', label: 'One' }];
    initialTable.metadata.variables.find(
      (variable) => variable.id === 'chartHeading',
    )!.values = [
      { code: 'A', label: 'A' },
      { code: 'B', label: 'B' },
    ];

    const updatedTable = createPxTable();
    updatedTable.metadata.variables.find(
      (variable) => variable.id === 'chartStub',
    )!.values = [
      { code: '1', label: 'One' },
      { code: '2', label: 'Two' },
      { code: '3', label: 'Three' },
    ];
    updatedTable.metadata.variables.find(
      (variable) => variable.id === 'chartHeading',
    )!.values = [
      { code: 'A', label: 'A' },
      { code: 'B', label: 'B' },
    ];

    vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
      stubOrderDesktop: [
        'desktopStub',
        'desktopHeading',
        'mobileStub',
        'chartStub',
        'chartHeading',
      ],
      headingOrderDesktop: [],
    });

    vi.mocked(mapJsonStat2Response)
      .mockReturnValueOnce(initialTable)
      .mockReturnValueOnce(updatedTable);
    const receivedTables: PxTable[] = [];
    render(
      <TableDataProvider>
        <ProviderProbe
          mode={DataViewModeType.Chart}
          refetchAfterFirstData
          onDataChange={(data) => {
            if (data) {
              receivedTables.push(data);
            }
          }}
        />
      </TableDataProvider>,
    );

    await waitFor(() => {
      expect(receivedTables).toHaveLength(2);
    });

    expect(receivedTables[0].stub.map((variable) => variable.id)).toEqual([
      'desktopStub',
    ]);
    expect(receivedTables[1].stub.map((variable) => variable.id)).toEqual([
      'desktopStub',
    ]);
    expect(initStubAndHeadingChart).not.toHaveBeenCalled();
  });

  it('preserves the saved-query pivot and adds new variables to the chart heading', async () => {
    const initialTable = createPxTable();
    const updatedTable = createPxTable();
    updatedTable.metadata.variables.push({
      id: 'newVariable',
      label: 'New variable',
      mandatory: false,
      type: VartypeEnum.REGULAR_VARIABLE,
      values: [
        { code: 'A', label: 'Value A' },
        { code: 'B', label: 'Value B' },
      ],
    });

    vi.mocked(initStubAndHeadingDesktop).mockReturnValue({
      stubOrderDesktop: [
        'desktopStub',
        'desktopHeading',
        'mobileStub',
        'chartStub',
        'chartHeading',
      ],
      headingOrderDesktop: [],
    });
    vi.mocked(mapJsonStat2Response)
      .mockReturnValueOnce(initialTable)
      .mockReturnValueOnce(updatedTable);
    const receivedTables: PxTable[] = [];
    render(
      <TableDataProvider>
        <ProviderProbe
          mode={DataViewModeType.Chart}
          refetchAfterFirstData
          onDataChange={(data) => {
            if (data) {
              receivedTables.push(data);
            }
          }}
        />
      </TableDataProvider>,
    );

    await waitFor(() => {
      expect(receivedTables).toHaveLength(2);
    });

    expect(receivedTables[1].stub.map((variable) => variable.id)).toEqual([
      'desktopStub',
    ]);
    expect(receivedTables[1].heading.map((variable) => variable.id)).toContain(
      'newVariable',
    );
  });
});
