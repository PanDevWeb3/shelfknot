import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  CircleHelp,
  Languages,
  UsersRound,
  X,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { Brand } from './Book';
import { portable } from '@/lib/edition';
import { useDesk } from './desk-state';

export function Button({
  children,
  arrow = true,
  className = '',
  disabled,
  ...other
}: ButtonHTMLAttributes<HTMLButtonElement> & { arrow?: boolean }) {
  const { busy } = useDesk();
  return (
    <button type="button" className={'primary ' + className} disabled={disabled || busy} {...other}>
      <span>{children}</span>
      {arrow && <ArrowRight aria-hidden="true" strokeWidth={2.2} />}
    </button>
  );
}
export function Note({
  children,
  icon,
  green = false,
}: {
  children: ReactNode;
  icon?: ReactNode;
  green?: boolean;
}) {
  return (
    <div className={'note' + (green ? ' success' : '')}>
      <span className="note-icon" aria-hidden="true">
        {icon ?? <Bookmark />}
      </span>
      <div>{children}</div>
    </div>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="eyebrow dot">{children}</div>;
}
export function Alert() {
  const { t, error, setError, offline, refresh } = useDesk();
  return offline || error ? (
    <div className="error" role="alert">
      {offline && <WifiOff />}
      <span>
        {error || t('Connection lost. Wait before passing books.', '连接中断，请暂缓交书。')}
      </span>
      {offline ? (
        <button className="icon" aria-label={t('Retry', '重试')} onClick={() => void refresh()}>
          <RefreshCw />
        </button>
      ) : (
        <button className="icon" aria-label={t('Dismiss', '关闭提示')} onClick={() => setError('')}>
          <X />
        </button>
      )}
    </div>
  ) : null;
}
export function Header() {
  const {
    room,
    active,
    subject,
    demo,
    open,
    t,
    zh,
    toggleLanguage,
    personal,
    code,
    session,
    me,
    host,
  } = useDesk();
  const waiting = code && (!session || (!host && !me.active));
  return (
    <header className="masthead">
      {waiting ? (
        <a className="brand-link" href="/" aria-label={t('ShelfKnot home', 'ShelfKnot 首页')}>
          <Brand />
        </a>
      ) : (
        <button
          className="brand-link"
          onClick={() => open('club')}
          aria-label={t('ShelfKnot menu', 'ShelfKnot 菜单')}
        >
          <Brand />
        </button>
      )}
      {!waiting && (
        <>
          <span className="divider" />
          <button
            className="club-button"
            onClick={() => open('club')}
            aria-label={
              (demo ? t(room.name, '周日读书会') : room.name) + t(' · Club menu', ' · 读书会菜单')
            }
          >
            <span dir="auto">{demo ? t(room.name, '周日读书会') : room.name}</span>
            <ChevronDown aria-hidden="true" />
          </button>
          {demo && (
            <button
              className="badge"
              onClick={() => open('about')}
              aria-label={t('Demo instructions', '了解演示')}
            >
              {t('Demo', '演示')}
            </button>
          )}
        </>
      )}
      <div className="head-actions">
        {!waiting && (
          <button
            className="readers-button"
            onClick={() => open('roster')}
            aria-label={
              active.length +
              t(
                active.length === 1 ? ' reader · View readers' : ' readers · View readers',
                ' 位读者 · 查看读者',
              )
            }
          >
            <UsersRound aria-hidden="true" />
            <span>
              {active.length}
              <span className="reader-word">
                {t(active.length === 1 ? ' reader' : ' readers', ' 位读者')}
              </span>
            </span>
          </button>
        )}
        <button
          className="icon question"
          onClick={() => open('about')}
          aria-label={t('How to play', '使用说明')}
        >
          <CircleHelp />
        </button>
        <button
          className="language"
          onClick={toggleLanguage}
          lang={zh ? 'en' : 'zh-CN'}
          aria-label={zh ? 'Switch to English' : '切换为中文'}
        >
          <Languages aria-hidden="true" />
          <span>{zh ? 'EN' : '中文'}</span>
        </button>
        {!waiting && (
          <>
            {portable ? (
              <button className="outline invite" onClick={() => open('examples')}>
                {t('Examples', '示例')}
              </button>
            ) : (
              <button
                className="outline invite"
                onClick={() => open(demo ? 'create' : room.stage === 'picks' ? 'invite' : 'club')}
              >
                {demo
                  ? t('Invite', '邀请')
                  : room.stage === 'picks'
                    ? t('Invite', '邀请')
                    : t('Club', '读书会')}
              </button>
            )}
            {personal && (
              <button className="mobile-profile" onClick={() => open('club')}>
                <span>{[...subject.name][0]}</span>
                {subject.name}
              </button>
            )}
          </>
        )}
      </div>
    </header>
  );
}
