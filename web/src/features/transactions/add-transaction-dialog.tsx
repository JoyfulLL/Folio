import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { cn } from '@/shared/lib/utils';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { ApiError } from '@/api/client';
import { KnownErrorCode } from '@/consts/api';
import { listAccounts } from '@/api/accounts';
import { listCategories } from '@/api/categories';
import { listTags } from '@/api/tags';
import {
    addTransaction,
    deleteTransaction,
    getTransaction,
    modifyTransaction,
    removeUnusedTransactionPicture,
    uploadTransactionPicture,
} from '@/api/transactions';
import {
    addTemplate,
    deleteTemplate,
    getTemplate,
    modifyTemplate,
    TEMPLATE_TYPE_NORMAL,
    TEMPLATE_TYPE_SCHEDULE,
} from '@/api/templates';
import type {
    AccountInfoResponse,
    TransactionCategoryInfoResponse,
    TransactionInfoResponse,
    TransactionTagInfoResponse,
    TransactionTemplateInfoResponse,
} from '@/api/types';
import { MobileNavbarPortal } from '@/features/mobile/mobile-navbar-portal';
import { TransactionTagSelectionSheet } from '@/features/mobile/sheets/tag-schedule-sheets';
import { focusAmountInput } from '@/features/mobile/amount-keyboard';
import { evaluateExpressionToAmount } from '@/lib/evaluator';
import { getTimezoneOffsetMinutes } from '@/lib/timezones';
import { getImageUploadErrorMessage, normalizeImageToJpeg } from '@/lib/heic';
import { compressJpgImageByQuality, imageUploadQualityTypeFromPreference } from '@/lib/image';
import { useAppPreferences } from '@/lib/app-preferences';
import { KnownFileType } from '@/core/file';
import { resolveBackendAssetUrl } from '@/lib/web';
import { centsToNumber } from '@/shared/lib/money';
import { useTransactionsStore } from '@/stores/transactions';
import { createClientSessionId } from '@/shared/lib/id';
import {
    formatTransactionDate,
    formatTransactionTime,
    getTransactionViewType,
} from '@/features/transactions/transaction-utils';
import {
    CATEGORY_TYPE_IDS,
    TYPE_IDS,
    extractPictures,
    findPrimaryCategory,
    findTimezoneByOffset,
    geoLocationPayload,
    nowDateString,
    nowTimeString,
    toAmountCents,
    unixSecondsFor,
    visibleChildren,
} from './add-transaction-utils';
import type { SaveAction, TransactionType } from './add-transaction-utils';
import {
    TransactionBasicInfoFields,
    TransactionMapTab,
    TransactionPicturesTab,
    type TransactionFormActions,
    type TransactionFormValues,
} from './transaction-form-fields';
import { TransactionFormFooter } from './transaction-form-footer';
import { mdiCheck, mdiClose, mdiDotsVertical, mdiPencilOutline } from '@mdi/js';

export interface TransactionTemplateEditTarget {
    /** Template id when editing; omit when adding a new template. */
    id?: string;
    /** TEMPLATE_TYPE_NORMAL (1) or TEMPLATE_TYPE_SCHEDULE (2). */
    templateType: number;
}

interface AddTransactionDialogProps {
    editingTransaction?: TransactionInfoResponse | null;
    /** Prefill a new transaction from a saved normal template. */
    templateId?: string | null;
    /** Edit or create a transaction template with the same form. */
    template?: TransactionTemplateEditTarget | null;
    onClose?: () => void;
    initialViewMode?: 'view' | 'edit';
    /** Render the form as a full mobile page instead of a modal sheet. */
    pageMode?: boolean;
    /** Mount the modal sheet on document.body to escape transformed page containers. */
    portal?: boolean;
}

