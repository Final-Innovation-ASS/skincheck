import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Context = createContext(null);
export const useAuth = () => useContext(Context);

export function AuthProvider({ children }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [expired, setExpired] = useState(false);   // shows "your session has expired" on the sign-in page
  const refresh = useCallback(async () => {
    try {
      const me = await api('/auth/me');
      setState(me);
      setError(null);
      if (me.user) setExpired(false);
      else if (me.expired) setExpired(true);
      return me.user;
    } catch (e) {
      setError(e);
      return null;
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  if (!state) return error ? <p className="boot" role="alert">{error.message}</p> : <p className="boot">Loading…</p>;
  return <Context value={{ ...state, refresh, expired, setExpired }}>{children}</Context>;
}
