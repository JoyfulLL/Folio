import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { mdiChevronDown, mdiContentDuplicate, mdiDeleteOutline } from '@mdi/js';
import type { SaveAction } from './add-transaction-utils';

interface TransactionFormFooterProps {
    isTemplateMode: boolean;
    isEditing: boolean;
    readOnly: boolean;
    saving: boolean;
    inputInvalid: boolean;
    editable: boolean;
    templateId?: string;
    onSaveTemplate: () => void;
    onRemoveTemplate: () => void;
    onRemoveCurrent: () => void;
    onDuplicateCurrent: () => void;
    onCancel: () => void;
    onSave: (action: SaveAction) => void;
}

export function TransactionFormFooter({
    isTemplateMode,
    isEditing,
    readOnly,
    saving,
    inputInvalid,
    editable,
    templateId,
    onSaveTemplate,
    onRemoveTemplate,
    onRemoveCurrent,
    onDuplicateCurrent,
    onCancel,
    onSave,
}: TransactionFormFooterProps) {
    return (
        <div className="folio-dialog__footer">
            {isTemplateMode ? (
                <div className="folio-btn-group">
                    {templateId && (
                        <button
                            type="button"
                            className="folio-btn"
                            disabled={saving}
                            onClick={onRemoveTemplate}
                        >
                            <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                        </button>
                    )}
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={inputInvalid}
                        title={inputInvalid ? 'Please fill in the required fields' : undefined}
                        onClick={onSaveTemplate}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </div>
            ) : readOnly ? (
                <>
                    <div className="folio-btn-group">
                        {editable && (
                            <button
                                type="button"
                                className="folio-btn"
                                disabled={saving}
                                onClick={onRemoveCurrent}
                            >
                                <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                            </button>
                        )}
                    </div>
                    <div className="folio-btn-group ms-auto">
                        <button
                            type="button"
                            className="folio-btn folio-btn--tonal"
                            disabled={saving || inputInvalid}
                            title={inputInvalid ? 'Please fill in the required fields' : undefined}
                            onClick={onDuplicateCurrent}
                        >
                            <MdiIcon path={mdiContentDuplicate} size={18} /> Duplicate
                        </button>
                        <button type="button" className="folio-btn" onClick={onCancel}>
                            Close
                        </button>
                    </div>
                </>
            ) : isEditing ? (
                <div className="folio-btn-group">
                    {editable && (
                        <button
                            type="button"
                            className="folio-btn"
                            disabled={saving}
                            onClick={onRemoveCurrent}
                        >
                            <MdiIcon path={mdiDeleteOutline} size={18} /> Delete
                        </button>
                    )}
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={inputInvalid}
                        title={inputInvalid ? 'Please fill in the required fields' : undefined}
                        onClick={() => onSave('close')}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </div>
            ) : (
                <div className="folio-btn-group">
                    <button
                        type="button"
                        className="folio-btn folio-btn--primary"
                        disabled={inputInvalid}
                        title={inputInvalid ? 'Please fill in the required fields' : undefined}
                        onClick={() => onSave('close')}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                    <Menu
                        align="end"
                        trigger={({ toggle }) => (
                            <button
                                type="button"
                                className="folio-btn folio-btn--primary folio-btn--split"
                                aria-label="More"
                                disabled={inputInvalid}
                                onClick={toggle}
                            >
                                <MdiIcon path={mdiChevronDown} size={18} />
                            </button>
                        )}
                    >
                        {(close) => (
                            <>
                                <button type="button" className="folio-menu__item" onClick={() => { close(); onSave('addNew'); }}>
                                    Save and Add New
                                </button>
                                <button type="button" className="folio-menu__item" onClick={() => { close(); onSave('keepCurrent'); }}>
                                    Save and Keep Current Data
                                </button>
                            </>
                        )}
                    </Menu>
                </div>
            )}
            {!readOnly && (
                <button type="button" className="folio-btn folio-btn--tonal" onClick={onCancel}>
                    Cancel
                </button>
            )}
        </div>
    );
}
