import { createHashRouter, Navigate } from 'react-router';
import { ResponsivePage, ResponsiveShell } from '@/app/responsive-shell';
import { RequireAuth } from '@/app/require-auth';
import { MobileAccountEditPage } from '@/features/mobile/mobile-account-edit-page';
import { MobileAccountReshapePage, MobileMoveAllTransactionsPage, MobileReconciliationPage } from '@/features/mobile/mobile-account-utility-pages';
import { MobileAccountsPage } from '@/features/mobile/mobile-accounts-page';
import { MobileAmountFilterPage } from '@/features/mobile/mobile-amount-filter-page';
import {
    MobileCategoriesPage,
    MobileCategoryEditPage,
    MobileTagEditPage,
    MobileTagsPage,
    MobileTemplateEditPage,
    MobileTemplatesPage,
} from '@/features/mobile/mobile-data-pages';
import { MobileOverviewPage } from '@/features/mobile/mobile-overview-page';
import {
    MobileAccountCategoryOrderPage,
    MobileApplicationLockPage,
    MobileBrowserCacheSettingsPage,
    MobileCloudSyncSettingsPage,
    MobilePreferencesSettingsPage,
} from '@/features/mobile/mobile-settings-pages';
import {
    MobileDataManagementPage,
    MobileTwoFactorAuthPage,
    MobileUserProfilePage,
} from '@/features/mobile/mobile-user-settings-pages';
import {
    MobileCategoryPresetPage,
    MobileExchangeRateUpdatePage,
    MobileExchangeRatesPage,
    MobileOverviewLayoutEditorPage,
    MobileTagGroupListPage,
} from '@/features/mobile/mobile-data-settings-pages';
import {
    MobileAboutPage,
    MobileChartColorSettingsPage,
    MobileFilterSettingsPage,
    MobileSessionsPage,
    MobileStatisticsSettingsPage,
    MobileTextSizeSettingsPage,
} from '@/features/mobile/mobile-settings-detail-pages';
import { MobileSettingsPage } from '@/features/mobile/mobile-settings-page';
import { MobileStatisticsPage } from '@/features/mobile/mobile-statistics-page';
import { MobileTagFilterPage } from '@/features/mobile/mobile-tag-filter-page';
import { MobileTransactionDetailPage } from '@/features/mobile/mobile-transaction-detail-page';
import { MobileTransactionEditPage } from '@/features/mobile/mobile-transaction-edit-page';
import { MobileTransactionsPage } from '@/features/mobile/mobile-transactions-page';
import { OverviewPage } from '@/features/overview/overview-page';
import { OverviewEditPage } from '@/features/overview/overview-edit-page';
import { NotFoundPage } from '@/app/not-found-page';
import { LoginPage } from '@/features/auth/login-page';
import { SignUpPage } from '@/features/auth/signup-page';
import { VerifyEmailPage } from '@/features/auth/verify-email-page';
import { ForgetPasswordPage } from '@/features/auth/forgot-password-page';
import { ResetPasswordPage } from '@/features/auth/reset-password-page';
import { UnlockPage } from '@/features/auth/unlock-page';
import { OAuth2CallbackPage } from '@/features/auth/oauth2-callback-page';
import { TransactionListPage } from '@/features/transactions/list-page';
import { StatisticsPage } from '@/features/statistics/statistics-page';
import { InsightsExplorerPage } from '@/features/insights/explorer-page';
import { AccountListPage } from '@/features/accounts/accounts-page';
import { LiabilitiesPage } from '@/features/accounts/liabilities-page';
import { SettingsPageFrame, SettingsPageLayout } from '@/features/settings/settings-page-layout';
import { UserBasicSettingPage } from '@/features/settings/user-basic-setting-page';
import { SecuritySettingsPage } from '@/features/settings/security-settings-page';
import { TwoFactorSettingsPage } from '@/features/settings/two-factor-settings-page';
import { DataManagementSettingsPage } from '@/features/settings/data-management-settings-page';
import { PreferencesSettingsPage } from '@/features/settings/preferences-settings-page';
import { ApplicationLockSettingsPage } from '@/features/settings/application-lock-settings-page';
import { StatisticsSettingsPage } from '@/features/settings/statistics-settings-page';
import { CloudSyncSettingsPage } from '@/features/settings/cloud-sync-settings-page';
import { BrowserCacheSettingsPage } from '@/features/settings/browser-cache-settings-page';
import { DeveloperToolsSettingsPage } from '@/features/settings/developer-tools-settings-page';
import { CategoryListPage } from '@/features/data/categories-page';
import { TagListPage } from '@/features/data/tags-page';
import { TemplateListPage } from '@/features/data/templates-page';
import { ScheduleListPage } from '@/features/data/templates-page';
import { ImportPresetListPage } from '@/features/data/import-presets-page';
import { CustomIconListPage } from '@/features/data/custom-icons-page';
import { ExchangeRatePage } from '@/features/data/exchange-rates-page';

