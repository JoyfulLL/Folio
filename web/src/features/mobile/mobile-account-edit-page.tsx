import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { getAccount, listAccounts } from '@/api/accounts';
import type { AccountInfoResponse } from '@/api/types';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { AccountDialog } from '@/features/accounts/account-dialog';
import { MobileSkeletonList } from '@/features/mobile/mobile-ui';

/** Framework7-style full page for /account/add and /account/edit. */
export function MobileAccountEditPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const accountId = searchParams.get('id') ?? '';
    const category = Number.parseInt(searchParams.get('category') ?? '1', 10) || 1;
    const [account, setAccount] = useState<AccountInfoResponse | null>(null);
    const [loading, setLoading] = useState(!!accountId);

    useEffect(() => {
        if (!accountId) {
            setAccount(null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        void (async () => {
            try {
                let item: AccountInfoResponse | null = null;
                try {
                    item = await getAccount(accountId);
                } catch {
                    const all = await listAccounts({ visibleOnly: false });
                    item = all.find((candidate) => candidate.id === accountId) ?? null;
                }
                if (!cancelled) {
                    setAccount(item);
                    if (!item) {
                        showSnackbarMessage('Account not found');
                    }
                }
            } catch (error: unknown) {
                if (!cancelled) {
                    showSnackbarMessage(error instanceof Error ? error.message : 'Unable to load account');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [accountId]);

    if (loading) {
        return (
            <div className="mobile-detail-page">
                <MobileSkeletonList rows={8} />
            </div>
        );
    }

    return (
        <AccountDialog
            key={account?.id ?? `new-${category}`}
            initialCategory={account?.category ?? category}
            editingAccount={account}
            pageMode
            onClose={() => navigate(-1)}
            onSaved={() => navigate(-1)}
        />
    );
}
