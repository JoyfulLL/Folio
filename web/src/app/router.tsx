import { createBrowserRouter } from 'react-router';
import { AppShell } from '@/app/app-shell';
import { RequireAuth } from '@/app/require-auth';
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
import { SettingsPageLayout } from '@/features/settings/settings-page-layout';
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
import { ScheduleListPage } from '@/features/data/schedules-page';
import { ImportPresetListPage } from '@/features/data/import-presets-page';
import { CustomIconListPage } from '@/features/data/custom-icons-page';
import { ExchangeRatePage } from '@/features/data/exchange-rates-page';

export const router = createBrowserRouter([
    {
        path: '/',
        element: <AppShell />,
        children: [
            {
                element: <RequireAuth />,
                children: [
                    { index: true, element: <OverviewPage /> },
                    { path: 'overview/edit', element: <OverviewEditPage /> },
                    { path: 'transaction/list', element: <TransactionListPage /> },
                    { path: 'statistics/transaction', element: <StatisticsPage /> },
                    { path: 'insights/explorer', element: <InsightsExplorerPage /> },
                    { path: 'account/list', element: <AccountListPage /> },
                    { path: 'account/liabilities', element: <AccountListPage /> },
                    {
                        element: <SettingsPageLayout />,
                        children: [
                            { path: 'category/list', element: <CategoryListPage /> },
                            { path: 'tag/list', element: <TagListPage /> },
                            { path: 'template/list', element: <TemplateListPage /> },
                            { path: 'schedule/list', element: <ScheduleListPage /> },
                            { path: 'custom_icon/list', element: <CustomIconListPage /> },
                            { path: 'presets/import/list', element: <ImportPresetListPage /> },
                            { path: 'settings/user/basic', element: <UserBasicSettingPage /> },
                            { path: 'settings/user/security', element: <SecuritySettingsPage /> },
                            { path: 'settings/user/two_factor', element: <TwoFactorSettingsPage /> },
                            { path: 'settings/user/data_management', element: <DataManagementSettingsPage /> },
                            { path: 'settings/preferences', element: <PreferencesSettingsPage /> },
                            { path: 'settings/application_lock', element: <ApplicationLockSettingsPage /> },
                            { path: 'settings/statistics', element: <StatisticsSettingsPage /> },
                            { path: 'settings/cloud_sync', element: <CloudSyncSettingsPage /> },
                            { path: 'settings/browser_cache', element: <BrowserCacheSettingsPage /> },
                            { path: 'settings/developer_tools', element: <DeveloperToolsSettingsPage /> },
                            { path: 'exchange_rate', element: <ExchangeRatePage /> },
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
