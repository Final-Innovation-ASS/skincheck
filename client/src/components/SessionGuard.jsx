// Session expiration in the browser. The server decides when a session ends;
// this warns the person one minute before, and sends them to the sign-in page when it is over.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api, sessionEvents } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Dialog } from './ui.jsx';

const WARN_SECONDS = 60;

export default function SessionGuard() {
  const { user, refresh, setExpired } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState(null);   // a number while the warning is open
  const [canExtend, setCanExtend] = useState(true);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const dismissed = useRef(false);   // the 24-hour warning was read; do not open it again
  const page = useRef(pathname);
  page.current = pathname;
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return undefined;
    let time = null;            // { idleEnd, maxEnd, idle } as clock times on this computer
    let lastContact = Date.now();
    let checking = false;
    let warned = false;

    const onTime = ({ detail }) => {
      time = { idleEnd: Date.now() + detail.idle * 1000, maxEnd: Date.now() + detail.max * 1000 };
      lastContact = Date.now();
      setCanExtend(detail.max > detail.idle);
    };
    const kickOut = async () => {
      time = null;
      setSecondsLeft(null);
      const from = page.current;
      setExpired(true);
      await refresh();   // first forget the user, or the sign-in page would send them straight back
      navigate('/login', { replace: true, state: { from } });
    };
    // Another tab may have kept the session alive, so ask the server before believing our own clock.
    const ask = async () => {
      checking = true;
      try {
        const { active } = await api('/auth/session');
        if (!active) await kickOut();
      } catch {
        // Offline: try again on the next tick.
      }
      checking = false;
    };
    const tick = async () => {
      if (!time || checking) return;
      const left = Math.ceil((Math.min(time.idleEnd, time.maxEnd) - Date.now()) / 1000);
      if (left > WARN_SECONDS) {
        warned = false;
        dismissed.current = false;
        setSecondsLeft(null);
      } else if (left <= 0) {
        await ask();
      } else if (!warned) {
        warned = true;
        await ask();
      } else if (!dismissed.current) {
        setSecondsLeft(left);
      }
    };
    // Typing or clicking counts as activity, even when the page loads nothing new.
    const onActivity = () => {
      if (!time || warned || Date.now() - lastContact < 60_000) return;
      lastContact = Date.now();
      api('/auth/session', { method: 'POST' }).catch(() => {});
    };

    sessionEvents.addEventListener('time', onTime);
    sessionEvents.addEventListener('expired', kickOut);
    const timer = setInterval(tick, 1000);
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    api('/auth/session').catch(() => {});   // learn how much time is left
    return () => {
      sessionEvents.removeEventListener('time', onTime);
      sessionEvents.removeEventListener('expired', kickOut);
      clearInterval(timer);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      setSecondsLeft(null);
    };
  }, [userId, refresh, navigate, setExpired]);

  if (secondsLeft === null) return null;
  const stay = () => {
    setSecondsLeft(null);
    if (!canExtend) dismissed.current = true;
    else api('/auth/session', { method: 'POST' }).catch(() => {});
  };
  return (
    <Dialog title="Are you still there?" onClose={stay}>
      <p>{canExtend
        ? 'You have not used SkinCheck for a while. To protect your account, we will sign you out in'
        : 'You have been signed in for the longest time allowed. Save your work; we will sign you out in'}</p>
      <p className="countdown" role="timer">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</p>
      <div className="row end"><button className="btn primary" onClick={stay}>{canExtend ? 'Stay signed in' : 'OK'}</button></div>
    </Dialog>
  );
}
