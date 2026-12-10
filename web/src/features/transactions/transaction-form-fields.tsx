import type { ReactNode, RefObject } from 'react';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import { getCurrencySymbol } from '@/shared/lib/money';
import type {
    AccountInfoResponse,
    TransactionCategoryInfoResponse,
    TransactionTagInfoResponse,
} from '@/api/types';
import { RealTileMap, formatMapCoordinate, parseMapCoordinate } from '@/features/mobile/real-tile-map';
import { resolveBackendAssetUrl } from '@/lib/web';
import { SUPPORTED_TRANSACTION_PICTURE_EXTENSIONS } from '@/consts/file';
import { mdiCalculatorVariantOutline, mdiCheck, mdiClose, mdiFullscreen, mdiImagePlusOutline, mdiLoading, mdiTrashCanOutline } from '@mdi/js';
import type { TransactionType } from './add-transaction-utils';
import { CategorySelect } from './category-select';
import { AccountSelect } from './account-select';
import { TimeZoneSelect } from './timezone-select';
import { GeoLocationSelect } from './geo-location-select';
import { TagSelect } from './tag-select';

interface FieldProps {
    label: string;
    full?: boolean;
    children: ReactNode;
}

export function Field({ label, full = false, children }: FieldProps) {
    return (
        <div className={cn('folio-dialog__field', full && 'folio-dialog__field--full')}>
            <span className="folio-dialog__field-label">{label}</span>
            {children}
        </div>
    );
}

export interface TransactionFormValues {
    isTemplateMode: boolean;
    isScheduleTemplate: boolean;
    readOnly: boolean;
    viewMode: 'view' | 'edit';
    type: TransactionType;
    templateName: string;
    amount: string;
    formulaMode: boolean;
    formula: string;
    transferInAmount: string;
    categories: TransactionCategoryInfoResponse[];
    categoryId: string;
    accounts: AccountInfoResponse[];
    accountId: string;
    toAccountId: string;
    date: string;
    time: string;
    scheduledFrequencyType: number;
    scheduledFrequency: string;
    scheduledStartDate: string;
    scheduledEndDate: string;
    timeZoneName: string;
    transactionUnixSeconds: number;
    geoLocation: string;
    tagIds: string[];
    tags: TransactionTagInfoResponse[];
    description: string;
}

export interface TransactionFormActions {
    setTemplateName: (value: string) => void;
    setAmount: (value: string) => void;
    setFormula: (value: string) => void;
    setTransferInAmount: (value: string) => void;
    setCategoryId: (value: string) => void;
    setAccountId: (value: string) => void;
    setToAccountId: (value: string) => void;
    setDate: (value: string) => void;
    setTime: (value: string) => void;
    setScheduledFrequencyType: (value: number) => void;
    setScheduledFrequency: (value: string) => void;
    setScheduledStartDate: (value: string) => void;
    setScheduledEndDate: (value: string) => void;
    setTimeZoneName: (value: string) => void;
    setGeoLocation: (value: string) => void;
    setDescription: (value: string) => void;
    setTagIds: (ids: string[]) => void;
    addTagToList: (tag: TransactionTagInfoResponse) => void;
    setShowTagSheet: (value: boolean) => void;
    enterFormulaMode: () => void;
    exitFormulaMode: () => void;
    calculateFormula: () => void;
    amountInputRef: RefObject<HTMLInputElement | null>;
}

interface TransactionBasicInfoFieldsProps {
    values: TransactionFormValues;
    actions: TransactionFormActions;
    /** Mobile pages keep the full-width tag sheet; desktop keeps it in-form. */
    useTagSheet?: boolean;
}

