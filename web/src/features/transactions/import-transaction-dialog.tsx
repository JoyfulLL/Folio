import { useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment';
import { mdiCheck, mdiClose, mdiUploadOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { t } from '@/locales/t';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { cn } from '@/shared/lib/utils';
import { createClientSessionId } from '@/shared/lib/id';
import { formatMoney } from '@/shared/lib/money';
import { SUPPORTED_IMPORT_FILE_CATEGORY_AND_TYPES } from '@/consts/import_transaction';
import { SUPPORTED_FILE_ENCODINGS } from '@/consts/file';
import { TransactionType } from '@/core/transaction';
import { ImportTransactionColumnType, ImportTransactionDataMapping } from '@/core/import_transaction';
import { KnownAmountFormat } from '@/core/numeral';
import { KnownDateTimeFormat } from '@/core/datetime';
import { listAccounts } from '@/api/accounts';
import { importTransactions, parseImportCustomFile, parseImportTransactions } from '@/api/transactions';
import type { AccountInfoResponse } from '@/api/types';
import { ImportTransaction, type ImportTransactionResponsePageWrapper } from '@/models/imported_transaction';
import { fetchTransactionCategories, flattenCategories } from '@/features/overview/overview-data';
import '@/styles/legacy/data-pages.scss';

type Step = 'upload' | 'check' | 'complete';

interface ImportTransactionDialogProps {
    show: boolean;
    onClose: () => void;
    onImported?: () => void;
}

const CUSTOM_FILE_TYPES = new Set(['dsv', 'dsv_data', 'excel']);
const AI_FILE_TYPES = new Set(['ai_txt', 'ai_image']);

const TYPE_LABELS: Record<number, string> = {
    [TransactionType.ModifyBalance]: 'Modify Balance',
    [TransactionType.Income]: 'Income',
    [TransactionType.Expense]: 'Expense',
    [TransactionType.Transfer]: 'Transfer',
};

const CATEGORY_TYPE_IDS: Record<number, number> = {
    [TransactionType.Income]: 1,
    [TransactionType.Expense]: 2,
    [TransactionType.Transfer]: 3,
};

function extensionList(value: string): string {
    return value.split(',').filter(Boolean).join(', ');
}

export function ImportTransactionDialog({ show, onClose, onImported }: ImportTransactionDialogProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [step, setStep] = useState<Step>('upload');
    const [fileType, setFileType] = useState('folio');
    const [fileSubType, setFileSubType] = useState('folio_csv');
    const [file, setFile] = useState<File | null>(null);
    const [rows, setRows] = useState<ImportTransaction[]>([]);
    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categories, setCategories] = useState<ReturnType<typeof flattenCategories>>(new Map());
    const [importedCount, setImportedCount] = useState(0);
    const [totalCount, setTotalCount] = useState(0);
    const [importError, setImportError] = useState('');
    const [busy, setBusy] = useState(false);
    const [fileEncoding, setFileEncoding] = useState(SUPPORTED_FILE_ENCODINGS[0]);
    const [textData, setTextData] = useState('');
    const [aiPrompt, setAiPrompt] = useState('');
    const [additionalOptions, setAdditionalOptions] = useState<Record<string, boolean>>({});
    const [customRows, setCustomRows] = useState<string[][]>([]);
    const [customMapping, setCustomMapping] = useState<ImportTransactionDataMapping | null>(null);
    const [amountFormat, setAmountFormat] = useState(KnownAmountFormat.DotDecimalSeparator.type);

    const fileTypes = useMemo(() => SUPPORTED_IMPORT_FILE_CATEGORY_AND_TYPES, []);
    const selectedType = useMemo(
        () => fileTypes.flatMap((category) => category.fileTypes).find((item) => item.type === fileType),
        [fileTypes, fileType],
    );
    const subTypes = selectedType?.subTypes ?? [];
    const selectedSubType = subTypes.find((item) => item.type === fileSubType) ?? subTypes[0];
    const acceptedExtensions = selectedSubType?.extensions || selectedType?.extensions || '.csv,.tsv';
    const selectedCount = rows.filter((row) => row.selected).length;
    const isCustomImport = CUSTOM_FILE_TYPES.has(fileType);
    const isTextImport = !!selectedType?.dataFromTextbox;
    const isAIImport = AI_FILE_TYPES.has(fileType);
    const detectedCustomTypes = useMemo(
        () => customMapping?.parseFileAllTransactionTypes(customRows) ?? [],
        [customMapping, customRows],
    );

    function effectiveFile(): File | null {
        if (isTextImport) {
            const name = fileSubType.includes('tsv') ? 'import.tsv' : 'import.txt';
            return new File([textData], name, { type: 'text/plain' });
        }
        return file;
    }

    useEffect(() => {
        if (!show) {
            return;
        }

        setStep('upload');
        setFileType('folio');
        setFileSubType('folio_csv');
        setFile(null);
        setRows([]);
        setImportedCount(0);
        setTotalCount(0);
        setImportError('');
        setBusy(false);
        setFileEncoding(SUPPORTED_FILE_ENCODINGS[0]);
        setTextData('');
        setAiPrompt('');
        setAdditionalOptions({});
        setCustomRows([]);
        setCustomMapping(null);
        setAmountFormat(KnownAmountFormat.DotDecimalSeparator.type);

        document.body.style.overflow = 'hidden';
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !busy) {
                onClose();
            }
        };
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [show]);

    useEffect(() => {
        if (!show || step !== 'check') {
            return;
        }

        void Promise.all([
            listAccounts({ visibleOnly: false }),
            fetchTransactionCategories().then((list) => flattenCategories(list)),
        ]).then(([accountList, categoryMap]) => {
            setAccounts(accountList);
            setCategories(categoryMap);
        }).catch(() => undefined);
    }, [show, step]);

    if (!show) {
        return null;
    }

    function resetFile(): void {
        setFile(null);
        setCustomRows([]);
        setCustomMapping(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }

    function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
        setFile(event.target.files?.[0] ?? null);
    }

    async function loadCustomPreview(): Promise<string[][]> {
        const source = effectiveFile();
        if (!source) {
            throw new Error(t('Please select a file to import'));
        }

        const rows = await parseImportCustomFile({
            fileType: selectedSubType?.type ?? fileType,
            fileEncoding,
            file: source,
        });
        const separator = fileSubType === 'custom_ssv' ? ';' : fileSubType === 'custom_tsv' ? '\t' : ',';

        setCustomRows(rows);
        setCustomMapping((current) => {
            const mapping = current
                ?? ImportTransactionDataMapping.parseFromJson(ImportTransactionDataMapping.createEmpty(separator).toJson())
                ?? ImportTransactionDataMapping.createEmpty(separator);
            if (!mapping.timeFormat) {
                mapping.timeFormat = KnownDateTimeFormat.DefaultDateTime.format;
            }
            return mapping;
        });

        return rows;
    }

    async function parseFile(): Promise<void> {
        const source = effectiveFile();
        if (!source) {
            showSnackbarMessage(t('Please select a file to import'));
            return;
        }

        setBusy(true);
        try {
            if (isCustomImport && customRows.length === 0) {
                await loadCustomPreview();
            }

            const amount = KnownAmountFormat.valueOf(amountFormat);
            const result = await parseImportTransactions({
                fileType: selectedSubType?.type ?? fileType,
                file: source,
                fileEncoding: isCustomImport || isAIImport ? fileEncoding : undefined,
                options: selectedType?.supportedAdditionalOptions ? additionalOptions : undefined,
                aiPrompt: selectedType?.supportedAIAdditionalPrompt ? aiPrompt : undefined,
                columnMapping: customMapping?.dataColumnMapping,
                transactionTypeMapping: customMapping?.transactionTypeMapping,
                hasHeaderLine: customMapping?.includeHeader,
                timeFormat: customMapping?.timeFormat || undefined,
                timezoneFormat: customMapping?.timezoneFormat || undefined,
                amountDecimalSeparator: amount?.decimalSeparator.symbol,
                amountDigitGroupingSymbol: amount?.digitGroupingSymbol?.symbol,
                geoSeparator: customMapping?.geoLocationSeparator,
                geoOrder: customMapping?.geoLocationOrder,
                tagSeparator: customMapping?.tagSeparator,
            });
            const parsed = (result as ImportTransactionResponsePageWrapper).items.map((item, index) => ImportTransaction.of(item, index));

            if (parsed.length === 0) {
                showSnackbarMessage(t('No data to import'));
                return;
            }

            for (const row of parsed) {
                row.selected = row.valid;
            }
            setRows(parsed);
            setStep('check');
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : t('An error occurred'));
        } finally {
            setBusy(false);
        }
    }

    function updateRow(index: number, update: (row: ImportTransaction) => void): void {
        setRows((current) => {
            const next = current.map((row) => ({ ...row }) as ImportTransaction);
            update(next[index]);
            next[index].valid = next[index].isTransactionValid();
            return next;
        });
    }

    async function submitImport(): Promise<void> {
        const transactions = rows.filter((row) => row.selected);

        if (transactions.length === 0) {
            showSnackbarMessage(t('No data to import'));
            return;
        }

        if (transactions.some((row) => !row.valid)) {
            showSnackbarMessage(t('Cannot import invalid transactions'));
            return;
        }

        if (!window.confirm(t('format.misc.confirmImportTransactions', { count: transactions.length }))) {
            return;
        }

        setBusy(true);
        try {
            const requests = transactions.map((row) => {
                const request = row.toCreateRequest();
                return {
                    type: request.type,
                    categoryId: request.categoryId,
                    time: request.time,
                    utcOffset: request.utcOffset,
                    sourceAccountId: request.sourceAccountId,
                    destinationAccountId: request.destinationAccountId,
                    sourceAmount: request.sourceAmount,
                    destinationAmount: request.destinationAmount,
                    hideAmount: request.hideAmount,
                    tagIds: request.tagIds,
                    pictureIds: request.pictureIds,
                    comment: request.comment,
                    clientSessionId: '',
                };
            });
            const result = await importTransactions({ transactions: requests, clientSessionId: createClientSessionId() });
            setImportedCount(result.importedCount);
            setTotalCount(result.totalCount);
            setImportError(result.importedCount === result.totalCount ? '' : t('format.misc.importTransactionStoppedWithCause', { cause: '' }));
            setStep('complete');
            if (result.importedCount > 0) {
                onImported?.();
            }
        } catch (error) {
            setImportedCount(0);
            setTotalCount(transactions.length);
            setImportError(error instanceof Error ? error.message : t('An error occurred'));
            setStep('complete');
        } finally {
            setBusy(false);
        }
    }

    function updateCustomMapping(update: (mapping: ImportTransactionDataMapping) => void): void {
        setCustomMapping((current) => {
            const mapping = ImportTransactionDataMapping.parseFromJson(
                current?.toJson() ?? ImportTransactionDataMapping.createEmpty().toJson(),
            ) ?? ImportTransactionDataMapping.createEmpty();
            update(mapping);
            return mapping;
        });
    }

    function renderCustomOptions(): React.ReactNode {
        if (!isCustomImport && !isAIImport) {
            return null;
        }

        const encodingOptions = selectedType?.supportedEncodings ?? SUPPORTED_FILE_ENCODINGS;
        const additionalOptionKeys = Object.keys(selectedType?.supportedAdditionalOptions ?? {});

        return (
            <div className="import-custom-options">
                {isTextImport && (
                    <label className="folio-dialog__field folio-dialog__field--full">
                        <span className="folio-dialog__field-label">{t('Transaction Data')}</span>
                        <textarea
                            className="folio-textarea min-h-[120px]"
                            value={textData}
                            onChange={(event) => { setTextData(event.target.value); setCustomRows([]); }}
                        />
                    </label>
                )}

                {encodingOptions.length > 0 && (
                    <label className="folio-dialog__field">
                        <span className="folio-dialog__field-label">{t('File Encoding')}</span>
                        <select className="folio-select" value={fileEncoding} onChange={(event) => setFileEncoding(event.target.value)}>
                            {encodingOptions.map((encoding) => (
                                <option key={encoding} value={encoding}>{encoding}</option>
                            ))}
                        </select>
                    </label>
                )}

                {selectedType?.supportedAIAdditionalPrompt && (
                    <label className="folio-dialog__field folio-dialog__field--full">
                        <span className="folio-dialog__field-label">Additional Prompt</span>
                        <textarea
                            className="folio-textarea min-h-[80px]"
                            value={aiPrompt}
                            onChange={(event) => setAiPrompt(event.target.value)}
                        />
                    </label>
                )}

                {additionalOptionKeys.length > 0 && (
                    <fieldset className="folio-dialog__field folio-dialog__field--full">
                        <legend className="folio-dialog__field-label">{t('Options')}</legend>
                        <div className="flex flex-wrap gap-4">
                            {additionalOptionKeys.map((key) => (
                                <label key={key} className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={!!additionalOptions[key]}
                                        onChange={(event) => setAdditionalOptions((current) => ({ ...current, [key]: event.target.checked }))}
                                    />
                                    <span>{key.replace(/([A-Z])/g, ' $1')}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                )}

                {isCustomImport && (
                    <>
                        <div className="folio-dialog__field folio-dialog__field--full">
                            <button
                                type="button"
                                className="folio-btn"
                                disabled={busy || (!file && !isTextImport) || (isTextImport && !textData)}
                                onClick={() => { void loadCustomPreview().catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to read file')); }}
                            >
                                Load File Preview
                            </button>
                        </div>

                        {customRows.length > 0 && customMapping && (
                            <div className="import-custom-mapping folio-dialog__field--full">
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={customMapping.includeHeader}
                                        onChange={(event) => updateCustomMapping((mapping) => { mapping.includeHeader = event.target.checked; })}
                                    />
                                    <span>First row is a header</span>
                                </label>

                                <div className="import-custom-preview">
                                    {customRows.slice(0, 3).map((row, rowIndex) => (
                                        <div key={rowIndex} className="import-custom-preview__row">
                                            {row.map((cell, cellIndex) => <span key={cellIndex}>{cell || '—'}</span>)}
                                        </div>
                                    ))}
                                </div>

                                <div className="grid gap-3 md:grid-cols-2">
                                    {customRows[0]?.map((cell, columnIndex) => (
                                        <label key={columnIndex} className="widget-setting-field">
                                            <span>{cell || `Column ${columnIndex + 1}`}</span>
                                            <select
                                                className="folio-select"
                                                value={String(customMapping.dataColumnMapping[columnIndex] ?? '')}
                                                onChange={(event) => updateCustomMapping((mapping) => {
                                                    mapping.toggleDataMappingColumn(columnIndex, Number(event.target.value) || 0);
                                                })}
                                            >
                                                <option value="">Unmapped</option>
                                                {ImportTransactionColumnType.values().map((columnType) => (
                                                    <option key={columnType.type} value={columnType.type}>{t(columnType.name)}</option>
                                                ))}
                                            </select>
                                        </label>
                                    ))}
                                </div>

                                {detectedCustomTypes.length > 0 && (
                                    <div className="grid gap-3 md:grid-cols-2">
                                        {detectedCustomTypes.map((name) => (
                                            <label key={name} className="widget-setting-field">
                                                <span>{name}</span>
                                                <select
                                                    className="folio-select"
                                                    value={String(customMapping.transactionTypeMapping[name] ?? '')}
                                                    onChange={(event) => updateCustomMapping((mapping) => {
                                                        const type = Number(event.target.value);
                                                        if (type) mapping.transactionTypeMapping[name] = type;
                                                        else delete mapping.transactionTypeMapping[name];
                                                    })}
                                                >
                                                    <option value="">Not imported</option>
                                                    <option value={TransactionType.ModifyBalance}>{TYPE_LABELS[TransactionType.ModifyBalance]}</option>
                                                    <option value={TransactionType.Income}>{TYPE_LABELS[TransactionType.Income]}</option>
                                                    <option value={TransactionType.Expense}>{TYPE_LABELS[TransactionType.Expense]}</option>
                                                    <option value={TransactionType.Transfer}>{TYPE_LABELS[TransactionType.Transfer]}</option>
                                                </select>
                                            </label>
                                        ))}
                                    </div>
                                )}

                                <label className="widget-setting-field">
                                    <span>{t('Time Format')}</span>
                                    <select
                                        className="folio-select"
                                        value={customMapping.timeFormat}
                                        onChange={(event) => updateCustomMapping((mapping) => { mapping.timeFormat = event.target.value; })}
                                    >
                                        {KnownDateTimeFormat.values().map((format) => (
                                            <option key={format.format} value={format.format}>{format.format}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="widget-setting-field">
                                    <span>{t('Amount Format')}</span>
                                    <select className="folio-select" value={amountFormat} onChange={(event) => setAmountFormat(event.target.value)}>
                                        {KnownAmountFormat.values().map((format) => (
                                            <option key={format.type} value={format.type}>{format.format}</option>
                                        ))}
                                    </select>
                                </label>

                                <div className="grid gap-3 md:grid-cols-3">
                                    <label className="widget-setting-field">
                                        <span>Timezone Format</span>
                                        <input className="folio-input" value={customMapping.timezoneFormat} onChange={(event) => updateCustomMapping((mapping) => { mapping.timezoneFormat = event.target.value; })} />
                                    </label>
                                    <label className="widget-setting-field">
                                        <span>Location Separator</span>
                                        <input className="folio-input" value={customMapping.geoLocationSeparator} onChange={(event) => updateCustomMapping((mapping) => { mapping.geoLocationSeparator = event.target.value; })} />
                                    </label>
                                    <label className="widget-setting-field">
                                        <span>Location Order</span>
                                        <select className="folio-select" value={customMapping.geoLocationOrder} onChange={(event) => updateCustomMapping((mapping) => { mapping.geoLocationOrder = event.target.value; })}>
                                            <option value="lonlat">Longitude, Latitude</option>
                                            <option value="latlon">Latitude, Longitude</option>
                                        </select>
                                    </label>
                                </div>

                                <label className="widget-setting-field">
                                    <span>Tag Separator</span>
                                    <input className="folio-input" value={customMapping.tagSeparator} onChange={(event) => updateCustomMapping((mapping) => { mapping.tagSeparator = event.target.value; })} />
                                </label>
                            </div>
                        )}
                    </>
                )}
            </div>
        );
    }

    function renderStepBar(): React.ReactNode {
        const items: Array<{ key: Step; title: string; subtitle: string; number: string }> = [
            { key: 'upload', title: t('Upload File'), subtitle: t('Upload Transaction Data File'), number: '01' },
            { key: 'check', title: t('Check & Modify'), subtitle: t('Check and Modify Your Data'), number: '02' },
            { key: 'complete', title: t('Complete'), subtitle: t('Data Import Completed'), number: '03' },
        ];
        const activeIndex = items.findIndex((item) => item.key === step);

        return (
            <div className="import-steps">
                {items.map((item, index) => (
                    <div key={item.key} className={cn('import-step', index === activeIndex && 'import-step--active', index < activeIndex && 'import-step--done')}>
                        <span className="import-step__number">
                            {index < activeIndex ? <MdiIcon path={mdiCheck} size={14} /> : item.number}
                        </span>
                        <span className="import-step__text">
                            <strong>{item.title}</strong>
                            <small>{item.subtitle}</small>
                        </span>
                        {index < items.length - 1 && <span className="import-step__line" />}
                    </div>
                ))}
            </div>
        );
    }

    function renderUploadStep(): React.ReactNode {
        return (
            <div className="import-upload">
                <label className="folio-dialog__field">
                    <span className="folio-dialog__field-label">{t('File Type')}</span>
                    <select
                        className="folio-select"
                        value={fileType}
                        disabled={busy}
                        onChange={(event) => {
                            const nextType = event.target.value;
                            const next = fileTypes.flatMap((category) => category.fileTypes).find((item) => item.type === nextType);
                            setFileType(nextType);
                            setFileSubType(next?.subTypes?.[0]?.type ?? '');
                            resetFile();
                        }}
                    >
                        {fileTypes.map((category) => (
                            <optgroup key={category.categoryName} label={t(category.categoryName)}>
                                {category.fileTypes.map((item) => (
                                    <option key={item.type} value={item.type}>{t(item.name)}</option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>

                {subTypes.length > 0 && (
                    <label className="folio-dialog__field">
                        <span className="folio-dialog__field-label">{t('Format')}</span>
                        <select
                            className="folio-select"
                            value={selectedSubType?.type ?? fileSubType}
                            disabled={busy}
                            onChange={(event) => { setFileSubType(event.target.value); resetFile(); }}
                        >
                            {subTypes.map((item) => (
                                <option key={item.type} value={item.type}>{t(item.name)}</option>
                            ))}
                        </select>
                    </label>
                )}

                {!isTextImport && (
                    <label className="folio-dialog__field">
                        <span className="folio-dialog__field-label">{t('Data File')}</span>
                        <button
                            type="button"
                            className="import-file-picker"
                            disabled={busy}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {file?.name || t('format.misc.clickToSelectedFile', { extensions: extensionList(acceptedExtensions) })}
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept={acceptedExtensions}
                            onChange={handleFileChange}
                        />
                    </label>
                )}

                {renderCustomOptions()}
            </div>
        );
    }

    function renderCheckStep(): React.ReactNode {
        return (
            <div className="import-check">
                <div className="import-check__toolbar">
                    <button
                        type="button"
                        className="folio-btn"
                        onClick={() => setRows((current) => current.map((row) => ({ ...row, selected: row.valid }) as ImportTransaction))}
                    >
                        {t('Select All')}
                    </button>
                    <button
                        type="button"
                        className="folio-btn"
                        onClick={() => setRows((current) => current.map((row) => ({ ...row, selected: false }) as ImportTransaction))}
                    >
                        {t('Clear')}
                    </button>
                    <span className="import-check__count">{`${selectedCount} / ${rows.length}`}</span>
                </div>
                <div className="import-check__table-wrap">
                    <table className="folio-table import-check__table">
                        <thead>
                            <tr>
                                <th />
                                <th>{t('Time')}</th>
                                <th>{t('Type')}</th>
                                <th>{t('Category')}</th>
                                <th>{t('Account')}</th>
                                <th>{t('Amount')}</th>
                                <th>{t('Description')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, index) => {
                                const typeCategoryId = CATEGORY_TYPE_IDS[row.type];
                                const categoryOptions = Array.from(categories.values()).filter((category) => category.type === typeCategoryId);
                                const currency = row.originalSourceAccountCurrency || 'USD';

                                return (
                                    <tr key={index} className={cn(!row.valid && 'import-check__row--invalid')}>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={row.selected}
                                                onChange={(event) => updateRow(index, (item) => { item.selected = event.target.checked; })}
                                            />
                                        </td>
                                        <td>{moment.unix(row.time).format('YYYY-MM-DD HH:mm')}</td>
                                        <td>{TYPE_LABELS[row.type] || row.type}</td>
                                        <td>
                                            <select
                                                className="import-check__select"
                                                value={row.categoryId}
                                                onChange={(event) => updateRow(index, (item) => { item.categoryId = event.target.value; item.actualCategoryName = categoryOptions.find((category) => category.id === event.target.value)?.name || item.originalCategoryName; })}
                                            >
                                                {!categoryOptions.some((category) => category.id === row.categoryId) && (
                                                    <option value={row.categoryId}>{row.originalCategoryName || t('Unknown')}</option>
                                                )}
                                                {categoryOptions.map((category) => (
                                                    <option key={category.id} value={category.id}>{category.name}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>
                                            <select
                                                className="import-check__select"
                                                value={row.sourceAccountId}
                                                onChange={(event) => updateRow(index, (item) => { item.sourceAccountId = event.target.value; item.actualSourceAccountName = accounts.find((account) => account.id === event.target.value)?.name || item.originalSourceAccountName; })}
                                            >
                                                {!accounts.some((account) => account.id === row.sourceAccountId) && (
                                                    <option value={row.sourceAccountId}>{row.originalSourceAccountName || t('Unknown')}</option>
                                                )}
                                                {accounts.map((account) => (
                                                    <option key={account.id} value={account.id}>{account.name}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>{formatMoney(row.sourceAmount, currency)}</td>
                                        <td>
                                            <input
                                                className="import-check__input"
                                                value={row.comment}
                                                onChange={(event) => updateRow(index, (item) => { item.comment = event.target.value; })}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    function renderCompleteStep(): React.ReactNode {
        const success = !importError;

        return (
            <div className="import-complete">
                <div className={cn('import-complete__alert', success ? 'import-complete__alert--success' : 'import-complete__alert--error')}>
                    {success ? t('Data Import Completed') : importError}
                </div>
                <div className="import-complete__count">{t('format.misc.importTransactionBatchResult', { count: importedCount, totalCount })}</div>
            </div>
        );
    }

    return (
        <div className="folio-dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) { onClose(); } }}>
            <div className="folio-dialog import-transaction-dialog" role="dialog" aria-modal="true" aria-label={t('Import Transactions')}>
                <div className="folio-dialog__header">
                    <h2 className="folio-dialog__title">{t('Import Transactions')}</h2>
                    <button type="button" className="icon-btn ms-auto" aria-label={t('Close')} disabled={busy} onClick={onClose}>
                        <MdiIcon path={mdiClose} size={22} />
                    </button>
                </div>

                <div className="import-transaction-dialog__steps">{renderStepBar()}</div>

                <div className="folio-dialog__body">
                    <fieldset className="folio-dialog__fieldset" disabled={busy}>
                        <div className="folio-dialog__content">
                            {step === 'upload' && renderUploadStep()}
                            {step === 'check' && renderCheckStep()}
                            {step === 'complete' && renderCompleteStep()}
                        </div>
                    </fieldset>
                </div>

                <div className="folio-dialog__footer">
                    {step === 'upload' && (
                        <button
                            type="button"
                            className="folio-btn folio-btn--primary"
                            disabled={busy || (!file && !isTextImport) || (isTextImport && !textData)}
                            onClick={() => void parseFile()}
                        >
                            <MdiIcon path={mdiUploadOutline} size={18} /> {busy ? 'Processing…' : t('Next')}
                        </button>
                    )}
                    {step === 'check' && (
                        <button
                            type="button"
                            className="folio-btn folio-btn--primary"
                            disabled={selectedCount === 0 || busy}
                            onClick={() => void submitImport()}
                        >
                            {busy ? 'Importing…' : t('Import')}
                        </button>
                    )}
                    {step === 'complete' && (
                        <button type="button" className="folio-btn folio-btn--primary" onClick={onClose}>{t('Close')}</button>
                    )}
                    {step !== 'complete' && (
                        <button type="button" className="folio-btn" disabled={busy} onClick={onClose}>{t('Cancel')}</button>
                    )}
                </div>
            </div>
        </div>
    );
}
