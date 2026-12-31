'use client';

import { useEffect, useRef } from 'react';
import Board from './Board';
import { Picks } from './Picks';
import Plan from './Plan';
import { Alert, Header } from './UI';
import { Club, useClub } from './desk-state';
import { Dialogs, Welcome } from './Dialogs';
import { Knot } from './Book';

export default function Desk({ code }: { code?: string }) {
  const state = useClub(code);
  const { session, demo, t, room, group, personal, sheet, open, me, host } = state;
  const panel = useRef<HTMLElement>(null);
  const loading = !demo && (!session || state.loadError);
  const left = !demo && !host && !me.active;
  const phase =
    room.stage === 'picks'
      ? 'picks'
      : (group?.id ?? 0) +
        '-' +
        (group?.phase ?? 'empty') +
        (personal ? '-self' : '') +
        '-' +
        room.round;
  const oldPhase = useRef(phase);
  useEffect(() => {
    if (phase === oldPhase.current) return;
    oldPhase.current = phase;
    if (!sheet) {
      panel.current?.scrollTo({ top: 0, behavior: 'instant' });
      panel.current?.focus({ preventScroll: true });
    }
  }, [phase, sheet]);
  useEffect(() => {
    if (code && session && new URLSearchParams(location.search).has('invite')) {
      open('invite');
      history.replaceState(null, '', location.pathname);
    }
  }, [code, session]);
  return (
    <Club.Provider value={state}>
      <div
        className={
          'app ' +
          (personal ? 'personal ' : '') +
          (demo ? 'demo' : 'live') +
          (state.zh ? ' chinese' : '')
        }
      >
        <a href="#details" className="skip">
          {t('Skip to details', '跳到操作区')}
        </a>
        <Header />
        {loading ? (
          <Welcome />
        ) : left ? (
          <main className="welcome" id="details">
            <div className="card form-stack">
              <Knot className="large-knot" />
              <h1>{t('You’re sitting this one out.', '这次你不参与交换。')}</h1>
              <p>{t('Keep your book. No further action is needed.', '请保留自己的书。')}</p>
              <a className="primary" href="/">
                {t('Back to the demo', '返回演示')}
              </a>
            </div>
          </main>
        ) : (
          <main className="workspace">
            <Board />
            <section
              id="details"
              className="panel"
              ref={panel}
              tabIndex={-1}
              aria-label={t('Swap details', '换书详情')}
            >
              {!sheet && <Alert />}
              <div key={phase} className="panel-scene">
                {room.stage === 'picks' ? <Picks /> : <Plan />}
              </div>
            </section>
          </main>
        )}
        {sheet && !left && <Dialogs />}
      </div>
    </Club.Provider>
  );
}