export function TransactionBasicInfoFields({ values, actions, useTagSheet = false }: TransactionBasicInfoFieldsProps) {
    return (
        <div className="folio-dialog__fields">
            {values.isTemplateMode && (
                <Field label="Template Name" full>
                    <input
                        type="text"
                        className="folio-input"
                        placeholder="Template Name"
                        value={values.templateName}
                        onChange={(event) => actions.setTemplateName(event.target.value)}
                    />
                </Field>
            )}
            <Field label="Amount" full={values.type !== 'transfer'}>
                <label
                    className={cn(
                        'folio-field folio-amount-input',
                        values.formulaMode && 'folio-amount-input--formula',
                        values.type === 'expense' && 'folio-amount-input--expense',
                        values.type === 'income' && 'folio-amount-input--income',
                        values.type === 'transfer' && 'folio-amount-input--transfer',
                    )}
                >
                    <span className="folio-amount-input__currency">{getCurrencySymbol()}</span>
                    {values.formulaMode ? (
                        <input
                            ref={actions.amountInputRef}
                            type="text"
                            inputMode="text"
                            placeholder="1 + 2 * 3"
                            value={values.formula}
                            onChange={(event) => actions.setFormula(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    actions.calculateFormula();
                                } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    actions.exitFormulaMode();
                                }
                            }}
                        />
                    ) : (
                        <input
                            ref={actions.amountInputRef}
                            type="text"
                            inputMode="decimal"
                            autoFocus={values.viewMode === 'edit'}
                            placeholder="Amount"
                            value={values.amount}
                            onChange={(event) => actions.setAmount(event.target.value.replace(/[^\d.]/g, ''))}
                        />
                    )}
                    {!values.readOnly && (values.formulaMode ? (
                        <>
                            <button
                                type="button"
                                className="folio-amount-input__action folio-amount-input__action--confirm"
                                title="Calculate formula result"
                                aria-label="Calculate formula result"
                                onClick={actions.calculateFormula}
                            >
                                <MdiIcon path={mdiCheck} size={20} />
                            </button>
                            <button
                                type="button"
                                className="folio-amount-input__action"
                                title="Exit formula mode"
                                aria-label="Exit formula mode"
                                onClick={actions.exitFormulaMode}
                            >
                                <MdiIcon path={mdiClose} size={20} />
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            className="folio-amount-input__action"
                            title="Enter formula mode"
                            aria-label="Enter formula mode"
                            onClick={actions.enterFormulaMode}
                        >
                            <MdiIcon path={mdiCalculatorVariantOutline} size={20} />
                        </button>
                    ))}
                </label>
            </Field>

            {values.type === 'transfer' && (
                <Field label="Transfer In Amount">
                    <label className={cn('folio-field folio-amount-input folio-amount-input--transfer')}>
                        <span className="folio-amount-input__currency">{getCurrencySymbol()}</span>
                        <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Transfer In Amount"
                            value={values.transferInAmount}
                            onChange={(event) => actions.setTransferInAmount(event.target.value.replace(/[^\d.]/g, ''))}
                        />
                    </label>
                </Field>
            )}

            <Field label="Category" full>
                <CategorySelect categories={values.categories} value={values.categoryId} onChange={actions.setCategoryId} />
            </Field>

            <Field label={values.type === 'transfer' ? 'Source Account' : 'Account'} full={values.type !== 'transfer'}>
                <AccountSelect
                    accounts={values.accounts}
                    value={values.accountId}
                    onChange={actions.setAccountId}
                    label={values.type === 'transfer' ? 'Source Account' : 'Account'}
                />
            </Field>

            {values.type === 'transfer' && (
                <Field label="Destination Account">
                    <AccountSelect
                        accounts={values.accounts}
                        value={values.toAccountId}
                        onChange={actions.setToAccountId}
                        label="Destination Account"
                        excludeAccountId={values.accountId}
                    />
                </Field>
            )}

            {!values.isTemplateMode && (
                <Field label="Transaction Time">
                    <div className="folio-datetime-input">
                        <input
                            type="date"
                            value={values.date}
                            onChange={(event) => actions.setDate(event.target.value)}
                        />
                        <input
                            type="time"
                            value={values.time}
                            onChange={(event) => actions.setTime(event.target.value)}
                        />
                    </div>
                </Field>
            )}

            {values.isScheduleTemplate && (
                <Field label="Scheduled Transaction Frequency">
                    <select
                        className="folio-select"
                        value={values.scheduledFrequencyType}
                        onChange={(event) => actions.setScheduledFrequencyType(Number(event.target.value))}
                    >
                        <option value={0}>Disabled</option>
                        <option value={3}>Daily</option>
                        <option value={5}>Every N Days</option>
                        <option value={1}>Weekly</option>
                        <option value={2}>Monthly</option>
                        <option value={4}>Yearly</option>
                    </select>
                </Field>
            )}

            {(!values.isTemplateMode || values.isScheduleTemplate) && (
                <Field label="Transaction Timezone">
                    <TimeZoneSelect
                        value={values.timeZoneName}
                        onChange={actions.setTimeZoneName}
                        unixSeconds={values.transactionUnixSeconds}
                    />
                </Field>
            )}

            {values.isScheduleTemplate && (values.scheduledFrequencyType === 5 || values.scheduledFrequencyType === 1 || values.scheduledFrequencyType === 2 || values.scheduledFrequencyType === 4) && (
                <Field label="Frequency Value">
                    <input
                        type="text"
                        className="folio-input"
                        placeholder={
                            values.scheduledFrequencyType === 5 ? 'Number of days'
                                : values.scheduledFrequencyType === 1 ? 'Weekdays (1-7, separated by commas)'
                                    : values.scheduledFrequencyType === 2 ? 'Days of month (1-31, separated by commas)'
                                        : 'Month and day (MMDD, separated by commas)'
                        }
                        value={values.scheduledFrequency}
                        onChange={(event) => actions.setScheduledFrequency(event.target.value)}
                    />
                </Field>
            )}

            {values.isScheduleTemplate && (
                <>
                    <Field label="Start Date">
                        <input type="date" className="folio-input" value={values.scheduledStartDate} onChange={(event) => actions.setScheduledStartDate(event.target.value)} />
                    </Field>
                    <Field label="End Date">
                        <input type="date" className="folio-input" value={values.scheduledEndDate} onChange={(event) => actions.setScheduledEndDate(event.target.value)} />
                    </Field>
                </>
            )}

            {!values.isTemplateMode && (
                <Field label="Geographic Location" full>
                    <GeoLocationSelect value={values.geoLocation} onChange={actions.setGeoLocation} />
                </Field>
            )}

            <Field label="Tags" full>
                {useTagSheet ? (
                    <button
                        type="button"
                        className="folio-select folio-select--button w-full"
                        aria-label="Tags"
                        onClick={() => actions.setShowTagSheet(true)}
                    >
                        <span className="text-truncate">
                            {values.tagIds.length
                                ? values.tagIds.map((id) => values.tags.find((tag) => tag.id === id)?.name ?? id).join(', ')
                                : 'None'}
                        </span>
                    </button>
                ) : (
                    <TagSelect
                        value={values.tagIds}
                        tags={values.tags}
                        onChange={actions.setTagIds}
                        onTagAdded={actions.addTagToList}
                        disabled={values.readOnly}
                    />
                )}
            </Field>

            <Field label="Description" full>
                <textarea
                    className="folio-textarea"
                    rows={3}
                    placeholder="Your transaction description (optional)"
                    value={values.description}
                    onChange={(event) => actions.setDescription(event.target.value)}
                />
            </Field>
        </div>
    );
}

