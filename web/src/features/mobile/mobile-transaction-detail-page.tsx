import { MobileTransactionEditPage } from '@/features/mobile/mobile-transaction-edit-page';

/** Backwards-compatible route wrapper for /transaction/detail. */
export function MobileTransactionDetailPage() {
    return <MobileTransactionEditPage mode="detail" />;
}
