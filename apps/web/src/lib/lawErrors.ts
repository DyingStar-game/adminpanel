import { ApiError } from '@/lib/api';

/** Message for a failed `law` read: the account's right (403), or it is unreachable. */
export const lawErrorKey = (error: unknown) =>
  error instanceof ApiError && error.status === 403 ? 'laws.forbidden' : 'laws.unavailable';
