import { useCan } from '@/hooks/useCan';
import { usePanel } from '@/hooks/usePanel';
import type { Access } from '~/lib/subjects';

/** Whether this panel has the service and this account the right. */
export function useAccess() {
  const can = useCan();
  const { services } = usePanel();
  return (access: Access) => services.includes(access.service) && can(access.permission);
}
