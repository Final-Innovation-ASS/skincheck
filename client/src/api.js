// All communication with the server goes through here.
import { useCallback, useEffect, useState } from 'react';

// The server says how long the session has left. SessionGuard listens and warns the person in time.
export const sessionEvents = new EventTarget();
function readSession(res) {
  const left = res.headers.get('X-Session-Left')?.split(',').map(Number);
  if (left) sessionEvents.dispatchEvent(new CustomEvent('time', { detail: { idle: left[0], max: left[1] } }));
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'X-Requested-With': 'SkinCheck', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  readSession(res);
  const data = await res.json().catch(() => null);
  if (data?.code === 'expired') sessionEvents.dispatchEvent(new Event('expired'));
  if (!res.ok) throw Object.assign(new Error(data?.error ?? 'Something went wrong. Please try again.'), { status: res.status, code: data?.code });
  return data;
}

/** Loads data when a page opens. `reload` fetches it again without clearing the screen. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: null });
  const reload = useCallback(async () => {
    try {
      setState({ data: await api(path), error: null });
    } catch (error) {
      setState((s) => ({ ...s, error }));
    }
  }, [path]);
  useEffect(() => {
    let current = true;
    setState({ data: null, error: null });
    api(path).then((data) => current && setState({ data, error: null }), (error) => current && setState({ data: null, error }));
    return () => { current = false; };
  }, [path]);
  return { ...state, reload };
}
