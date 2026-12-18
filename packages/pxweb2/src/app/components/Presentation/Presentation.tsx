import cl from 'clsx';
import { useTranslation } from 'react-i18next';
import React, {
  useRef,
  useEffect,
  useState,
  useLayoutEffect,
  Activity,
  useCallback,
} from 'react';
import isEqual from 'lodash/isEqual';
import { useSearchParams } from 'react-router';

import classes from './Presentation.module.scss';
import useApp from '../../context/useApp';
import { ContentTop } from '../ContentTop/ContentTop';
import {
  Table,
  EmptyState,
  PxTable,
  LocalAlert,
  LineChart,
  BarChart,
} from '@pxweb2/pxweb2-ui';
import useTableData from '../../context/useTableData';
import useVariables from '../../context/useVariables';
import { useDebounce } from '@uidotdev/usehooks';
import { getConfig } from '../../util/config/getConfig';
import {
  ViewMode,
  getViewMode,
  getDataViewMode,
} from '../../pages/TableViewer/Utils/tableViewerHelper';

type propsType = {
  readonly selectedTabId: string;
  readonly scrollRef?: React.RefObject<HTMLElement | null>;
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
};

const MemoizedTable = React.memo(
  ({
    pxtable,
    isMobile,
    getVerticalScrollElement,
  }: {
    pxtable: PxTable;
    isMobile: boolean;
    getVerticalScrollElement?: () => HTMLElement | null;
  }) => (
    <Table
      pxtable={pxtable}
      isMobile={isMobile}
      getVerticalScrollElement={getVerticalScrollElement}
    />
  ),
  (prevProps, nextProps) =>
    isEqual(prevProps.pxtable, nextProps.pxtable) &&
    prevProps.isMobile === nextProps.isMobile &&
    prevProps.getVerticalScrollElement === nextProps.getVerticalScrollElement,
);

type PresentationViewProps = {
  readonly pxtable: PxTable;
  readonly viewMode: ViewMode;
  readonly isMobile: boolean;
  readonly chartEnabled: boolean;
  readonly isFadingTable: boolean;
  readonly gradientContainerRef: React.RefObject<HTMLDivElement | null>;
  readonly tableContainerRef: React.RefObject<HTMLDivElement | null>;
  readonly getVerticalScrollElement: () => HTMLElement | null;
};

