import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import 'line-awesome/dist/line-awesome/css/line-awesome.css';
import '@/styles/index.css';
import { AppProviders } from '@/app/providers';
import { installGlobalErrorHandlers } from '@/app/global-error-handlers';
import { router } from '@/app/router';

installGlobalErrorHandlers();

const container = document.getElementById('root');

if (!container) {
    throw new Error('Root container #root not found');
}

createRoot(container).render(
    <StrictMode>
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>
    </StrictMode>,
);
