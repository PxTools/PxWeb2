import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';

import { DrawerEdit } from './DrawerEdit';
import { PivotType } from '../../../context/PivotType';

interface MockActionItemProps {
  label?: string;
  onClick?: () => void;
  iconName?: string;
  ariaLabel?: string;
  isLoading?: boolean;
  [key: string]: unknown;
}

const mockPivot = vi.fn();
const mockPivotManual = vi.fn();

function mockBuildTableTitle() {
  return {
    contentText: 'Population',
    firstTitlePart: 'First Part',
    lastTitlePart: 'Last Part',
  };
}

function mockTranslate(
  key: string,
  _defaultValue?: string,
  options?: Record<string, string>,
) {
  return key ===
    'presentation_page.side_menu.edit.customize.auto_pivot.screen_reader_announcement'
    ? `Table organised after ${options?.table_heading}`
    : key ===
        'presentation_page.side_menu.edit.customize.pivot.screen_reader_announcement'
      ? `Table rotated after ${options?.first_variables} and ${options?.last_variable}`
      : key === 'presentation_page.common.table_title_by'
        ? 'by'
        : key === 'presentation_page.common.table_title_and'
          ? 'and'
          : key;
}

const mockTableData = {
  stub: [{ id: 'variable1', name: 'variable1' }],
  heading: [{ id: 'variable2', name: 'variable2' }],
};

// Mock dependencies
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: mockTranslate,
  }),
}));

vi.mock('../../../context/useTableData', () => ({
  default: () => ({
    pivot: mockPivot,
    pivotManual: mockPivotManual,
    setIsFadingTable: vi.fn(),
    data: mockTableData,
    buildTableTitle: mockBuildTableTitle,
  }),
}));

vi.mock('../../ManualPivoting/ManualPivoting', () => ({
  default: ({
    onClose,
    headerVariables,
    stubVariables,
  }: {
    onClose: (
      updated: boolean,
      headerItems: { id: string }[],
      stubItems: { id: string }[],
    ) => void;
    headerVariables: { id: string }[];
    stubVariables: { id: string }[];
  }) => (
    <>
      <button onClick={() => onClose(true, headerVariables, stubVariables)}>
        Confirm
      </button>
      <button onClick={() => onClose(false, headerVariables, stubVariables)}>
        Cancel
      </button>
    </>
  ),
}));

vi.mock('@pxweb2/pxweb2-ui', () => ({
  ContentBox: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="content-box">{children}</div>
  ),
  ActionItem: ({
    label,
    onClick,
    iconName,
    ariaLabel,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    isLoading,
    ...props
  }: MockActionItemProps) => (
    <button
      data-testid="action-item"
      data-icon={iconName}
      aria-label={ariaLabel}
      onClick={onClick}
      {...props}
    >
      {label}
    </button>
  ),
  LocalAlert: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="alert">{children}</div>
  ),
}));

vi.mock('../../../context/useApp', () => ({
  default: () => ({ isMobile: false }),
}));

vi.mock('../../../context/useAccessibility', () => ({
  default: () => ({
    addModal: vi.fn(),
    removeModal: vi.fn(),
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe('DrawerEdit', () => {
  it('renders successfully', () => {
    render(<DrawerEdit />);

    expect(screen.getByTestId('content-box')).toBeInTheDocument();
    // Three action buttons: auto pivot, clockwise pivot, and manual rearrange
    const buttons = screen.getAllByTestId('action-item');
    expect(buttons).toHaveLength(3);
    // Check labels via translation keys
    expect(
      screen.getByText(
        'presentation_page.side_menu.edit.customize.auto_pivot.title',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'presentation_page.side_menu.edit.customize.pivot.title',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'presentation_page.side_menu.edit.customize.manual_pivoting.title',
      ),
    ).toBeInTheDocument();
  });

  it('has correct display name', () => {
    expect(DrawerEdit.displayName).toBe('DrawerEdit');
  });

  it.each([
    { button: 'Confirm', applied: true },
    { button: 'Cancel', applied: false },
  ])(
    'applies a manual pivot only on confirmation: $button',
    async ({ button, applied }) => {
      render(<DrawerEdit />);
      const user = userEvent.setup();
      await user.click(
        screen.getByText(
          'presentation_page.side_menu.edit.customize.manual_pivoting.title',
        ),
      );
      await user.click(screen.getByText(button));

      if (applied) {
        expect(mockPivotManual).toHaveBeenCalledWith(
          ['variable2'],
          ['variable1'],
          false,
        );
      } else {
        expect(mockPivotManual).not.toHaveBeenCalled();
      }
    },
  );

  it('calls pivot with PivotType.Clockwise on its button click', async () => {
    render(<DrawerEdit />);
    const user = userEvent.setup();
    const clockwiseButton = screen.getByText(
      'presentation_page.side_menu.edit.customize.pivot.title',
    );
    await user.click(clockwiseButton);
    await waitFor(
      () => {
        expect(mockPivot).toHaveBeenCalledWith(PivotType.Clockwise);
        expect(mockPivot).toHaveBeenCalledTimes(1);
        expect(screen.getAllByRole('status')[1]).toHaveTextContent(
          'Table rotated after First Part and Last Part',
        );
      },
      { timeout: 2000 },
    );
  });

  it('calls pivot with PivotType.Auto on its button click', async () => {
    render(<DrawerEdit />);
    const user = userEvent.setup();
    const autoButton = screen.getByText(
      'presentation_page.side_menu.edit.customize.auto_pivot.title',
    );
    await user.click(autoButton);
    await waitFor(
      () => {
        expect(mockPivot).toHaveBeenCalledWith(PivotType.Auto);
        expect(mockPivot).toHaveBeenCalledTimes(1);
        expect(screen.getAllByRole('status')[0]).toHaveTextContent(
          'Table organised after Population by First Part and Last Part',
        );
      },
      { timeout: 2000 },
    );
  });
});
