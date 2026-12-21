import { describe, it, expect, vi, beforeEach } from 'vitest';

import {
  getFormattedValue,
  addFormattingToPxTable,
  initStubAndHeadingDesktop,
  initStubAndHeadingMobile,
  initStubAndHeadingChart,
  filterStubAndHeadingArrays,
  getOrdersForMode,
  reconcileVariableOrders,
  isNewTableOrLanguage,
  autoPivotTable,
  getTableTitleParts,
} from './TableDataProviderUtils';
import { getConfig } from '../util/config/getConfig';
import type { Config } from '../util/config/configType';
import { DataCell, PxTable, VartypeEnum, Variable } from '@pxweb2/pxweb2-ui';
import { DataViewModeType } from './DataViewModeType';

// Mock dependencies
vi.mock('../util/language/translateOutsideReact', () => ({
  translateOutsideReactWithParams: vi.fn((key, params) => {
    // Simple mock that returns the value with appropriate formatting
    if (key === 'number.simple_number_with_zero_decimal') {
      return Promise.resolve(`${Math.round(params.value)}`);
    } else if (key === 'number.simple_number_with_one_decimal') {
      return Promise.resolve(`${params.value.toFixed(1)}`);
    } else if (key === 'number.simple_number_with_two_decimals') {
      return Promise.resolve(`${params.value.toFixed(2)}`);
    } else if (key === 'number.simple_number_with_three_decimals') {
      return Promise.resolve(`${params.value.toFixed(3)}`);
    } else if (key === 'number.simple_number_with_four_decimals') {
      return Promise.resolve(`${params.value.toFixed(4)}`);
    } else if (key === 'number.simple_number_with_five_decimals') {
      return Promise.resolve(`${params.value.toFixed(5)}`);
    } else if (key === 'number.simple_number_with_six_decimals') {
      return Promise.resolve(`${params.value.toFixed(6)}`);
    } else {
      return Promise.resolve(`${params.value}`);
    }
  }),
}));

