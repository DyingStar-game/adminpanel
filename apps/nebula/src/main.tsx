import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import '@/i18n';
import { createQueryClient } from '@/lib/queryClient';
import { SessionGate } from '@/pages/SessionGate';
import { createNebulaRouter } from './router';
import './index.css';

const queryClient = createQueryClient();
const router = createNebulaRouter();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionGate>
        <RouterProvider router={router} />
      </SessionGate>
    </QueryClientProvider>
  </StrictMode>,
);
