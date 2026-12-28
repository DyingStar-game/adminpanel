import { createFileRoute, Navigate } from '@tanstack/react-router';
import { useCan } from '@/hooks/useCan';
import { usePanel } from '@/hooks/usePanel';

/**
 * Home: the persistence explorer; moderation for an account that may only moderate, the laws for a
 * narrator.
 */
function Home() {
  const can = useCan();
  const { services, isPending } = usePanel();
  if (!can('persistence.read') && isPending) return null;
  if (!can('persistence.read') && services.includes('social') && can('social.moderate')) {
    return <Navigate to="/moderation" search={{ tab: 'overview' }} replace />;
  }
  if (!can('persistence.read') && services.includes('law') && can('law.write')) {
    return <Navigate to="/laws" search={{ tab: 'laws', page: 1 }} replace />;
  }
  return <Navigate to="/explorer" search={{ parent: '', scope: 'level', page: 1 }} replace />;
}

export const Route = createFileRoute('/')({ component: Home });
