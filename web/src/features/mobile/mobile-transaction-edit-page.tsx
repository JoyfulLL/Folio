import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { getTransaction, listAllTransactions } from '@/api/transactions';
import type { TransactionInfoResponse } from '@/api/types';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { AddTransactionDialog } from '@/features/transactions/add-transaction-dialog';
import { MobileSkeletonList } from '@/features/mobile/mobile-ui';

interface MobileTransactionEditPageProps {
    mode: 'add' | 'edit' | 'detail';
}

/**
 * Framework7-style mobile transaction add/edit page.
 *
 * The Vue app uses dedicated routes (/transaction/add, /transaction/edit and
 * /transaction/detail) with the same edit form in different modes. Reusing
 * AddTransactionDialog in pageMode keeps the form behaviour identical while
 * giving each route a native full-page presentation.
 */
export function MobileTransactionEditPage({ mode }: MobileTransactionEditPageProps) {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const transactionId = searchParams.get('id') ?? '';
    const templateId = mode === 'add' ? searchParams.get('templateId') ?? '' : '';
    const [transaction, setTransaction] = useState<TransactionInfoResponse | null>(null);
    const [loading, setLoading] = useState(mode !== 'add');

    useEffect(() => {
        if (mode === 'add') {
            setTransaction(null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);

        async function load(): Promise<void> {
            if (!transactionId) {
                setTransaction(null);
                setLoading(false);
                return;
            }

            try {
                let item: TransactionInfoResponse | null = null;
                try {
                    item = await getTransaction(transactionId, true);
                } catch {
                    // Legacy transactions containing geo-location data can be rejected
                    // by the single-item endpoint; recover from the full list.
                    const all = await listAllTransactions({
                        startTime: 0,
                        endTime: Math.floor(Date.now() / 1000) + 366 * 86400,
                        withPictures: true,
                    });
                    item = all.find((candidate) => candidate.id === transactionId) ?? null;
                }
                if (!cancelled) {
                    setTransaction(item);
                    if (!item) {
                        showSnackbarMessage('Transaction not found');
                    }
                }
            } catch (error: unknown) {
                if (!cancelled) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load transaction');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void load();
        return () => {
            cancelled = true;
        };
    }, [mode, transactionId]);

    const close = () => navigate(-1);

    if (loading) {
        return (
            <div className="mobile-detail-page">
                <MobileSkeletonList rows={8} />
            </div>
        );
    }

    if (mode !== 'add' && !transaction) {
        return (
            <div className="mobile-detail-page mobile-empty">
                Transaction not found
            </div>
        );
    }

    return (
        <AddTransactionDialog
            key={transaction?.id ?? (templateId ? `template-${templateId}` : 'new')}
            editingTransaction={transaction}
            templateId={templateId}
            initialViewMode={mode === 'detail' ? 'view' : 'edit'}
            pageMode
            onClose={close}
        />
    );
}