export function AddTransactionDialog({
    editingTransaction,
    templateId,
    template,
    onClose,
    initialViewMode = 'edit',
    pageMode = false,
    portal = false,
}: AddTransactionDialogProps = {}) {
    const storeShow = useTransactionsStore((state) => state.showAddDialog);
    const closeStoreDialog = useTransactionsStore((state) => state.closeAddDialog);
    const requestRefresh = useTransactionsStore((state) => state.requestRefresh);
    const isEditing = !!editingTransaction;
    const isTemplateMode = template !== undefined && template !== null;
    const templateType = template?.templateType ?? TEMPLATE_TYPE_NORMAL;
    const isScheduleTemplate = templateType === TEMPLATE_TYPE_SCHEDULE;
    const show = pageMode || isEditing || storeShow || isTemplateMode;
    const closeDialog = onClose ?? closeStoreDialog;
    const [viewMode, setViewMode] = useState<'view' | 'edit'>(initialViewMode);
    const readOnly = isEditing && viewMode === 'view' && !isTemplateMode;

    const [accounts, setAccounts] = useState<AccountInfoResponse[]>([]);
    const [categoryGroups, setCategoryGroups] = useState<Record<string, TransactionCategoryInfoResponse[]>>({});
    const [tags, setTags] = useState<TransactionTagInfoResponse[]>([]);

    const [type, setType] = useState<TransactionType>('expense');
    const [activeTab, setActiveTab] = useState<'basicInfo' | 'map' | 'pictures'>('basicInfo');
    const [amount, setAmount] = useState('');
    const [formulaMode, setFormulaMode] = useState(false);
    const [formula, setFormula] = useState('');
    const [transferInAmount, setTransferInAmount] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [accountId, setAccountId] = useState('');
    const [toAccountId, setToAccountId] = useState('');
    const [date, setDate] = useState(nowDateString);
    const [time, setTime] = useState(nowTimeString);
    const [timeZoneName, setTimeZoneName] = useState('');
    const [geoLocation, setGeoLocation] = useState('');
    const [tagIds, setTagIds] = useState<string[]>([]);
    const [showTagSheet, setShowTagSheet] = useState(false);
    const [description, setDescription] = useState('');
    // Uploaded transaction pictures, id + `originalUrl` (server-generated
    // scoped token URL), exactly like the original Vue app's transaction
    // model. Existing pictures and newly uploaded ones share this list.
    const [pictures, setPictures] = useState<{ pictureId: string; originalUrl: string }[]>([]);
    const [uploadingPicture, setUploadingPicture] = useState(false);
    const [removingPictureId, setRemovingPictureId] = useState('');
    const [saving, setSaving] = useState(false);

    const [templateName, setTemplateName] = useState('');
    const [scheduledFrequencyType, setScheduledFrequencyType] = useState(0);
    const [scheduledFrequency, setScheduledFrequency] = useState('');
    const [scheduledStartDate, setScheduledStartDate] = useState('');
    const [scheduledEndDate, setScheduledEndDate] = useState('');
    const [hideAmount, setHideAmount] = useState(false);

    const amountInputRef = useRef<HTMLInputElement>(null);
    // Reuse a single idempotency key per form session so a timed-out retry or a
    // double tap cannot create duplicate transactions on the backend.
    const clientSessionIdRef = useRef<string | null>(null);
    // Synchronous re-entry guard; React state updates are async and cannot stop
    // two rapid clicks from both passing the `saving` check.
    const submittingRef = useRef(false);

    function getClientSessionId(): string {
        if (!clientSessionIdRef.current) {
            clientSessionIdRef.current = createClientSessionId();
        }
        return clientSessionIdRef.current;
    }

    function resetClientSessionId(): void {
        clientSessionIdRef.current = null;
    }

    function applyTransaction(
        item: TransactionInfoResponse,
        categoryList: Record<string, TransactionCategoryInfoResponse[]>,
    ): void {
        const viewType = getTransactionViewType(item);

        setType(viewType === 'income' ? 'income' : viewType === 'transfer' ? 'transfer' : 'expense');
        setAmount(centsToNumber(item.sourceAmount).toString());
        setFormulaMode(false);
        setFormula('');
        setTransferInAmount(centsToNumber(item.destinationAmount || item.sourceAmount).toString());

        let initialCategoryId = item.categoryId && item.categoryId !== '0' ? item.categoryId : '';
        const primary = findPrimaryCategory(Object.values(categoryList).flat(), initialCategoryId);
        // Only remap when the stored id is a primary category (transactions and
        // templates must reference a leaf); keep an existing leaf selection.
        if (primary && primary.id === initialCategoryId) {
            initialCategoryId = visibleChildren(primary)[0]?.id ?? '';
        }
        setCategoryId(initialCategoryId);
        setAccountId(item.sourceAccountId);
        setToAccountId(item.destinationAccountId && item.destinationAccountId !== '0' ? item.destinationAccountId : '');
        setDate(formatTransactionDate(item));
        setTime(formatTransactionTime(item));
        setTimeZoneName(item.timeZone ?? findTimezoneByOffset(item.utcOffset, item.time));
        setGeoLocation(item.geoLocation ?? '');
        setTagIds(item.tagIds ?? []);
        setDescription(item.comment ?? '');
        setPictures(extractPictures(item.pictures));
    }

    function applyTemplate(
        item: TransactionTemplateInfoResponse,
        categoryList: Record<string, TransactionCategoryInfoResponse[]>,
    ): void {
        applyTransaction({
            ...item,
            time: Math.floor(Date.now() / 1000),
            timeZone: undefined,
            utcOffset: -new Date().getTimezoneOffset(),
        }, categoryList);
        setTemplateName(item.name);
        setHideAmount(!!item.hideAmount);
        setTimeZoneName(item.timeZone ?? '');
        setScheduledFrequencyType(item.scheduledFrequencyType ?? 0);
        setScheduledFrequency(item.scheduledFrequency ?? '');
        setScheduledStartDate(item.scheduledStartDate ?? '');
        setScheduledEndDate(item.scheduledEndDate ?? '');
    }

    useEffect(() => {
        setViewMode(initialViewMode);
    }, [editingTransaction?.id, initialViewMode]);

    // Focus synchronously during the commit phase so mobile browsers still see
    // the user activation from tapping "+" / "Add" and open the numeric keyboard.
    useLayoutEffect(() => {
        if (show && viewMode === 'edit') {
            focusAmountInput(amountInputRef.current);
        }
    }, [show, viewMode]);

    useEffect(() => {
        if (!show) {
            return;
        }

        if (!pageMode) {
            document.body.style.overflow = 'hidden';
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                cancel();
            }
        };
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [show]);

    useEffect(() => {
        if (!show) {
            return;
        }

        let cancelled = false;

        async function loadReferences(): Promise<void> {
            try {
                const [accountList, categoryList, tagList, detail, prefillTemplate, templateDetail] = await Promise.all([
                    listAccounts({ visibleOnly: true }),
                    listCategories(),
                    listTags(),
                    editingTransaction ? getTransaction(editingTransaction.id, true) : Promise.resolve(null),
                    !editingTransaction && templateId ? getTemplate(templateId) : Promise.resolve(null),
                    isTemplateMode && template?.id ? getTemplate(template.id) : Promise.resolve(null),
                ]);

                if (cancelled) {
                    return;
                }

                setAccounts(accountList);
                setCategoryGroups(categoryList);
                setTags(tagList);

                if (detail) {
                    applyTransaction(detail, categoryList);
                } else if (templateDetail) {
                    applyTemplate(templateDetail, categoryList);
                } else if (prefillTemplate) {
                    // Templates store no transaction time. Like the Vue app, start
                    // from the current time while keeping the template's other fields.
                    applyTransaction({
                        ...prefillTemplate,
                        time: Math.floor(Date.now() / 1000),
                        timeZone: undefined,
                        utcOffset: -new Date().getTimezoneOffset(),
                    }, categoryList);
                } else {
                    setAccountId(accountList[0]?.id ?? '');
                    setTimeZoneName('');
                }
            } catch (err) {
                if (!cancelled) {
                    showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Unable to load transaction form data');
                }
            }
        }

        void loadReferences();
        return () => {
            cancelled = true;
        };
    }, [show, editingTransaction, templateId, template?.id]);

    const transactionUnixSeconds = useMemo(() => unixSecondsFor(date, time), [date, time]);
    const utcOffset = useMemo(
        () => getTimezoneOffsetMinutes(transactionUnixSeconds, timeZoneName || undefined),
        [transactionUnixSeconds, timeZoneName],
    );
    const categories = useMemo(
        () => (categoryGroups[String(CATEGORY_TYPE_IDS[type])] ?? []).filter((category) => !category.hidden),
        [categoryGroups, type],
    );
    const selectableCategories = useMemo(
        () => categories.flatMap(visibleChildren),
        [categories],
    );

    useEffect(() => {
        if (show && selectableCategories.length > 0 && !selectableCategories.some((category) => category.id === categoryId)) {
            setCategoryId(selectableCategories[0].id);
        }
    }, [show, selectableCategories, categoryId]);

    const inputInvalid =
        (isTemplateMode && !templateName.trim())
        || !amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0
        || !categoryId
        || !accountId
        || (type === 'transfer' && (!toAccountId || toAccountId === accountId))
        || (!isTemplateMode && !date)
        || saving;

    function resetForm(): void {
        setType('expense');
        setActiveTab('basicInfo');
        setAmount('');
        setFormulaMode(false);
        setFormula('');
        setTransferInAmount('');
        setCategoryId('');
        setToAccountId('');
        setDate(nowDateString());
        setTime(nowTimeString());
        setTimeZoneName('');
        setGeoLocation('');
        setTagIds([]);
        setDescription('');
        setPictures([]);
        setTemplateName('');
        setHideAmount(false);
        setScheduledFrequencyType(0);
        setScheduledFrequency('');
        setScheduledStartDate('');
        setScheduledEndDate('');
        resetClientSessionId();
    }

    function cancel(): void {
        resetForm();
        closeDialog();
    }

    function computeTimeSeconds(): number {
        return transactionUnixSeconds - utcOffset * 60;
    }

    function enterFormulaMode(): void {
        setFormula(amount);
        setFormulaMode(true);
        window.requestAnimationFrame(() => amountInputRef.current?.focus());
    }

    function exitFormulaMode(): void {
        setFormula('');
        setFormulaMode(false);
        window.requestAnimationFrame(() => amountInputRef.current?.focus());
    }

    function calculateFormula(): void {
        try {
            const result = evaluateExpressionToAmount(formula)?.toSafeIntegerNumber();

            if (!result || !Number.isFinite(result)) {
                showSnackbarMessage('Formula is invalid');
                return;
            }

            setAmount(centsToNumber(result).toString());
            setFormula('');
            setFormulaMode(false);
        } catch (error) {
            showSnackbarMessage(error instanceof Error ? error.message : 'Formula is invalid');
        }
    }

    function validate(): string | null {
        if (isTemplateMode && !templateName.trim()) {
            return 'Please input the template name';
        }
        if (!amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return 'Please input the amount';
        }
        if (!categoryId) {
            return 'Please select the category';
        }
        if (!accountId) {
            return 'Please select the account';
        }
        if (type === 'transfer') {
            if (!toAccountId) {
                return 'Please select the destination account';
            }
            if (toAccountId === accountId) {
                return 'The destination account must be different from the source account';
            }
        }
        if (!isTemplateMode && !date) {
            return 'Please input the transaction time';
        }
        return null;
    }

    async function saveTemplate(): Promise<void> {
        const error = validate();
        if (error) {
            showSnackbarMessage(error);
            return;
        }
        if (submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSaving(true);

        try {
            const scheduleFields = templateType === TEMPLATE_TYPE_SCHEDULE
                ? {
                    scheduledFrequencyType,
                    scheduledFrequency: scheduledFrequencyType === 0 ? '' : scheduledFrequency,
                    scheduledStartDate: scheduledStartDate || undefined,
                    scheduledEndDate: scheduledEndDate || undefined,
                    timeZone: timeZoneName || Intl.DateTimeFormat().resolvedOptions().timeZone,
                    utcOffset,
                }
                : {};
            const payload = {
                templateType,
                name: templateName.trim(),
                type: TYPE_IDS[type],
                categoryId,
                sourceAccountId: accountId,
                destinationAccountId: type === 'transfer' ? toAccountId : '0',
                sourceAmount: toAmountCents(amount),
                destinationAmount: type === 'transfer' ? toAmountCents(transferInAmount || amount) : 0,
                hideAmount,
                tagIds,
                comment: description.trim(),
                ...scheduleFields,
            };

            if (template?.id) {
                await modifyTemplate({ ...payload, id: template.id });
                showSnackbarMessage('Template has been updated');
            } else {
                await addTemplate({ ...payload, clientSessionId: getClientSessionId() });
                resetClientSessionId();
                showSnackbarMessage('Template has been added');
            }

            closeDialog();
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Failed to save the template');
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    }

    async function removeTemplate(): Promise<void> {
        if (!template?.id || !window.confirm('Delete this template?') || submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSaving(true);
        try {
            await deleteTemplate(template.id);
            showSnackbarMessage('Template has been deleted');
            closeDialog();
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Failed to delete template');
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    }

    async function save(action: SaveAction): Promise<void> {
        const error = validate();
        if (error) {
            showSnackbarMessage(error);
            return;
        }
        if (submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSaving(true);

        try {
            const sourceAmount = toAmountCents(amount);
            const destinationAmount = type === 'transfer' ? toAmountCents(transferInAmount || amount) : 0;
            // Pictures are uploaded when the user picks them (same as the Vue
            // app), so saving only references their ids.
            const pictureIds = pictures.map((picture) => picture.pictureId);
            const payload = {
                type: TYPE_IDS[type],
                categoryId,
                time: computeTimeSeconds(),
                utcOffset,
                geoLocation: geoLocationPayload(geoLocation),
                sourceAccountId: accountId,
                destinationAccountId: type === 'transfer' ? toAccountId : '0',
                sourceAmount,
                destinationAmount,
                hideAmount: isEditing ? !!editingTransaction?.hideAmount : false,
                tagIds,
                pictureIds,
                comment: description.trim(),
            };

            if (isEditing && editingTransaction) {
                await modifyTransaction({
                    ...payload,
                    id: editingTransaction.id,
                });
                showSnackbarMessage('Transaction has been updated');
                requestRefresh();
                closeDialog();
                return;
            }

            await addTransaction({
                ...payload,
                clientSessionId: getClientSessionId(),
            });
            // The add succeeded: the next transaction must use a fresh key.
            resetClientSessionId();

            showSnackbarMessage('Transaction has been added');
            requestRefresh();

            if (action === 'close') {
                cancel();
            } else {
                setTime(nowTimeString());

                if (action === 'addNew') {
                    setAmount('');
                    setFormulaMode(false);
                    setFormula('');
                    setTransferInAmount('');
                    setCategoryId('');
                    setTagIds([]);
                    setDescription('');
                    setGeoLocation('');
                    setPictures([]);
                }
            }
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : `Unable to ${isEditing ? 'update' : 'add'} the transaction`);
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    }

    async function removeCurrent(): Promise<void> {
        if (!editingTransaction || !window.confirm('Delete this transaction?') || submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSaving(true);
        try {
            await deleteTransaction(editingTransaction.id);
            showSnackbarMessage('Transaction deleted');
            requestRefresh();
            closeDialog();
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Failed to delete transaction');
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    }

    async function duplicateCurrent(): Promise<void> {
        const error = validate();
        if (error) {
            showSnackbarMessage(error);
            return;
        }
        if (submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSaving(true);
        try {
            await addTransaction({
                type: TYPE_IDS[type],
                categoryId,
                time: computeTimeSeconds(),
                utcOffset,
                geoLocation: geoLocationPayload(geoLocation),
                sourceAccountId: accountId,
                destinationAccountId: type === 'transfer' ? toAccountId : '0',
                sourceAmount: toAmountCents(amount),
                destinationAmount: type === 'transfer' ? toAmountCents(transferInAmount || amount) : 0,
                hideAmount: false,
                tagIds,
                pictureIds: pictures.map((picture) => picture.pictureId),
                comment: description.trim(),
                clientSessionId: getClientSessionId(),
            });
            resetClientSessionId();
            showSnackbarMessage('Transaction duplicated');
            requestRefresh();
            cancel();
        } catch (err) {
            showSnackbarMessage(err instanceof ApiError ? err.errorMessage : 'Failed to duplicate transaction');
        } finally {
            submittingRef.current = false;
            setSaving(false);
        }
    }

    const [prefs] = useAppPreferences();
    // Uploads run through the same pipeline as the original Vue app:
    // HEIC/HEIF -> JPEG decode, then quality/size compression according to the
    // user's "transaction picture quality" preference, then a JPG upload.
    async function addPicture(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || uploadingPicture || readOnly) {
            return;
        }

        setUploadingPicture(true);

        try {
            const image = await normalizeImageToJpeg(file, file.name);
            const blob = await compressJpgImageByQuality(image, imageUploadQualityTypeFromPreference(prefs.pictureQuality));
            const pictureFile = KnownFileType.JPG.createFileFromBlob(blob, 'image');
            const response = await uploadTransactionPicture(pictureFile, getClientSessionId());
            setPictures((current) => [...current, { pictureId: response.pictureId, originalUrl: response.originalUrl }]);
        } catch (error) {
            if (error instanceof ApiError) {
                showSnackbarMessage(error.errorMessage);
            } else {
                showSnackbarMessage(getImageUploadErrorMessage(error, 'Unable to upload transaction picture'));
            }
        } finally {
            setUploadingPicture(false);
        }
    }

    // Same semantics as the Vue app: in edit mode clicking a picture removes
    // it (the picture is marked unused on the server right away), while in
    // read-only view mode it opens the full-size image in a new tab.
    async function removePicture(picture: { pictureId: string; originalUrl: string }): Promise<void> {
        if (removingPictureId || uploadingPicture) {
            return;
        }
        if (!window.confirm('Are you sure you want to remove this transaction picture?')) {
            return;
        }

        setRemovingPictureId(picture.pictureId);

        try {
            await removeUnusedTransactionPicture(picture.pictureId);
            setPictures((current) => current.filter((candidate) => candidate.pictureId !== picture.pictureId));
        } catch (error) {
            if (error instanceof ApiError && error.errorCode === KnownErrorCode.TransactionPictureNotFound) {
                setPictures((current) => current.filter((candidate) => candidate.pictureId !== picture.pictureId));
            } else {
                showSnackbarMessage(error instanceof ApiError ? error.errorMessage : 'Unable to remove transaction picture');
            }
        } finally {
            setRemovingPictureId('');
        }
    }

    function viewPicture(picture: { pictureId: string; originalUrl: string }): void {
        if (!picture.originalUrl) {
            return;
        }

        window.open(resolveBackendAssetUrl(picture.originalUrl), '_blank');
    }

    if (!show) {
        return null;
    }

    const formValues: TransactionFormValues = {
        isTemplateMode,
        isScheduleTemplate,
        readOnly,
        viewMode,
        type,
        templateName,
        amount,
        formulaMode,
        formula,
        transferInAmount,
        categories,
        categoryId,
        accounts,
        accountId,
        toAccountId,
        date,
        time,
        scheduledFrequencyType,
        scheduledFrequency,
        scheduledStartDate,
        scheduledEndDate,
        timeZoneName,
        transactionUnixSeconds,
        geoLocation,
        tagIds,
        tags,
        description,
    };

    const formActions: TransactionFormActions = {
        setTemplateName,
        setAmount,
        setFormula,
        setTransferInAmount,
        setCategoryId,
        setAccountId,
        setToAccountId,
        setDate,
        setTime,
        setScheduledFrequencyType,
        setScheduledFrequency,
        setScheduledStartDate,
        setScheduledEndDate,
        setTimeZoneName,
        setGeoLocation,
        setDescription,
        setTagIds,
        addTagToList: (tag) => setTags((current) => (
            current.some((item) => item.id === tag.id) ? current : [...current, tag]
        )),
        setShowTagSheet,
        enterFormulaMode,
        exitFormulaMode,
        calculateFormula,
        amountInputRef,
    };

    const dialogTitle = isTemplateMode
        ? `${template?.id ? 'Edit' : 'Add'} ${isScheduleTemplate ? 'Scheduled Transaction' : 'Transaction Template'}`
        : readOnly ? 'Transaction Details' : isEditing ? 'Edit Transaction' : 'Add Transaction';

    const dialog = (
        <div className={cn('folio-dialog', pageMode && 'folio-dialog--page')} role="dialog" aria-modal={!pageMode} aria-label={dialogTitle}>
            <div className="folio-dialog__header">
                <h2 className="folio-dialog__title">
                    {dialogTitle}
                </h2>
                {readOnly && (
                    <button
                        type="button"
                        className="icon-btn ms-2"
                        aria-label="Edit transaction"
                        title="Edit transaction"
                        onClick={() => setViewMode('edit')}
                    >
                        <MdiIcon path={mdiPencilOutline} size={20} />
                    </button>
                )}
                <button type="button" className="icon-btn ms-auto" aria-label="Close" onClick={cancel}>
                    <MdiIcon path={mdiClose} size={22} />
                </button>
            </div>

            <div className="folio-dialog__body">
                <div className="folio-dialog__side">
                    <div className="folio-dialog__tabs" role="tablist" aria-label="Transaction type">
                        {([
                            { value: 'expense', label: 'Expense' },
                            { value: 'income', label: 'Income' },
                            { value: 'transfer', label: 'Transfer' },
                        ] as const).map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                role="tab"
                                aria-selected={type === option.value}
                                className={cn('folio-dialog__tab', type === option.value && 'folio-dialog__tab--active')}
                                disabled={readOnly}
                                onClick={() => setType(option.value)}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>

                    {!isTemplateMode && (
                        <>
                            <hr className="folio-dialog__divider" />

                            <div className="folio-dialog__tabs" role="tablist" aria-label="Page">
                                {([
                                    { value: 'basicInfo', label: 'Basic Information', disabled: false },
                                    { value: 'map', label: 'Location on Map', disabled: !geoLocation },
                                    { value: 'pictures', label: 'Pictures', disabled: false },
                                ] as const).map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === option.value}
                                        className={cn('folio-dialog__tab', activeTab === option.value && 'folio-dialog__tab--active')}
                                        disabled={option.disabled}
                                        onClick={() => setActiveTab(option.value)}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <fieldset className="folio-dialog__fieldset" disabled={readOnly}>
                    <div className="folio-dialog__content">
                        {activeTab === 'basicInfo' && (
                            <TransactionBasicInfoFields values={formValues} actions={formActions} useTagSheet={pageMode} />
                        )}

                        {activeTab === 'map' && (
                            <TransactionMapTab geoLocation={geoLocation} readOnly={readOnly} onChange={setGeoLocation} />
                        )}

                        {activeTab === 'pictures' && (
                            <TransactionPicturesTab
                                pictures={pictures}
                                readOnly={readOnly}
                                uploadingPicture={uploadingPicture}
                                removingPictureId={removingPictureId}
                                onRemovePicture={(picture) => void removePicture(picture)}
                                onViewPicture={viewPicture}
                                onAddPicture={addPicture}
                            />
                        )}
                    </div>
                </fieldset>
            </div>

            <TransactionFormFooter
                isTemplateMode={isTemplateMode}
                isEditing={isEditing}
                readOnly={readOnly}
                saving={saving}
                inputInvalid={inputInvalid}
                editable={!!editingTransaction?.editable}
                templateId={template?.id}
                onSaveTemplate={() => void saveTemplate()}
                onRemoveTemplate={() => void removeTemplate()}
                onRemoveCurrent={() => void removeCurrent()}
                onDuplicateCurrent={() => void duplicateCurrent()}
                onCancel={cancel}
                onSave={(action) => void save(action)}
            />
            <TransactionTagSelectionSheet
                show={showTagSheet}
                onClose={() => setShowTagSheet(false)}
                value={tagIds}
                onConfirm={(ids) => setTagIds(ids)}
                tags={tags}
                onTagAdded={(tag) => setTags((current) => (
                    current.some((item) => item.id === tag.id) ? current : [...current, tag]
                ))}
                enableFilter
                allowAddNewTag={!readOnly}
                showSelectedOnTop
            />
        </div>
    );

    if (pageMode) {
        return (
            <>
                <MobileNavbarPortal>
                    <Menu
                        portal
                        align="end"
                        panelClassName="mobile-action-panel"
                        trigger={({ toggle }) => (
                            <button type="button" className="mobile-icon-button" aria-label="More" onClick={toggle}>
                                <MdiIcon path={mdiDotsVertical} size={21} />
                            </button>
                        )}
                    >
                        {(close) => (
                            <>
                                {isTemplateMode ? (
                                    template?.id && (
                                        <button type="button" className="folio-menu__item" onClick={() => { close(); void removeTemplate(); }}>
                                            Delete
                                        </button>
                                    )
                                ) : (
                                    <>
                                        {readOnly && editingTransaction?.editable && (
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); setViewMode('edit'); }}>
                                                Edit
                                            </button>
                                        )}
                                        {editingTransaction && (
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); void duplicateCurrent(); }}>
                                                Duplicate
                                            </button>
                                        )}
                                        {editingTransaction?.editable && (
                                            <button type="button" className="folio-menu__item" onClick={() => { close(); void removeCurrent(); }}>
                                                Delete
                                            </button>
                                        )}
                                    </>
                                )}
                            </>
                        )}
                    </Menu>
                    {readOnly ? (
                        editingTransaction?.editable && (
                            <button
                                type="button"
                                className="mobile-icon-button mobile-icon-button--primary"
                                aria-label="Edit transaction"
                                onClick={() => setViewMode('edit')}
                            >
                                <MdiIcon path={mdiPencilOutline} size={21} />
                            </button>
                        )
                    ) : (
                        <button
                            type="button"
                            className="mobile-icon-button mobile-icon-button--primary"
                            aria-label={isTemplateMode ? 'Save template' : 'Save transaction'}
                            disabled={saving || inputInvalid}
                            onClick={() => void (isTemplateMode ? saveTemplate() : save('close'))}
                        >
                            <MdiIcon path={mdiCheck} size={22} />
                        </button>
                    )}
                </MobileNavbarPortal>
                <div className="mobile-detail-page">
                    {dialog}
                </div>
            </>
        );
    }

    const overlay = (
        <div className="folio-dialog-overlay" onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
                cancel();
            }
        }}>
            {dialog}
        </div>
    );

    return portal ? createPortal(overlay, document.body) : overlay;
}
