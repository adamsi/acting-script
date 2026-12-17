import { AsyncLocalStorage } from 'async_hooks';

/**
 * The signed-in user of the request being handled, for code deep inside it that is not handed the user
 * (the Gemini usage meter). Set by `route()` in auth.ts.
 */
export const requestUser = new AsyncLocalStorage<{ userId: string }>();

export const currentUserId = () => requestUser.getStore()?.userId ?? '';
