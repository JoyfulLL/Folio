import { createClientSessionId } from '@/shared/lib/id';
import { useEffect, useRef, useState } from 'react';
import moment from 'moment';
import { MdiIcon } from '@/app/mdi-icon';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { SettingCard } from '@/features/settings/settings-controls';
import { clearAllData, exportData, getDataStatistics, type DataStatisticsResponse } from '@/api/settings';
import { importTransactions, type TransactionCreateRequest } from '@/api/transactions';
import { listAccounts } from '@/api/accounts';
import { fetchTransactionCategories, flattenCategories } from '@/features/overview/overview-data';
import type { AccountInfoResponse } from '@/api/types';
import { majorToCents } from '@/shared/lib/money';
import { parseDelimited } from '@/shared/lib/csv';
import { mdiAlertOutline, mdiClose } from '@mdi/js';
import '@/styles/legacy/settings-pages.scss';

interface CategoryOption {
    id: string;
    name: string;
}

export function DataManagementSettingsPage() {
    const importInputRef = useRef<HTMLInputElement>(null);
    const [statistics, setStatistics] = useState<DataStatisticsResponse | null>(null);
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categories, setCategories] = useState<CategoryOption[]>([]);
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [clearPassword, setClearPassword] = useState('');
    const [clearing, setClearing] = useState(false);
    const [rows, setRows] = useState<string[][]>([]);
    const [hasHeader, setHasHeader] = useState(true);
    const [dateColumn, setDateColumn] = useState(0);
    const [descriptionColumn, setDescriptionColumn] = useState(1);
    const [amountColumn, setAmountColumn] = useState(2);
    const [importType, setImportType] = useState(3);
    const [accountId, setAccountId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        void getDataStatistics()
            .then(setStatistics)
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to load data statistics'));

        void listAccounts({ visibleOnly: true })
            .then((result) => {
                setAccounts(result);
                setAccountId((current) => current || result[0]?.id || '');
            })
            .catch(() => undefined);

        void fetchTransactionCategories()
            .then((result) => {
                const options = [...flattenCategories(result).values()].map((category) => ({
                    id: category.id,
                    name: category.name,
                }));
                setCategories(options);
                setCategoryId((current) => current || options[0]?.id || '');
            })
            .catch(() => undefined);
    }, []);

    async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (!file) {
            return;
        }

        const text = await file.text();
        setRows(parseDelimited(text, file.name.toLowerCase().endsWith('.tsv') ? '\t' : ','));
    }

    async function exportAll(): Promise<void> {
        try {
            const blob = await exportData('csv');
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `folio-transactions-${moment().format('YYYYMMDD')}.csv`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            showSnackbarMessage('Data exported');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to export data');
        }
    }

    async function confirmClearAllData(): Promise<void> {
        setClearing(true);
        try {
            await clearAllData({ password: clearPassword });
            setShowClearDialog(false);
            setClearPassword('');
            showSnackbarMessage('All data cleared');
            setStatistics(await getDataStatistics());
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to clear data');
        } finally {
            setClearing(false);
        }
    }

    async function submitImport(): Promise<void> {
        if (!accountId || !categoryId || rows.length === 0) {
            showSnackbarMessage('Please select an account, a category and a file');
            return;
        }

        const dataRows = hasHeader ? rows.slice(1) : rows;
        const transactions: TransactionCreateRequest[] = dataRows
            .filter((row) => row.length > Math.max(dateColumn, descriptionColumn, amountColumn))
            .map((row, index) => {
                const parsedAmount = Number.parseFloat(String(row[amountColumn] ?? '').replace(/[^\d.-]/g, ''));
                const cents = majorToCents(Number.isFinite(parsedAmount) ? Math.abs(parsedAmount) : 0);
                const parsedTime = moment(row[dateColumn], moment.ISO_8601, true);
                const time = parsedTime.isValid() ? parsedTime.unix() : moment(row[dateColumn]).unix();

                return {
                    type: importType,
                    categoryId,
                    time: Number.isFinite(time) ? time : Math.floor(Date.now() / 1000),
                    utcOffset: -new Date().getTimezoneOffset(),
                    sourceAccountId: accountId,
                    destinationAccountId: '0',
                    sourceAmount: String(cents),
                    destinationAmount: '0',
                    hideAmount: false,
                    tagIds: [],
                    pictureIds: [],
                    comment: row[descriptionColumn] ?? '',
                    clientSessionId: `import-${Date.now()}-${index}`,
                };
            });

        if (transactions.length === 0) {
            showSnackbarMessage('No transactions found in the file');
            return;
        }

        setImporting(true);
        try {
            const result = await importTransactions({ transactions, clientSessionId: createClientSessionId() });
            showSnackbarMessage(`Imported ${result.importedCount} of ${result.totalCount} transactions`);
            setRows([]);
            setStatistics(await getDataStatistics());
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Failed to import data');
        } finally {
            setImporting(false);
        }
    }

    return (
        <div className="flex flex-col gap-4">
            <SettingCard title="Data Export">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">Export all transaction data to a CSV file.</span>
                    {statistics && (
                        <div className="flex flex-wrap gap-4 text-body-medium text-medium-emphasis">
                            <span>Accounts: {statistics.totalAccountCount}</span>
                            <span>Transactions: {statistics.totalTransactionCount}</span>
                            <span>Categories: {statistics.totalTransactionCategoryCount}</span>
                            <span>Tags: {statistics.totalTransactionTagCount}</span>
                        </div>
                    )}
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn folio-btn--primary" onClick={() => void exportAll()}>
                            Export All Data
                        </button>
                    </div>
                </div>
            </SettingCard>

            <SettingCard title="Data Import">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">
                        Import a CSV or TSV file by mapping its date, description and amount columns.
                    </span>
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn" onClick={() => importInputRef.current?.click()}>
                            Choose File
                        </button>
                        <input
                            ref={importInputRef}
                            type="file"
                            accept=".csv,.tsv,text/csv,text/tab-separated-values"
                            className="hidden"
                            onChange={(event) => void handleImportFile(event)}
                        />
                    </div>

                    {rows.length > 0 && (
                        <div className="flex flex-col gap-3">
                            <span className="text-body-medium">{rows.length} rows loaded</span>
                            <div className="flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-2 text-body-medium">
                                    <input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />
                                    First row is header
                                </label>
                                <select className="folio-select" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
                                    {accounts.map((account) => (
                                        <option key={account.id} value={account.id}>
                                            {account.name} ({account.currency})
                                        </option>
                                    ))}
                                </select>
                                <select className="folio-select" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                                <select className="folio-select" value={importType} onChange={(event) => setImportType(Number(event.target.value))}>
                                    <option value={3}>Expense</option>
                                    <option value={2}>Income</option>
                                </select>
                                <select className="folio-select" value={dateColumn} onChange={(event) => setDateColumn(Number(event.target.value))}>
                                    {rows[0]?.map((_, index) => (
                                        <option key={`date-${index}`} value={index}>
                                            Date column {index + 1}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    className="folio-select"
                                    value={descriptionColumn}
                                    onChange={(event) => setDescriptionColumn(Number(event.target.value))}
                                >
                                    {rows[0]?.map((_, index) => (
                                        <option key={`desc-${index}`} value={index}>
                                            Description column {index + 1}
                                        </option>
                                    ))}
                                </select>
                                <select className="folio-select" value={amountColumn} onChange={(event) => setAmountColumn(Number(event.target.value))}>
                                    {rows[0]?.map((_, index) => (
                                        <option key={`amount-${index}`} value={index}>
                                            Amount column {index + 1}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <button type="button" className="folio-btn folio-btn--primary" disabled={importing} onClick={() => void submitImport()}>
                                {importing ? 'Importing…' : 'Import Transactions'}
                            </button>
                        </div>
                    )}
                </div>
            </SettingCard>

            <SettingCard title="Danger Zone">
                <div className="folio-panel__body flex flex-col gap-4">
                    <span className="text-body-large text-medium-emphasis">
                        You CANNOT undo this action. "Clear All Data" will clear your accounts, transaction categories, tags and transactions data.
                    </span>
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="folio-btn folio-btn--danger" onClick={() => setShowClearDialog(true)}>
                            Clear All Data
                        </button>
                    </div>
                </div>

                {showClearDialog && (
                    <div
                        className="folio-dialog-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                setShowClearDialog(false);
                            }
                        }}
                    >
                        <div className="folio-dialog folio-dialog--narrow" role="dialog" aria-modal="true" aria-label="Clear All Data">
                            <div className="folio-dialog__header">
                                <h2 className="folio-dialog__title">Clear All Data</h2>
                                <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={() => setShowClearDialog(false)}>
                                    <MdiIcon path={mdiClose} size={22} />
                                </button>
                            </div>
                            <div className="folio-dialog__content flex flex-col gap-3">
                                <div className="flex items-center gap-2">
                                    <MdiIcon path={mdiAlertOutline} size={22} className="text-red-600" />
                                    <span className="text-body-large">Are you sure you want to clear all data?</span>
                                </div>
                                <span className="text-body-medium text-medium-emphasis">
                                    All accounts, transaction categories, tags and transactions will be permanently deleted. You CANNOT undo this action.
                                </span>
                                <label className="folio-field">
                                    <input
                                        type="password"
                                        placeholder="Password"
                                        value={clearPassword}
                                        onChange={(event) => setClearPassword(event.target.value)}
                                    />
                                </label>
                            </div>
                            <div className="folio-dialog__footer">
                                <button
                                    type="button"
                                    className="folio-btn folio-btn--danger"
                                    disabled={clearing}
                                    onClick={() => void confirmClearAllData()}
                                >
                                    {clearing ? 'Clearing…' : 'Clear All Data'}
                                </button>
                                <button type="button" className="folio-btn folio-btn--tonal" onClick={() => setShowClearDialog(false)}>
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </SettingCard>
        </div>
    );
}