interface TransactionMapTabProps {
    geoLocation: string;
    readOnly: boolean;
    onChange: (value: string) => void;
}

export function TransactionMapTab({ geoLocation, readOnly, onChange }: TransactionMapTabProps) {
    return (
        <div className="folio-dialog__map">
            <RealTileMap
                value={parseMapCoordinate(geoLocation)}
                readonly={readOnly}
                onChange={(coordinate) => onChange(formatMapCoordinate(coordinate))}
            />
        </div>
    );
}

interface TransactionPictureItem {
    pictureId: string;
    originalUrl: string;
}

interface TransactionPicturesTabProps {
    pictures: TransactionPictureItem[];
    readOnly: boolean;
    uploadingPicture: boolean;
    removingPictureId: string;
    onRemovePicture: (picture: TransactionPictureItem) => void;
    onViewPicture: (picture: TransactionPictureItem) => void;
    onAddPicture: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export function TransactionPicturesTab({
    pictures,
    readOnly,
    uploadingPicture,
    removingPictureId,
    onRemovePicture,
    onViewPicture,
    onAddPicture,
}: TransactionPicturesTabProps) {
    const canAddPicture = !readOnly && !uploadingPicture;

    return (
        <div className={cn('transaction-pictures', (uploadingPicture || removingPictureId) && 'transaction-pictures--busy')}>
            {pictures.map((picture) => {
                const removing = picture.pictureId === removingPictureId;

                return (
                    <div key={picture.pictureId} className="transaction-picture">
                        {picture.originalUrl ? (
                            <button
                                type="button"
                                className="transaction-picture__thumb"
                                aria-label={readOnly ? 'View Picture' : 'Remove Picture'}
                                onClick={() => (readOnly ? onViewPicture(picture) : onRemovePicture(picture))}
                            >
                                <img src={resolveBackendAssetUrl(picture.originalUrl)} alt="" loading="lazy" />
                                <span className="transaction-picture__control">
                                    {removing ? (
                                        <MdiIcon path={mdiLoading} size={22} className="transaction-picture__spinner" />
                                    ) : readOnly ? (
                                        <MdiIcon path={mdiFullscreen} size={22} />
                                    ) : (
                                        <MdiIcon path={mdiTrashCanOutline} size={22} />
                                    )}
                                </span>
                            </button>
                        ) : (
                            <div className="transaction-picture__placeholder">Picture</div>
                        )}
                        {!readOnly && !removing && (
                            <button
                                type="button"
                                className="transaction-picture__remove"
                                aria-label="Remove Picture"
                                onClick={() => onRemovePicture(picture)}
                            >
                                <MdiIcon path={mdiTrashCanOutline} size={18} />
                            </button>
                        )}
                    </div>
                );
            })}
            {canAddPicture && (
                <label className="transaction-picture transaction-picture--add">
                    <MdiIcon path={mdiImagePlusOutline} size={40} />
                    <input
                        type="file"
                        accept={SUPPORTED_TRANSACTION_PICTURE_EXTENSIONS}
                        className="hidden"
                        onChange={onAddPicture}
                    />
                </label>
            )}
            {!readOnly && uploadingPicture && (
                <div className="transaction-picture transaction-picture--add" aria-label="Uploading Picture">
                    <MdiIcon path={mdiLoading} size={40} className="transaction-picture__spinner" />
                </div>
            )}
        </div>
    );
}
