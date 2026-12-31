'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import {
  activeReaders,
  byId,
  demoRoom,
  loopOf,
  RuleError,
  transition,
  type Room,
  type Reader,
  type Loop,
  type Command,
  type Failure,
} from '@/lib/room';
import { exampleRoom, FRIDAY_CLUB, fridayRoom } from '@/lib/examples';
import type { Session, Invitation } from '@/lib/protocol';

export type Translate = (english: string, chinese: string) => string;
export type Sheet =
  | 'examples'
  | 'club'
  | 'about'
  | 'create'
  | 'join'
  | 'invite'
  | 'edit'
  | 'roster'
  | 'why'
  | 'leave'
  | 'reopen'
  | 'close'
  | 'resume'
  | 'start'
  | 'inspect'
  | 'results'
  | null;
export const errors: Record<Failure, [string, string]> = {
  invalid: ['Check your name, book and selections.', '请检查昵称、书名和心愿。'],
  tooFew: ['At least two readers need to join.', '至少需要两位读者。'],
  full: ['This club is full. Start a new one for more readers.', '读书会已满，请新建一场。'],
  duplicate: ['Someone has that nickname. Try another.', '这个昵称已有人使用，换一个试试。'],
  locked: ['This step is closed. Check the current offer.', '此步骤已结束，请查看最新方案。'],
  notReady: ['Wait for everyone to finish first.', '请等待大家完成这一步。'],
  forbidden: ['This action belongs to another reader.', '只有对应的读者才能操作。'],
  stale: [
    'The club changed. Check the latest details and try again.',
    '活动有变化，请核对最新内容后重试。',
  ],
  paused: ['This handoff is paused. Check with the host.', '交接已暂停，请联系主持人。'],
  missing: ['This invitation is invalid or has expired.', '邀请码无效或已过期。'],
  slow: ['Too many attempts. Try again in a minute.', '操作过于频繁，请稍后再试。'],
  unavailable: [
    'Can’t reach the club. Check your connection and retry.',
    '暂时连不上读书会，请检查网络后重试。',
  ],
  expired: [
    'Reopen the original link on the device you joined with.',
    '请用加入时的设备重新打开邀请链接。',
  ],
};
export function message(err: unknown, t: Translate) {
  const cause = err instanceof RuleError ? err.code : 'unavailable';
  return t(...(errors[cause] ?? errors.unavailable));
}
export async function request(
  path: string,
  data?: object,
  rev?: number,
): Promise<Session | Invitation | null> {
  const resp = await fetch('/api/rooms' + path, {
    method: data ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    signal: AbortSignal.timeout(14000),
    headers: data
      ? { 'Content-Type': 'application/json' }
      : rev
        ? { 'x-shelf-revision': String(rev) }
        : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  if (resp.status === 204) return null;
  const json = await resp.json();
  if (!resp.ok) throw new RuleError(json.error ?? 'unavailable');
  return json;
}
export function useLanguage() {
  const [zh, setZh] = useState(false);
  useEffect(() => {
    try {
      const lang =
        new URLSearchParams(location.search).get('lang') || localStorage.getItem('shelf-language');
      if (lang === 'zh') setZh(true);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [zh]);
  function toggleLanguage() {
    setZh(!zh);
    try {
      localStorage.setItem('shelf-language', zh ? 'en' : 'zh');
      const current = new URL(location.href);
      if (current.searchParams.has('lang')) {
        current.searchParams.delete('lang');
        history.replaceState(null, '', current);
      }
    } catch {}
  }
  const t: Translate = (en, cn) => (zh ? cn : en);
  return { t, zh, toggleLanguage };
}

export function useClub(code?: string) {
  const demo = !code;
  const lang = useLanguage();
  const [sample, setSample] = useState(demoRoom);
  const [session, setSession] = useState<Session>();
  const [invite, setInvite] = useState<Invitation>();
  const [loadError, setLoadError] = useState<Failure>();
  const canSync =
    !session || session.actor === session.room.host || byId(session.room, session.actor).active;
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState('mina');
  const [index, setIndex] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [target, setTarget] = useState<string>('mina');
  const [showConsent, setShowConsent] = useState(true);
  useEffect(() => {
    if (!demo) return;
    const query = new URLSearchParams(location.search);
    if (query.get('examples') === '1') setSheet('examples');
    const key = query.get('table');
    if (key === 'friday') setSample(fridayRoom());
    if (key && /^\d{1,3}$/.test(key) && Number(key) < 256) setSample(exampleRoom(Number(key)));
  }, [demo]);
  const latest = useRef<Session | undefined>(undefined);
  const working = useRef(false);
  const room = session?.room ?? sample;
  const friday = demo && room.name === FRIDAY_CLUB;
  const clubName = demo ? lang.t(room.name, friday ? '周五读书会' : '周日读书会') : room.name;
  const actor = session?.actor ?? sample.host;
  const host = actor === room.host;
  const active = activeReaders(room);
  const me = byId(room, actor);
  const subject = (demo ? active.find((r) => r.id === selected) : me) ?? active[0] ?? me;
  const mine = loopOf(room, actor);
  const group =
    room.loops.find((g) => g.id === index) ??
    mine ??
    room.loops.find((g) => g.phase === 'draft') ??
    room.loops[0];
  const perspective = demo
    ? ((group?.order.includes(subject.id) ? subject.id : group?.order[0]) ?? subject.id)
    : actor;
  const personal =
    !!group &&
    group.order.includes(perspective) &&
    showConsent &&
    ['asking', 'ready', 'passing', 'paused'].includes(group.phase);

  const accept = useCallback((newSession: Session) => {
    if (latest.current && newSession.revision < latest.current.revision) return;
    if (
      latest.current &&
      latest.current.room.stage === 'plan' &&
      latest.current.room.serial !== newSession.room.serial
    ) {
      setSheet(null);
      setShowConsent(true);
      const own = loopOf(newSession.room, newSession.actor);
      if (newSession.actor !== newSession.room.host && own) setIndex(own.id);
    }
    if (latest.current?.room.stage !== newSession.room.stage) {
      setIndex(null);
      setSheet(null);
      setShowConsent(true);
    }
    if (
      newSession.actor !== newSession.room.host &&
      !byId(newSession.room, newSession.actor).active
    )
      setSheet(null);
    latest.current = newSession;
    setSession(newSession);
    setInvite(undefined);
    setLoadError(undefined);
    setOffline(false);
  }, []);
  const refresh = useCallback(async () => {
    if (!code || working.current) return;
    try {
      const data = await request('/' + code, undefined, latest.current?.revision);
      if (!navigator.onLine) {
        setOffline(true);
        return;
      }
      setOffline(false);
      setLoadError(undefined);
      if (!data || working.current) return;
      if ('actor' in data) accept(data);
      else if (!latest.current) setInvite(data);
      else setLoadError('expired');
    } catch (e) {
      const issue = e instanceof RuleError ? e.code : 'unavailable';
      setOffline(true);
      if (!latest.current || issue === 'missing') setLoadError(issue);
    }
  }, [code, accept]);
  useEffect(() => {
    if (!code || !canSync) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function sync() {
      if (!live) return;
      if (!document.hidden) await refresh();
      if (live) timer = setTimeout(sync, latest.current ? 2800 : 8000);
    }
    void sync();
    function wake() {
      if (!document.hidden) void refresh();
    }
    document.addEventListener('visibilitychange', wake);
    function disconnected() {
      setOffline(true);
    }
    window.addEventListener('online', wake);
    window.addEventListener('offline', disconnected);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', disconnected);
    };
  }, [code, refresh, canSync]);

  function open(next: Sheet, id?: string) {
    setError('');
    setSheet(next);
    if (id) setTarget(id);
  }
  function focusLoop(id: number) {
    setIndex(id);
    setShowConsent(true);
  }
  function tryTable(key?: number | 'friday') {
    if (!demo) return;
    const next = new URL(location.href);
    next.searchParams.delete('examples');
    if (key === undefined) next.searchParams.delete('table');
    else next.searchParams.set('table', String(key));
    // Some file viewers prohibit updating the URL of a local document.
    if (next.href !== location.href && location.protocol !== 'file:')
      history.replaceState(null, '', next);
    setSample(key === undefined ? demoRoom() : key === 'friday' ? fridayRoom() : exampleRoom(key));
    setSelected('mina');
    focusLoop(1);
    open(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function reset() {
    tryTable(friday ? 'friday' : undefined);
  }
  async function send(command: Command, as?: string) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      if (demo) {
        const who = as ?? (['confirm', 'receive'].includes(command.type) ? perspective : actor);
        let next = transition(room, who, command);
        if (command.type === 'ask' || command.type === 'start') {
          const targetGroup = next.loops.find((g) => g.id === command.loop)!;
          for (const id of targetGroup.order.filter((id) => id !== perspective)) {
            next = transition(next, id, {
              type: command.type === 'ask' ? 'confirm' : 'receive',
              loop: targetGroup.id,
            });
          }
          setSelected(perspective);
        }
        if (command.type === 'book')
          next.readers.forEach((r) => {
            r.ready = true;
          });
        if (command.type === 'reopen') {
          next.readers.forEach((r) => {
            r.ready = true;
          });
          setSelected(next.readers.find((r) => r.active)?.id ?? 'mina');
        }
        if (command.type === 'match' || command.type === 'reopen') setIndex(null);
        if (command.type === 'leave' && next.change) setIndex(next.change.affected[0] ?? null);
        setSample(next);
      } else {
        if (command.type === 'picks' && session) {
          setSession({ ...session, room: transition(room, actor, command) });
        }
        const data = await request('/' + code, { command, revision: session?.revision });
        if (!data || !('actor' in data)) throw new RuleError('expired');
        accept(data);
      }
      if (!['picks', 'book'].includes(command.type)) {
        setShowConsent(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      setSheet(null);
      return true;
    } catch (e) {
      if (!demo && latest.current) setSession(latest.current);
      if (!demo && !(e instanceof RuleError)) setOffline(true);
      setError(message(e, lang.t));
      if (e instanceof RuleError && e.code === 'stale') {
        working.current = false;
        await refresh();
      }
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return {
    ...lang,
    demo,
    friday,
    clubName,
    code,
    actor,
    host,
    room,
    session,
    invite,
    me,
    active,
    subject,
    group,
    personal,
    perspective,
    mine,
    sheet,
    open,
    target,
    focusLoop,
    setShowConsent,
    setSelected,
    send,
    reset,
    tryTable,
    busy,
    error,
    setError,
    offline,
    refresh,
    loadError,
    accept,
  };
}
export type DeskState = ReturnType<typeof useClub>;
export const Club = createContext<DeskState | null>(null);
export function useDesk(): DeskState {
  const state = useContext(Club);
  if (!state) throw new Error('Missing club provider');
  return state;
}
export type { Reader, Loop, Room };
