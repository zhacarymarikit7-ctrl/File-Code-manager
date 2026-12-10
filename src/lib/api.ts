import { auth } from './firebase';

// In-memory Bearer token for JWT sessions (never stored in localStorage)
let activeJwtToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  activeJwtToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return activeJwtToken;
}

export async function apiFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (activeJwtToken) {
    headers.set('Authorization', `Bearer ${activeJwtToken}`);
  } else {
    await auth.authStateReady();
    if (auth.currentUser) {
      const fbToken = await auth.currentUser.getIdToken();
      headers.set('Authorization', `Bearer ${fbToken}`);
    }
  }

  if (
    typeof init.body === 'string' &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}

export async function parseApiJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('Unexpected response from server.');
  }
  if (!res.ok) {
    const errObj = data as { error?: string; errors?: Record<string, string> };
    const err = new Error(errObj.error || `Request failed (${res.status})`) as Error & {
      fieldErrors?: Record<string, string>;
      status?: number;
    };
    err.fieldErrors = errObj.errors;
    err.status = res.status;
    throw err;
  }
  return data as T;
}