export const router = createHashRouter([
    {
        path: '/',
        element: <ResponsiveShell />,
        children: [
            {
                element: <RequireAuth />,
                children: [
                    { index: true, element: <ResponsivePage mobile={<MobileOverviewPage />} desktop={<OverviewPage />} /> },
                    { path: 'overview/edit', element: <ResponsivePage mobile={<MobileOverviewLayoutEditorPage />} desktop={<OverviewEditPage />} /> },
                    { path: 'transaction/list', element: <ResponsivePage mobile={<MobileTransactionsPage />} desktop={<TransactionListPage />} /> },
                    { path: 'transaction/filter/amount', element: <ResponsivePage mobile={<MobileAmountFilterPage />} desktop={<Navigate to="/transaction/list" replace />} /> },
                    { path: 'transaction/filter/tag', element: <ResponsivePage mobile={<MobileTagFilterPage />} desktop={<Navigate to="/transaction/list" replace />} /> },
                    { path: 'transaction/add', element: <ResponsivePage mobile={<MobileTransactionEditPage mode="add" />} desktop={<Navigate to="/transaction/list" replace />} /> },
                    { path: 'transaction/edit', element: <ResponsivePage mobile={<MobileTransactionEditPage mode="edit" />} desktop={<Navigate to="/transaction/list" replace />} /> },
                    { path: 'transaction/detail', element: <ResponsivePage mobile={<MobileTransactionDetailPage />} desktop={<Navigate to="/transaction/list" replace />} /> },
                    { path: 'statistics/transaction', element: <ResponsivePage mobile={<MobileStatisticsPage />} desktop={<StatisticsPage />} /> },
                    { path: 'insights/explorer', element: <InsightsExplorerPage /> },
                    { path: 'account/list', element: <ResponsivePage mobile={<MobileAccountsPage />} desktop={<AccountListPage />} /> },
                    { path: 'account/add', element: <ResponsivePage mobile={<MobileAccountEditPage />} desktop={<Navigate to="/account/list" replace />} /> },
                    { path: 'account/edit', element: <ResponsivePage mobile={<MobileAccountEditPage />} desktop={<Navigate to="/account/list" replace />} /> },
                    { path: 'account/liabilities', element: <LiabilitiesPage /> },
                    { path: 'account/reconciliation_statements', element: <ResponsivePage mobile={<MobileReconciliationPage />} desktop={<Navigate to="/account/list" replace />} /> },
                    { path: 'account/move_all_transactions', element: <ResponsivePage mobile={<MobileMoveAllTransactionsPage />} desktop={<Navigate to="/account/list" replace />} /> },
                    { path: 'account/reshape', element: <ResponsivePage mobile={<MobileAccountReshapePage />} desktop={<Navigate to="/account/list" replace />} /> },
                    { path: 'category/all', element: <ResponsivePage mobile={<MobileCategoriesPage />} desktop={<SettingsPageFrame><CategoryListPage /></SettingsPageFrame>} /> },
                    { path: 'category/list', element: <ResponsivePage mobile={<MobileCategoriesPage />} desktop={<SettingsPageFrame><CategoryListPage /></SettingsPageFrame>} /> },
                    { path: 'category/add', element: <ResponsivePage mobile={<MobileCategoryEditPage />} desktop={<Navigate to="/category/list" replace />} /> },
                    { path: 'category/edit', element: <ResponsivePage mobile={<MobileCategoryEditPage />} desktop={<Navigate to="/category/list" replace />} /> },
                    { path: 'tag/list', element: <ResponsivePage mobile={<MobileTagsPage />} desktop={<SettingsPageFrame><TagListPage /></SettingsPageFrame>} /> },
                    { path: 'tag/add', element: <ResponsivePage mobile={<MobileTagEditPage />} desktop={<Navigate to="/tag/list" replace />} /> },
                    { path: 'tag/edit', element: <ResponsivePage mobile={<MobileTagEditPage />} desktop={<Navigate to="/tag/list" replace />} /> },
                    { path: 'template/list', element: <ResponsivePage mobile={<MobileTemplatesPage />} desktop={<SettingsPageFrame><TemplateListPage /></SettingsPageFrame>} /> },
                    { path: 'template/add', element: <ResponsivePage mobile={<MobileTemplateEditPage />} desktop={<Navigate to="/template/list" replace />} /> },
                    { path: 'template/edit', element: <ResponsivePage mobile={<MobileTemplateEditPage />} desktop={<Navigate to="/template/list" replace />} /> },
                    { path: 'schedule/list', element: <ResponsivePage mobile={<MobileTemplatesPage schedule />} desktop={<SettingsPageFrame><ScheduleListPage /></SettingsPageFrame>} /> },
                    { path: 'schedule/add', element: <ResponsivePage mobile={<MobileTemplateEditPage />} desktop={<Navigate to="/schedule/list" replace />} /> },
                    { path: 'schedule/edit', element: <ResponsivePage mobile={<MobileTemplateEditPage />} desktop={<Navigate to="/schedule/list" replace />} /> },
                    { path: 'settings', element: <ResponsivePage mobile={<MobileSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'settings/textsize', element: <ResponsivePage mobile={<MobileTextSizeSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'statistics/settings', element: <ResponsivePage mobile={<MobileStatisticsSettingsPage />} desktop={<Navigate to="/settings/statistics" replace />} /> },
                    { path: 'statistic/settings', element: <ResponsivePage mobile={<MobileStatisticsSettingsPage />} desktop={<Navigate to="/settings/statistics" replace />} /> },
                    { path: 'settings/chart_color_scheme', element: <ResponsivePage mobile={<MobileChartColorSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'settings/account_category_display_order', element: <ResponsivePage mobile={<MobileAccountCategoryOrderPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'settings/overview_layout', element: <ResponsivePage mobile={<MobileOverviewLayoutEditorPage />} desktop={<OverviewEditPage />} /> },
                    { path: 'settings/preferences', element: <ResponsivePage mobile={<MobilePreferencesSettingsPage />} desktop={<SettingsPageFrame><PreferencesSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/sync', element: <ResponsivePage mobile={<MobileCloudSyncSettingsPage />} desktop={<SettingsPageFrame><CloudSyncSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/cloud_sync', element: <ResponsivePage mobile={<MobileCloudSyncSettingsPage />} desktop={<SettingsPageFrame><CloudSyncSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/browser_caches', element: <ResponsivePage mobile={<MobileBrowserCacheSettingsPage />} desktop={<SettingsPageFrame><BrowserCacheSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/browser_cache', element: <ResponsivePage mobile={<MobileBrowserCacheSettingsPage />} desktop={<SettingsPageFrame><BrowserCacheSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/application_lock', element: <ResponsivePage mobile={<MobileApplicationLockPage />} desktop={<SettingsPageFrame><ApplicationLockSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'app_lock', element: <ResponsivePage mobile={<MobileApplicationLockPage />} desktop={<SettingsPageFrame><ApplicationLockSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'exchange_rates', element: <ResponsivePage mobile={<MobileExchangeRatesPage />} desktop={<SettingsPageFrame><ExchangeRatePage /></SettingsPageFrame>} /> },
                    { path: 'exchange_rate', element: <ResponsivePage mobile={<MobileExchangeRatesPage />} desktop={<SettingsPageFrame><ExchangeRatePage /></SettingsPageFrame>} /> },
                    { path: 'exchange_rates/update', element: <ResponsivePage mobile={<MobileExchangeRateUpdatePage />} desktop={<Navigate to="/exchange_rate" replace />} /> },
                    { path: 'settings/filter/account', element: <ResponsivePage mobile={<MobileFilterSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'settings/filter/category', element: <ResponsivePage mobile={<MobileFilterSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'settings/filter/tag', element: <ResponsivePage mobile={<MobileFilterSettingsPage />} desktop={<Navigate to="/settings/preferences" replace />} /> },
                    { path: 'user/profile', element: <ResponsivePage mobile={<MobileUserProfilePage />} desktop={<SettingsPageFrame><UserBasicSettingPage /></SettingsPageFrame>} /> },
                    { path: 'settings/user/basic', element: <ResponsivePage mobile={<MobileUserProfilePage />} desktop={<SettingsPageFrame><UserBasicSettingPage /></SettingsPageFrame>} /> },
                    { path: 'user/data/management', element: <ResponsivePage mobile={<MobileDataManagementPage />} desktop={<SettingsPageFrame><DataManagementSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/user/data_management', element: <ResponsivePage mobile={<MobileDataManagementPage />} desktop={<SettingsPageFrame><DataManagementSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'user/2fa', element: <ResponsivePage mobile={<MobileTwoFactorAuthPage />} desktop={<SettingsPageFrame><TwoFactorSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'settings/user/two_factor', element: <ResponsivePage mobile={<MobileTwoFactorAuthPage />} desktop={<SettingsPageFrame><TwoFactorSettingsPage /></SettingsPageFrame>} /> },
                    { path: 'category/preset', element: <ResponsivePage mobile={<MobileCategoryPresetPage />} desktop={<Navigate to="/category/list" replace />} /> },
                    { path: 'tag/group/list', element: <ResponsivePage mobile={<MobileTagGroupListPage />} desktop={<Navigate to="/tag/list" replace />} /> },
                    { path: 'about', element: <ResponsivePage mobile={<MobileAboutPage />} desktop={<Navigate to="/settings/developer_tools" replace />} /> },
                    { path: 'user/sessions', element: <ResponsivePage mobile={<MobileSessionsPage />} desktop={<Navigate to="/settings/user/security" replace />} /> },
                    {
                        element: <SettingsPageLayout />,
                        children: [
                            { path: 'custom_icon/list', element: <CustomIconListPage /> },
                            { path: 'presets/import/list', element: <ImportPresetListPage /> },
                            { path: 'settings/user/security', element: <SecuritySettingsPage /> },
                            { path: 'settings/statistics', element: <StatisticsSettingsPage /> },
                            { path: 'settings/developer_tools', element: <DeveloperToolsSettingsPage /> },
                        ],
                    },
                    { path: '*', element: <NotFoundPage /> },
                ],
            },
            { path: 'login', element: <LoginPage /> },
            { path: 'signup', element: <SignUpPage /> },
            { path: 'verify_email', element: <VerifyEmailPage /> },
            { path: 'forgetpassword', element: <ForgetPasswordPage /> },
            { path: 'resetpassword', element: <ResetPasswordPage /> },
            { path: 'unlock', element: <UnlockPage /> },
            { path: 'oauth2_callback', element: <OAuth2CallbackPage /> },
        ],
    },
]);