function PresentationView({
  pxtable,
  viewMode,
  isMobile,
  chartEnabled,
  isFadingTable,
  gradientContainerRef,
  tableContainerRef,
  getVerticalScrollElement,
}: Readonly<PresentationViewProps>) {
  const { t } = useTranslation();
  const { setChart } = useTableData();
  const staticTitle = useVariables().pxTableMetadata?.label ?? '';
  const { screenSize } = useApp();
  const numberFormatter = useCallback(
    (value: number) => t('number.simple_number', { value: `${value}` }),
    [t],
  );

  const lineChartEmptyStateTitle = t(
    'presentation_page.main_content.chart.warnings.multiple_units.title',
  );
  const lineChartEmptyStateDescription = t(
    'presentation_page.main_content.chart.warnings.multiple_units.description',
  );
  const showMoreText = t(
    'presentation_page.main_content.chart.legend.show_more',
  );
  const showLessText = t(
    'presentation_page.main_content.chart.legend.show_less',
  );

  return (
    <>
      <Activity mode={viewMode === 'table' ? 'visible' : 'hidden'}>
        <div className={classes.gradientContainer} ref={gradientContainerRef}>
          <div className={classes.tableContainer} ref={tableContainerRef}>
            <MemoizedTable
              pxtable={pxtable}
              isMobile={isMobile}
              getVerticalScrollElement={getVerticalScrollElement}
            />
          </div>
        </div>
      </Activity>
      {chartEnabled && (
        <>
          <Activity mode={viewMode === 'linechart' ? 'visible' : 'hidden'}>
            <div
              className={cl(classes.chartContainer, {
                [classes.fadeChart]: isFadingTable,
              })}
            >
              <LineChart
                pxtable={pxtable}
                staticTitle={staticTitle}
                onChartReady={setChart}
                screenSize={screenSize}
                numberFormatter={numberFormatter}
                translations={{
                  showMore: showMoreText,
                  showLess: showLessText,
                  emptyStateTitle: lineChartEmptyStateTitle,
                  emptyStateDescription: lineChartEmptyStateDescription,
                }}
              />
            </div>
          </Activity>
          <Activity mode={viewMode === 'barchart' ? 'visible' : 'hidden'}>
            <div
              className={cl(classes.chartContainer, {
                [classes.fadeChart]: isFadingTable,
              })}
            >
              <BarChart
                pxtable={pxtable}
                staticTitle={staticTitle}
                onChartReady={setChart}
                screenSize={screenSize}
                numberFormatter={numberFormatter}
                translations={{
                  showMore: showMoreText,
                  showLess: showLessText,
                  emptyStateTitle: lineChartEmptyStateTitle,
                  emptyStateDescription: lineChartEmptyStateDescription,
                }}
              />
            </div>
          </Activity>
          <Activity
            mode={viewMode === 'horizontalbarchart' ? 'visible' : 'hidden'}
          >
            <div
              className={cl(classes.chartContainer, {
                [classes.fadeChart]: isFadingTable,
              })}
            >
              <BarChart
                pxtable={pxtable}
                staticTitle={staticTitle}
                onChartReady={setChart}
                screenSize={screenSize}
                orientation="horizontal"
                numberFormatter={numberFormatter}
                translations={{
                  showMore: showMoreText,
                  showLess: showLessText,
                  emptyStateTitle: lineChartEmptyStateTitle,
                  emptyStateDescription: lineChartEmptyStateDescription,
                }}
              />
            </div>
          </Activity>
        </>
      )}
    </>
  );
}