describe('TableDataProviderUtils', () => {
  // Reset mocks before each test
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Helper function to create a base PxTable for testing
  // This does mean that we get type errors when using the overrides
  const createBasePxTable = (overrides: Partial<PxTable> = {}): PxTable => {
    return {
      metadata: {
        decimals: 2,
        variables: [],
        id: 'testTable',
        language: 'en',
        label: 'Test Table',
        updated: new Date(2023, 0, 1),
        source: 'Test Source',
        infofile: 'Test Infofile',
        officialStatistics: false,
        aggregationAllowed: true,
        matrix: 'Test Matrix',
        contents: 'Test Contents',
        contacts: [],
        definitions: {},
        descriptionDefault: false,
        subjectArea: 'Test Subject Area',
        subjectCode: 'Test Subject Code',
        notes: [],
        ...((overrides.metadata as object) || {}),
        availableLanguages: [],
      },
      data: {
        variableOrder: [],
        isLoaded: true,
        cube: {
          cell1: { value: 123.456 },
          cell2: { value: 789.012 },
        },
        ...((overrides.data as object) || {}),
      },
      stub: [],
      heading: [],
      ...overrides,
    };
  };

  describe('getFormattedValue', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should return formatted value for valid dataCell with status', async () => {
      const dataCell = {
        value: 123.456,
        status: 'OK',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('123.46OK');
    });

    it('should return formatted value for valid dataCell without status', async () => {
      const dataCell = {
        value: 42.789,
      };

      const result = await getFormattedValue(dataCell, 1);

      expect(result).toBe('42.8');
    });

    it('should return empty string for undefined dataCell', async () => {
      const result = await getFormattedValue(
        undefined as unknown as DataCell,
        2,
      );

      expect(result).toBe('');
    });

    it('should handle null value with status', async () => {
      const dataCell = {
        value: null,
        status: 'N/A',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('N/A');
    });

    it('should handle different decimal places', async () => {
      const testCases = [
        { decimals: 0, expected: '123' },
        { decimals: 1, expected: '123.5' },
        { decimals: 2, expected: '123.46' },
        { decimals: 3, expected: '123.457' },
        { decimals: 4, expected: '123.4568' },
        { decimals: 5, expected: '123.45679' },
        { decimals: 6, expected: '123.456789' },
      ];

      for (const { decimals, expected } of testCases) {
        const dataCell = {
          value: 123.456789,
          status: '',
        };

        const result = await getFormattedValue({ ...dataCell }, decimals);
        expect(result).toBe(expected);
      }
    });

    it('should handle invalid decimal places by using fallback format', async () => {
      const dataCell = {
        value: 123.456,
        status: '',
      };

      const result = await getFormattedValue(dataCell, 10); // Invalid decimal places (> 5)

      expect(result).toBe('123.456'); // Should use fallback 'number.simple_number'
    });

    it('should handle zero value', async () => {
      const dataCell = {
        value: 0,
        status: '',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('0.00');
    });

    it('should handle negative values', async () => {
      const dataCell = {
        value: -123.456,
        status: '',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('-123.46');
    });

    it('should append status to formatted value', async () => {
      const dataCell = {
        value: 123.456,
        status: '*',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('123.46*');
    });

    it('should handle empty status as empty string', async () => {
      const dataCell = {
        value: 123.456,
        status: '',
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('123.46');
    });

    it('should handle missing status property', async () => {
      const dataCell = {
        value: 123.456,
      };

      const result = await getFormattedValue(dataCell, 2);

      expect(result).toBe('123.46');
    });
  });

  describe('addFormattingToPxTable', () => {
    it('should return false if input is null or undefined', async () => {
      const result1 = await addFormattingToPxTable(null as unknown as PxTable);
      const result2 = await addFormattingToPxTable(
        undefined as unknown as PxTable,
      );

      expect(result1).toBe(false);
      expect(result2).toBe(false);
    });

    it('should format data cells in a table with default decimals', async () => {
      const pxTable = createBasePxTable();
      const result = await addFormattingToPxTable(pxTable);

      expect(result).toBe(true);
      expect(pxTable.data.cube).toEqual({
        cell1: { value: 123.456, formattedValue: '123.46' },
        cell2: { value: 789.012, formattedValue: '789.01' },
      });
    });

    it('should safely handle two-level nested structures', async () => {
      const pxTable = createBasePxTable({
        metadata: {
          decimals: 1,
          variables: [],
          id: 'testTable',
          language: 'en',
          label: 'Test Table',
          updated: new Date(2023, 0, 1),
          source: 'Test Source',
          infofile: 'Test Infofile',
          officialStatistics: false,
          aggregationAllowed: true,
          matrix: 'Test Matrix',
          contents: 'Test Contents',
          contacts: [],
          definitions: {},
          descriptionDefault: false,
          subjectArea: 'Test Subject Area',
          subjectCode: 'Test Subject Code',
          notes: [],
          availableLanguages: [],
        },
        data: {
          variableOrder: ['dim1', 'dim2'],
          isLoaded: true,
          cube: {
            level1_item1: {
              level2_item1: { value: 123.456 },
              level2_item2: { value: 789.012 },
            },
            level1_item2: {
              level2_item1: { value: 456.789 },
            },
          },
        },
      });

      const result = await addFormattingToPxTable(pxTable);

      expect(result).toBe(true);
      expect(pxTable.data.cube).toEqual({
        level1_item1: {
          level2_item1: { value: 123.456, formattedValue: '123.5' },
          level2_item2: { value: 789.012, formattedValue: '789.0' },
        },
        level1_item2: {
          level2_item1: { value: 456.789, formattedValue: '456.8' },
        },
      });
    });

    it('should format data cells with content variable specific decimals', async () => {
      const pxTable = createBasePxTable({
        metadata: {
          decimals: 2,
          variables: [
            {
              id: 'contents',
              type: VartypeEnum.CONTENTS_VARIABLE,
              label: 'Contents',
              mandatory: true,
              values: [
                {
                  code: 'val1',
                  label: 'Value 1',
                  contentInfo: {
                    basePeriod: '',
                    decimals: 0,
                    unit: 'pcs',
                    referencePeriod: '2023-10',
                    alternativeText: '',
                  },
                },
                {
                  code: 'val2',
                  label: 'Value 2',
                  contentInfo: {
                    basePeriod: '',
                    decimals: 1,
                    unit: 'pcs',
                    referencePeriod: '2023-10',
                    alternativeText: '',
                  },
                },
              ],
              codeLists: [],
              notes: [],
            },
          ],
          id: 'testTable',
          language: 'en',
          label: 'Test Table',
          updated: new Date(2023, 0, 1),
          source: 'Test Source',
          infofile: 'Test Infofile',
          officialStatistics: false,
          aggregationAllowed: true,
          matrix: 'Test Matrix',
          contents: 'Test Contents',
          contacts: [],
          definitions: {},
          descriptionDefault: false,
          subjectArea: 'Test Subject Area',
          subjectCode: 'Test Subject Code',
          notes: [],
          availableLanguages: [],
        },
        data: {
          variableOrder: ['contents'],
          isLoaded: true,
          cube: {
            val1: { value: 123.456 },
            val2: { value: 789.012 },
          },
        },
      });

      const result = await addFormattingToPxTable(pxTable);

      expect(result).toBe(true);
      expect(pxTable.data.cube).toEqual({
        val1: { value: 123.456, formattedValue: '123' },
        val2: { value: 789.012, formattedValue: '789.0' },
      });
    });

    it('should handle deeply nested data structures', async () => {
      const pxTable = createBasePxTable({
        metadata: {
          decimals: 1,
          variables: [],
          id: 'testTable',
          language: 'en',
          label: 'Test Table',
          updated: new Date(2023, 0, 1),
          source: 'Test Source',
          infofile: 'Test Infofile',
          officialStatistics: false,
          aggregationAllowed: true,
          matrix: 'Test Matrix',
          contents: 'Test Contents',
          contacts: [],
          definitions: {},
          descriptionDefault: false,
          subjectArea: 'Test Subject Area',
          subjectCode: 'Test Subject Code',
          notes: [],
          availableLanguages: [],
        },
        data: {
          variableOrder: [],
          isLoaded: true,
          cube: {
            group1: {
              subgroup: {
                cell1: { value: 123.456 },
              },
            },
            group2: {
              cell2: { value: 789.012 },
            },
          },
        },
      });

      const result = await addFormattingToPxTable(pxTable);

      expect(result).toBe(true);
      expect(pxTable.data.cube).toEqual({
        group1: {
          subgroup: {
            cell1: { value: 123.456, formattedValue: '123.5' },
          },
        },
        group2: {
          cell2: { value: 789.012, formattedValue: '789.0' },
        },
      });
    });

    it('should handle cells with null values', async () => {
      const pxTable = createBasePxTable({
        data: {
          variableOrder: [],
          isLoaded: true,
          cube: {
            cell1: { value: null },
            cell2: { value: 789.012 },
          },
        },
      });

      const result = await addFormattingToPxTable(pxTable);

      expect(result).toBe(true);
      expect(pxTable.data.cube).toEqual({
        cell1: { value: null, formattedValue: '' },
        cell2: { value: 789.012, formattedValue: '789.01' },
      });
    });
  });

  describe('filterStubAndHeadingArrays', () => {
    it('filters stub and heading arrays to only include variable IDs present in variableIds', () => {
      const variableIds = ['a', 'c', 'e'];
      const stubDesktop = ['a', 'b', 'c'];
      const headingDesktop = ['d', 'e', 'f'];
      const stubMobile = ['a', 'e', 'g'];
      const headingMobile = ['c', 'h', 'i'];
      const stubChart = ['a', 'd', 'e'];
      const headingChart = ['b', 'c', 'f'];

      const result = filterStubAndHeadingArrays(
        variableIds,
        stubDesktop,
        headingDesktop,
        stubMobile,
        headingMobile,
        stubChart,
        headingChart,
      );

      expect(result.stubDesktop).toEqual(['a', 'c']);
      expect(result.headingDesktop).toEqual(['e']);
      expect(result.stubMobile).toEqual(['a', 'e']);
      expect(result.headingMobile).toEqual(['c']);
      expect(result.stubChart).toEqual(['a', 'e']);
      expect(result.headingChart).toEqual(['c']);
    });

    it('returns empty arrays if no variableIds match', () => {
      const variableIds = ['x', 'y', 'z'];
      const stubDesktop = ['a', 'b'];
      const headingDesktop = ['c', 'd'];
      const stubMobile = ['e', 'f'];
      const headingMobile = ['g', 'h'];
      const stubChart = ['i', 'j'];
      const headingChart = ['k', 'l'];

      const result = filterStubAndHeadingArrays(
        variableIds,
        stubDesktop,
        headingDesktop,
        stubMobile,
        headingMobile,
        stubChart,
        headingChart,
      );

      expect(result.stubDesktop).toEqual([]);
      expect(result.headingDesktop).toEqual([]);
      expect(result.stubMobile).toEqual([]);
      expect(result.headingMobile).toEqual([]);
      expect(result.stubChart).toEqual([]);
      expect(result.headingChart).toEqual([]);
    });

    it('returns original arrays if all variableIds match', () => {
      const variableIds = ['a', 'b', 'c'];
      const stubDesktop = ['a', 'b', 'c'];
      const headingDesktop = ['a', 'b', 'c'];
      const stubMobile = ['a', 'b', 'c'];
      const headingMobile = ['a', 'b', 'c'];
      const stubChart = ['a', 'b', 'c'];
      const headingChart = ['a', 'b', 'c'];

      const result = filterStubAndHeadingArrays(
        variableIds,
        stubDesktop,
        headingDesktop,
        stubMobile,
        headingMobile,
        stubChart,
        headingChart,
      );

      expect(result.stubDesktop).toEqual(['a', 'b', 'c']);
      expect(result.headingDesktop).toEqual(['a', 'b', 'c']);
      expect(result.stubMobile).toEqual(['a', 'b', 'c']);
      expect(result.headingMobile).toEqual(['a', 'b', 'c']);
      expect(result.stubChart).toEqual(['a', 'b', 'c']);
      expect(result.headingChart).toEqual(['a', 'b', 'c']);
    });
  });

  describe('reconcileVariableOrders', () => {
    it('removes stale IDs and adds new variables to the default view orders', () => {
      const pxTable = createBasePxTable();
      pxTable.metadata.variables = [
        createVariable('kept', VartypeEnum.REGULAR_VARIABLE, 2),
        createVariable('added', VartypeEnum.REGULAR_VARIABLE, 2),
      ];
      const currentOrders = {
        stubDesktop: ['removed'],
        headingDesktop: ['kept'],
        stubMobile: ['kept'],
        headingMobile: [],
        stubChart: ['kept'],
        headingChart: ['removed'],
      };

      const result = reconcileVariableOrders(
        pxTable,
        DataViewModeType.DesktopTable,
        currentOrders,
      );

      expect(result).toEqual({
        stubDesktop: ['added'],
        headingDesktop: ['kept'],
        stubMobile: ['kept', 'added'],
        headingMobile: [],
        stubChart: ['kept'],
        headingChart: ['added'],
      });
      expect(currentOrders.stubDesktop).toEqual(['removed']);
      expect(currentOrders.headingChart).toEqual(['removed']);
    });

    it('does not invent a chart axis when no variables remain', () => {
      const currentOrders = {
        stubDesktop: ['removed'],
        headingDesktop: [],
        stubMobile: ['removed'],
        headingMobile: [],
        stubChart: ['removed'],
        headingChart: [],
      };

      const result = reconcileVariableOrders(
        createBasePxTable(),
        DataViewModeType.Chart,
        currentOrders,
      );

      expect(result.stubChart).toEqual([]);
      expect(result.headingChart).toEqual([]);
    });

    it('does not replace an intentionally empty chart stub on a value update', () => {
      const pxTable = createBasePxTable();
      pxTable.metadata.variables = [
        createVariable('kept', VartypeEnum.REGULAR_VARIABLE, 2),
      ];
      const currentOrders = {
        stubDesktop: ['kept'],
        headingDesktop: [],
        stubMobile: ['kept'],
        headingMobile: [],
        stubChart: [],
        headingChart: ['kept'],
      };

      const result = reconcileVariableOrders(
        pxTable,
        DataViewModeType.Chart,
        currentOrders,
      );

      expect(result.stubChart).toEqual([]);
      expect(result.headingChart).toEqual(['kept']);
    });
  });

  describe('getOrdersForMode', () => {
    it('returns the stub and heading orders for the requested mode', () => {
      const orders = {
        stubDesktop: ['desktop-stub'],
        headingDesktop: ['desktop-heading'],
        stubMobile: ['mobile-stub'],
        headingMobile: ['mobile-heading'],
        stubChart: ['chart-stub'],
        headingChart: ['chart-heading'],
      };

      expect(getOrdersForMode(orders, DataViewModeType.DesktopTable)).toEqual({
        stub: ['desktop-stub'],
        heading: ['desktop-heading'],
      });
      expect(getOrdersForMode(orders, DataViewModeType.MobileTable)).toEqual({
        stub: ['mobile-stub'],
        heading: ['mobile-heading'],
      });
      expect(getOrdersForMode(orders, DataViewModeType.Chart)).toEqual({
        stub: ['chart-stub'],
        heading: ['chart-heading'],
      });
    });
  });

  describe('isNewTableOrLanguage', () => {
    it('returns true when there is no accumulated table', () => {
      const pxTable = createBasePxTable();

      expect(isNewTableOrLanguage(undefined, pxTable, 'en')).toBe(true);
    });

    it('returns true when the table ID changes', () => {
      const accumulatedData = createBasePxTable();
      const pxTable = createBasePxTable({
        metadata: { id: 'anotherTable' } as PxTable['metadata'],
      });

      expect(isNewTableOrLanguage(accumulatedData, pxTable, 'en')).toBe(true);
    });

    it('returns true when the language changes', () => {
      const accumulatedData = createBasePxTable();
      const pxTable = createBasePxTable();

      expect(isNewTableOrLanguage(accumulatedData, pxTable, 'no')).toBe(true);
    });

    it('compares languages case-insensitively and returns false when unchanged', () => {
      const accumulatedData = createBasePxTable();
      const pxTable = createBasePxTable();

      expect(isNewTableOrLanguage(accumulatedData, pxTable, 'EN')).toBe(false);
    });
  });

  describe('initStubAndHeading helpers', () => {
    it('initStubAndHeadingDesktop returns stub and heading ids in current order', () => {
      const region = createVariable(
        'region',
        VartypeEnum.GEOGRAPHICAL_VARIABLE,
        3,
      );
      const time = createVariable('time', VartypeEnum.TIME_VARIABLE, 2);
      const sex = createVariable('sex', VartypeEnum.REGULAR_VARIABLE, 2);

      const pxTable = createBasePxTable({
        stub: [region, sex],
        heading: [time],
      });

      const result = initStubAndHeadingDesktop(pxTable);

      expect(result.stubOrderDesktop).toEqual(['region', 'sex']);
      expect(result.headingOrderDesktop).toEqual(['time']);
    });

    it('initStubAndHeadingMobile combines stub and heading then sorts by value length', () => {
      const time = createVariable('time', VartypeEnum.TIME_VARIABLE, 2);
      const sex = createVariable('sex', VartypeEnum.REGULAR_VARIABLE, 3);
      const region = createVariable(
        'region',
        VartypeEnum.GEOGRAPHICAL_VARIABLE,
        4,
      );

      const pxTable = createBasePxTable({
        stub: [region],
        heading: [sex, time],
      });

      const originalStub = pxTable.stub.map((v) => v.id);
      const originalHeading = pxTable.heading.map((v) => v.id);

      const result = initStubAndHeadingMobile(pxTable);

      expect(result.stubOrderMobile).toEqual(['time', 'sex', 'region']);
      expect(result.headingOrderMobile).toEqual([]);

      // Utility should not mutate pxTable.stub/pxTable.heading
      expect(pxTable.stub.map((v) => v.id)).toEqual(originalStub);
      expect(pxTable.heading.map((v) => v.id)).toEqual(originalHeading);
    });

    it('initStubAndHeadingChart places time variable in stub and others in heading order', () => {
      const contents = createVariable(
        'contents',
        VartypeEnum.CONTENTS_VARIABLE,
        2,
      );
      const time = createVariable('time', VartypeEnum.TIME_VARIABLE, 3);
      const region = createVariable(
        'region',
        VartypeEnum.GEOGRAPHICAL_VARIABLE,
        4,
      );

      const pxTable = createBasePxTable();
      pxTable.metadata.variables = [contents, time, region];

      const result = initStubAndHeadingChart(pxTable);

      expect(result.stubOrderChart).toEqual(['time']);
      expect(result.headingOrderChart).toEqual(['contents', 'region']);
    });

    it('initStubAndHeadingChart uses variable with most values in stub when no time variable exists', () => {
      const contents = createVariable(
        'contents',
        VartypeEnum.CONTENTS_VARIABLE,
        2,
      );
      const region = createVariable(
        'region',
        VartypeEnum.GEOGRAPHICAL_VARIABLE,
        4,
      );

      const pxTable = createBasePxTable();
      pxTable.metadata.variables = [contents, region];

      const result = initStubAndHeadingChart(pxTable);

      expect(result.stubOrderChart).toEqual(['region']);
      expect(result.headingOrderChart).toEqual(['contents']);
    });
  });

  describe('getTableTitleParts', () => {
    // Helpers for building variables
    const makeVariable = (
      id: string,
      label: string,
      type: VartypeEnum = VartypeEnum.REGULAR_VARIABLE,
      values: Variable['values'] = [],
      mandatory = false,
    ): Variable => ({ id, label, type, mandatory, values });

    const makeContentsVariableSingleValue = (altText?: string): Variable => ({
      id: 'contents',
      label: 'Contents',
      type: VartypeEnum.CONTENTS_VARIABLE,
      mandatory: false,
      values: [
        {
          code: 'POP',
          label: 'Population',
          contentInfo: {
            unit: 'persons',
            decimals: 0,
            referencePeriod: '',
            basePeriod: '',
            alternativeText: altText ?? '',
          },
        },
      ],
    });

    const makeContentsVariableMultiValue = (): Variable => ({
      id: 'contents',
      label: 'Contents',
      type: VartypeEnum.CONTENTS_VARIABLE,
      mandatory: false,
      values: [
        {
          code: 'POP',
          label: 'Population',
          contentInfo: {
            unit: 'persons',
            decimals: 0,
            referencePeriod: '',
            basePeriod: '',
            alternativeText: 'Population (total)',
          },
        },
        {
          code: 'POP_M',
          label: 'Population male',
          contentInfo: {
            unit: 'persons',
            decimals: 0,
            referencePeriod: '',
            basePeriod: '',
            alternativeText: 'Population (male)',
          },
        },
      ],
    });

    const baseConfig: Config = {
      language: {
        supportedLanguages: [
          { shorthand: 'en', languageName: 'English' },
          { shorthand: 'no', languageName: 'Norsk' },
          { shorthand: 'sv', languageName: 'Svenska' },
          { shorthand: 'ar', languageName: 'العربية' },
        ],
        defaultLanguage: 'en',
        fallbackLanguage: 'en',
        showDefaultLanguageInPath: true,
        positionInPath: 'after',
      },
      baseApplicationPath: '/',
      apiUrl: '',
      maxDataCells: 100000,
      useDynamicContentInTitle: false,
      showBreadCrumbOnStartPage: true,
      specialCharacters: ['.', '..', ':', '-', '...', '*'],
      variableFilterExclusionList: {
        en: ['statisticalvariable', 'year', 'quarter', 'month', 'week'],
      },
      features: {
        chartEnabled: false,
      },
    };

    beforeEach(() => {
      // Default: disable dynamic content in title
      (
        getConfig as unknown as { mockReturnValue: (cfg: Config) => void }
      ).mockReturnValue({ ...baseConfig, useDynamicContentInTitle: false });
    });

    it('uses tableContentText when dynamic content is disabled', () => {
      const variables: Variable[] = [];
      const stub: Variable[] = [
        makeVariable('geo', 'Municipality'),
        makeVariable('age', 'Age group'),
      ];
      const heading: Variable[] = [makeVariable('year', 'Year')];

      const result = getTableTitleParts(variables, stub, heading, 'Population');

      expect(result.contentText).toBe('Population');
      expect(result.firstTitlePart).toBe('Municipality, Age group');
      expect(result.lastTitlePart).toBe('Year');
    });

    it('uses content alternativeText when enabled and a single content value exists', () => {
      (
        getConfig as unknown as { mockReturnValue: (cfg: Config) => void }
      ).mockReturnValue({ ...baseConfig, useDynamicContentInTitle: true });

      const contents = makeContentsVariableSingleValue('Population (total)');
      const variables: Variable[] = [contents];
      const stub: Variable[] = [makeVariable('geo', 'Municipality')];
      const heading: Variable[] = [makeVariable('year', 'Year')];

      const result = getTableTitleParts(variables, stub, heading, 'Population');

      expect(result.contentText).toBe('Population (total)');
      expect(result.firstTitlePart).toBe('Municipality');
      expect(result.lastTitlePart).toBe('Year');
    });

    it('falls back to tableContentText when multiple content values exist', () => {
      (
        getConfig as unknown as { mockReturnValue: (cfg: Config) => void }
      ).mockReturnValue({ ...baseConfig, useDynamicContentInTitle: true });

      const contents = makeContentsVariableMultiValue();
      const variables: Variable[] = [contents];
      const stub: Variable[] = [makeVariable('geo', 'Municipality')];
      const heading: Variable[] = [makeVariable('year', 'Year')];

      const result = getTableTitleParts(variables, stub, heading, 'Population');

      expect(result.contentText).toBe('Population');
      expect(result.lastTitlePart).toBe('Year');
    });

    it('sets empty contentText when single content value lacks alternativeText', () => {
      (
        getConfig as unknown as { mockReturnValue: (cfg: Config) => void }
      ).mockReturnValue({ ...baseConfig, useDynamicContentInTitle: true });

      const contents = makeContentsVariableSingleValue(undefined);
      const variables: Variable[] = [contents];
      const stub: Variable[] = [makeVariable('geo', 'Municipality')];
      const heading: Variable[] = [makeVariable('year', 'Year')];

      const result = getTableTitleParts(variables, stub, heading, 'Population');

      expect(result.contentText).toBe('');
      expect(result.firstTitlePart).toBe('Municipality');
      expect(result.lastTitlePart).toBe('Year');
    });

    it('throws when no title parts are available', () => {
      const variables: Variable[] = [];
      const stub: Variable[] = [];
      const heading: Variable[] = [];

      expect(() =>
        getTableTitleParts(variables, stub, heading, 'Population'),
      ).toThrowError(
        'TableDataProviderUtil.getTableTitleParts: Missing last title part. This should not happen. Please report this as a bug.',
      );
    });

    it('omits contents variable label from title parts', () => {
      // Config: dynamic content disabled (set in beforeEach)
      const contents: Variable = {
        id: 'contents',
        label: 'Contents label should be omitted',
        type: VartypeEnum.CONTENTS_VARIABLE,
        mandatory: false,
        values: [],
      };

      const geo = makeVariable('geo', 'Municipality');
      const year = makeVariable('year', 'Year');

      const variables: Variable[] = [contents, geo, year];
      const stub: Variable[] = [geo];
      const heading: Variable[] = [contents, year];

      const result = getTableTitleParts(variables, stub, heading, 'Population');

      // Contents label should not appear in any title part
      expect(result.firstTitlePart).toBe('Municipality');
      expect(result.lastTitlePart).toBe('Year');
      expect(`${result.firstTitlePart}, ${result.lastTitlePart}`).not.toContain(
        'Contents label should be omitted',
      );
    });
  });
});

describe('autoPivotTable', () => {
  it('places single multi-value variable in stub', () => {
    const variables = [createVariable('A', VartypeEnum.REGULAR_VARIABLE, 5)];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    expect(stub).toEqual(['A']);
    expect(heading).toEqual([]);
  });

  it('places second of two multi-value variables in heading and first in stub', () => {
    const variables = [
      createVariable('A', VartypeEnum.REGULAR_VARIABLE, 10),
      createVariable('B', VartypeEnum.TIME_VARIABLE, 3),
    ];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    // A has more values -> first in stub, B (2nd most) in heading
    expect(stub).toEqual(['A']);
    expect(heading).toEqual(['B']);
  });

  it('when 3 multi-value vars and product of 2nd and 3rd < 13 both go to heading (implementation order)', () => {
    const variables = [
      createVariable('A', VartypeEnum.REGULAR_VARIABLE, 15), // most
      createVariable('B', VartypeEnum.TIME_VARIABLE, 2), // 2nd
      createVariable('C', VartypeEnum.REGULAR_VARIABLE, 3), // 3rd -> product 2*3 = 6 < 13
    ];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    // Implementation adds 2nd then 3rd
    expect(heading).toEqual(['B', 'C']);
    expect(stub).toEqual(['A']); // Most values always first in stub
  });

  it('when >2 multi-value vars and product >=13 only 2nd goes to heading; rest sorted into stub after most', () => {
    const variables = [
      createVariable('A', VartypeEnum.REGULAR_VARIABLE, 20), // most
      createVariable('B', VartypeEnum.REGULAR_VARIABLE, 7), // 2nd
      createVariable('C', VartypeEnum.TIME_VARIABLE, 3), // 3rd -> product 7*3 = 21 >= 13
      createVariable('D', VartypeEnum.CONTENTS_VARIABLE, 2), // remaining (sorted first)
      createVariable('E', VartypeEnum.GEOGRAPHICAL_VARIABLE, 2), // remaining
    ];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    // Remaining multi-value variables (C,D,E) sorted by type precedence: D (Contents), C (Time), E (Other)
    // They are added after A (most values) first
    expect(heading).toEqual(['B']);
    expect(stub).toEqual(['A', 'D', 'C', 'E']);
  });

  it('single-value variables injected at start of stub if headingColumns > 24', () => {
    // Scenario: one heading variable with >24 values so headingColumns > 24
    const big1 = createVariable('X', VartypeEnum.REGULAR_VARIABLE, 50);
    const big2 = createVariable('Y', VartypeEnum.REGULAR_VARIABLE, 30); // goes to heading
    const big3 = createVariable('Z', VartypeEnum.REGULAR_VARIABLE, 10); // remaining -> stub (before most)
    const singleTime = createVariable('S1', VartypeEnum.TIME_VARIABLE, 1);
    const singleContents = createVariable(
      'S2',
      VartypeEnum.CONTENTS_VARIABLE,
      1,
    );

    const variables = [big1, big2, big3, singleTime, singleContents];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    expect(heading).toEqual(['Y']);
    expect(stub).toEqual(['S2', 'S1', 'X', 'Z']);
  });

  it('single-value variables injected at start of heading if headingColumns <= 24', () => {
    const multi1 = createVariable('A', VartypeEnum.REGULAR_VARIABLE, 10);
    const multi2 = createVariable('B', VartypeEnum.REGULAR_VARIABLE, 3); // 2nd goes to heading
    const single1 = createVariable('S1', VartypeEnum.CONTENTS_VARIABLE, 1);
    const single2 = createVariable('S2', VartypeEnum.TIME_VARIABLE, 1);
    const variables = [multi1, multi2, single1, single2];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    // headingColumns = values in B (3) initially; <=24 so single-value vars added to heading start
    // singleValueVars sorted: Contents (S1) then Time (S2); loop adds S2 then S1 via unshift -> final order S1,S2,B
    expect(heading).toEqual(['S1', 'S2', 'B']);
    expect(stub).toEqual(['A']);
  });

  it('handles all single-value variables (no multi-value)', () => {
    const variables = [
      createVariable('A', VartypeEnum.REGULAR_VARIABLE, 1),
      createVariable('B', VartypeEnum.TIME_VARIABLE, 1),
      createVariable('C', VartypeEnum.CONTENTS_VARIABLE, 1),
    ];
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable(variables, stub, heading);

    // No headingColumns beyond 1 so <=24 => single-value vars added to heading in precedence order
    expect(heading).toEqual(['C', 'B', 'A']);
    expect(stub).toEqual([]);
  });

  it('handles empty variables array gracefully', () => {
    const stub: string[] = [];
    const heading: string[] = [];

    autoPivotTable([], stub, heading);

    expect(stub).toEqual([]);
    expect(heading).toEqual([]);
  });
});

// Move helper to outer scope to satisfy lint rule
function createVariable(
  id: string,
  type: VartypeEnum,
  valueCount: number,
): Variable {
  return {
    id,
    type,
    label: id,
    mandatory: false,
    values: Array.from({ length: valueCount }, (_, i) => ({
      code: `${id}_${i}`,
      label: `${id}_${i}`,
    })),
  };
}