export function Presentation({
  selectedTabId,
  scrollRef,
  isExpanded,
  setIsExpanded,
}: Readonly<propsType>) {
  const { isMobile, getSavedQueryId } = useApp();
  const config = getConfig();
  const chartEnabled = config.features?.chartEnabled === true;
  const { i18n, t } = useTranslation();
  const tableData = useTableData();
  const variablesChanged = useVariables();
  const [searchParams] = useSearchParams();
  const viewMode = getViewMode(searchParams, chartEnabled);
  const previousViewMode = useRef(viewMode);
  const preserveChartPivot = useRef(false);
  const { setHasExplicitChartPivot } = tableData;
  const variables = useDebounce(useVariables(), 500);
  const {
    pxTableMetadata,
    hasLoadedInitialSelection,
    isLoadingMetadata,
    selectedVBValues,
  } = variables;
  const tableId: string = selectedTabId;
  const getVerticalScrollElement = useCallback((): HTMLElement | null => {
    if (!scrollRef || typeof scrollRef === 'function') {
      return null;
    }
    return scrollRef.current;
  }, [scrollRef]);
  const [isMissingMandatoryVariables, setIsMissingMandatoryVariables] =
    useState(false);
  const [initialRun, setInitialRun] = useState(true);
  const { isFadingTable, setIsFadingTable } = tableData;
  const [isMandatoryNotSelectedFirst, setIsMandatoryNotSelectedFirst] =
    useState(true);

  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const gradientContainerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const viewChanged = previousViewMode.current !== viewMode;
    preserveChartPivot.current =
      !viewChanged && viewMode !== 'table' && tableData.hasExplicitChartPivot;
    if (viewChanged) {
      previousViewMode.current = viewMode;
      setHasExplicitChartPivot(false);
    }
  }, [viewMode, tableData.hasExplicitChartPivot, setHasExplicitChartPivot]);

  useEffect(() => {
    const checkScrollAndGradient = () => {
      const container = tableContainerRef.current;
      // container to keep the gradient
      const containerGradient = gradientContainerRef.current;
      if (container && containerGradient) {
        // is the table scrollable horisontally?
        // had to substract 3 from scrollwidth. Because of border?
        const needsScroll = container.scrollWidth - 3 > container.clientWidth;
        if (needsScroll) {
          containerGradient.classList.remove(classes.hidegradientRight);
          containerGradient.classList.add(classes.hidegradientLeft);
          //  Check if scrolled to the rightmost side
          // had to substract 3 from scrollwidth. Because of border?
          if (
            container.scrollLeft + container.clientWidth >=
            container.scrollWidth - 3
          ) {
            containerGradient.classList.add(classes.hidegradientRight);
          }
          // scrolled, show left gradient
          if (container.scrollLeft > 0) {
            containerGradient.classList.remove(classes.hidegradientLeft);
          }
        } else {
          containerGradient.classList.add(
            classes.hidegradientRight,
            classes.hidegradientLeft,
          );
        }
      }
    };
    const currentContainer = tableContainerRef.current;
    // Add event listener and initial check to see if gradient should be hiddden or shown
    if (currentContainer) {
      currentContainer.addEventListener('scroll', checkScrollAndGradient);
      checkScrollAndGradient(); // Initial check on mount
    }
    // Add resize event listener to update on window resize
    window.addEventListener('resize', checkScrollAndGradient);

    return () => {
      window.removeEventListener('resize', checkScrollAndGradient);
      if (currentContainer) {
        currentContainer.removeEventListener('scroll', checkScrollAndGradient);
      }
    };
  });

  // Get the right view mode when switching between mobile/desktop screen sizes.
  useEffect(() => {
    if (viewMode === 'table') {
      if (isMobile) {
        tableData.pivotToMobile();
      } else {
        tableData.pivotToDesktop();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  useEffect(() => {
    const hasSelectedValues = variables.getNumberOfSelectedValues() > 0;
    const hasSelectedMandatoryVariables = pxTableMetadata?.variables
      .filter((variable) => variable.mandatory)
      .every((variable) =>
        selectedVBValues.some(
          (selectedVariable) =>
            selectedVariable.id === variable.id &&
            selectedVariable.values.length > 0,
        ),
      );

    if (initialRun && !hasSelectedValues) {
      if (getSavedQueryId()?.length > 0) {
        const dataViewMode = getDataViewMode(viewMode, isMobile);
        tableData.fetchSavedQuery(getSavedQueryId(), i18n, dataViewMode);
      } else {
        fetchTableDataIfAllowed();
      }
      setIsMissingMandatoryVariables(false);
    } else {
      if (
        hasSelectedMandatoryVariables &&
        hasLoadedInitialSelection &&
        !isLoadingMetadata &&
        !initialRun
      ) {
        setIsFadingTable(true);
        fetchTableDataIfAllowed();
        setIsMissingMandatoryVariables(false);
      }
      if (!hasSelectedMandatoryVariables && !initialRun) {
        setIsMissingMandatoryVariables(true);
      }
      if (initialRun) {
        setInitialRun(false);
      }
    }
    // Fetch only when the table or debounced selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId, selectedVBValues]);

  useEffect(() => {
    setIsFadingTable(true);
  }, [variablesChanged]);

  useLayoutEffect(() => {
    if (variables.isMatrixSizeAllowed) {
      setIsFadingTable(false); // Stop fading once data is loaded
    }
  }, [tableData.data, variables]);

  function fetchTableDataIfAllowed() {
    if (variables.isMatrixSizeAllowed) {
      const dataViewMode = getDataViewMode(viewMode, isMobile);
      tableData.fetchTableData(
        tableId,
        i18n,
        dataViewMode,
        preserveChartPivot.current,
      );
    } else {
      // fade table and give warning
      setIsFadingTable(true);
    }
  }

  useEffect(() => {
    if (isMissingMandatoryVariables) {
      setIsMandatoryNotSelectedFirst(true);
    } else {
      setIsMandatoryNotSelectedFirst(false);
    }
  }, [variables.isMatrixSizeAllowed]);

  useEffect(() => {
    if (!variables.isMatrixSizeAllowed) {
      setIsMandatoryNotSelectedFirst(false);
    }
  }, [isMissingMandatoryVariables]);

  const shouldShowNormalPresentation = !isMissingMandatoryVariables;
  const shouldShowStalePresentation =
    isMissingMandatoryVariables &&
    !variables.isMatrixSizeAllowed &&
    !isMandatoryNotSelectedFirst;
  const shouldShowMissingMandatoryEmptyState =
    !isLoadingMetadata &&
    isMissingMandatoryVariables &&
    (variables.isMatrixSizeAllowed || isMandatoryNotSelectedFirst);

  useEffect(() => {
    if (!variables.isMatrixSizeAllowed && !isMandatoryNotSelectedFirst) {
      // Scroll to the top of the page when the Alert is shown
      if (scrollRef && typeof scrollRef !== 'function' && scrollRef.current) {
        scrollRef.current.scrollTo({
          top: 0,
          behavior: 'instant',
        });
      }
    }
  }, [variables.isMatrixSizeAllowed, isMandatoryNotSelectedFirst, scrollRef]);

  return (
    <main
      className={cl(classes.contentContainer, {
        [classes.fadeTable]: isFadingTable,
      })}
    >
      {tableData.data && pxTableMetadata && (
        <>
          <ContentTop
            staticTitle={pxTableMetadata?.label}
            pxtable={tableData.data}
            pathElements={pxTableMetadata?.pathElements ?? []}
            isExpanded={isExpanded}
            setIsExpanded={setIsExpanded}
          />

          {!variables.isMatrixSizeAllowed && !isMandatoryNotSelectedFirst && (
            <div
              role="alert"
              style={{
                width: '100%',
              }}
            >
              <LocalAlert
                variant="warning"
                heading={t(
                  'presentation_page.main_content.table.warnings.to_many_values_selected.title',
                )}
              >
                {' '}
                {t(
                  'presentation_page.main_content.table.warnings.to_many_values_selected.description1',
                )}{' '}
                <strong>
                  {t(
                    'presentation_page.main_content.table.warnings.to_many_values_selected.selectedCells',
                    {
                      selectedCells: t(
                        'number.simple_number_with_zero_decimal',
                        {
                          value: String(variables.getSelectedMatrixSize()),
                        },
                      ),
                    },
                  )}
                </strong>{' '}
                {t(
                  'presentation_page.main_content.table.warnings.to_many_values_selected.description2',
                )}{' '}
                <strong>
                  {t(
                    'presentation_page.main_content.table.warnings.to_many_values_selected.maxCells',
                    {
                      maxCells: t('number.simple_number_with_zero_decimal', {
                        value: String(config.maxDataCells),
                      }),
                    },
                  )}
                </strong>{' '}
                {t(
                  'presentation_page.main_content.table.warnings.to_many_values_selected.description3',
                )}{' '}
              </LocalAlert>
            </div>
          )}

          {(shouldShowNormalPresentation || shouldShowStalePresentation) && (
            <PresentationView
              pxtable={tableData.data}
              viewMode={viewMode}
              isMobile={isMobile}
              chartEnabled={chartEnabled}
              isFadingTable={isFadingTable}
              gradientContainerRef={gradientContainerRef}
              tableContainerRef={tableContainerRef}
              getVerticalScrollElement={getVerticalScrollElement}
            />
          )}
          {shouldShowMissingMandatoryEmptyState && (
            <EmptyState
              svgName="ManWithMagnifyingGlass"
              headingTxt={t(
                'presentation_page.main_content.table.warnings.missing_mandatory.title',
              )}
              descriptionTxt={t(
                'presentation_page.main_content.table.warnings.missing_mandatory.description',
              )}
            />
          )}
        </>
      )}
    </main>
  );
}

export default Presentation;
