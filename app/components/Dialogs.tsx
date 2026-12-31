import { useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  ChartNoAxesColumn,
  DoorOpen,
  Plus,
  RotateCcw,
  ScanLine,
  UsersRound,
  X,
} from 'lucide-react';
import { byId, loopOf, locked, stats } from '@/lib/room';
import { handoff, solve } from '@/lib/matching';
import { useDesk, errors } from './desk-state';
import Book, { Knot } from './Book';
import { Alert, Button, Eyebrow, Note } from './UI';
import { Create, Edit, Invite, Join } from './Forms';
import { Stats } from './Plan';
import { Examples } from './Examples';
import { portable } from '@/lib/edition';

export function Welcome() {
  const { t, invite, loadError, refresh, open } = useDesk();
  return (
    <main className="welcome" id="details">
      <section className="card">
        {loadError ? (
          <div className="form-stack">
            <Knot className="large-knot" />
            <h1>{t('Can’t open this club', '无法打开活动')}</h1>
            <p>{t(...errors[loadError])}</p>
            <Button onClick={() => (loadError === 'missing' ? open('join') : void refresh())}>
              {loadError === 'missing' ? t('Try another code', '更换邀请码') : t('Retry', '重试')}
            </Button>
            <a href="/" className="text-link">
              {t('Try the demo', '体验演示')}
            </a>
          </div>
        ) : !invite ? (
          <div className="loading" role="status">
            <Knot />
            {t('Opening the club…', '正在打开活动…')}
          </div>
        ) : invite.open ? (
          <Create join />
        ) : (
          <div className="form-stack">
            <Eyebrow>{t('Invitation', '邀请')}</Eyebrow>
            <h2>{invite.name}</h2>
            <p>
              {t(
                'This club is full or already matching. If you joined earlier, open this link in the same browser.',
                '本场已满或正在匹配。如果已加入，请使用原来的浏览器打开链接。',
              )}
            </p>
            <a className="primary" href="/">
              {t('Try the demo', '体验演示')}
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
function MenuItem({
  icon,
  children,
  action,
}: {
  icon: ReactNode;
  children: ReactNode;
  action: () => void;
}) {
  return (
    <button className="menu-item" onClick={action}>
      {icon}
      <span>{children}</span>
      <ChevronRight />
    </button>
  );
}
function ClubMenu() {
  const { t, demo, room, clubName, friday, tryTable, open, active, me, host, reset, session } =
    useDesk();
  const mine = loopOf(room, me.id);
  return (
    <div className="form-stack">
      <Eyebrow>
        {demo ? t('Demo · simulated readers', '演示 · 模拟读者') : t('Live club', '真实活动')}
      </Eyebrow>
      <h2>{clubName}</h2>
      {!demo && (
        <p>
          {me.name} · {host ? t('Host', '主持人') : t('Reader', '读者')}
          {session &&
            ' · ' +
              t('Expires ', '过期时间 ') +
              new Date(session.expires).toLocaleString(t('en-US', 'zh-CN'), {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
        </p>
      )}
      <div className="menu-list">
        {demo && !portable && (
          <MenuItem icon={<Plus />} action={() => open('create')}>
            {t('Host a book swap', '发起换书会')}
          </MenuItem>
        )}
        {!demo && room.stage === 'picks' && (
          <MenuItem icon={<ScanLine />} action={() => open('invite')}>
            {t('Invite readers', '邀请读者')}
          </MenuItem>
        )}
        <MenuItem icon={<UsersRound />} action={() => open('roster')}>
          {t('Readers', '读者')} · {active.length}
        </MenuItem>
        {room.stage === 'plan' && (
          <MenuItem icon={<BookOpen />} action={() => open('results')}>
            {t('Round totals & receipts', '本轮统计与收书记录')}
          </MenuItem>
        )}
        {host && room.stage === 'plan' && !room.loops.some(locked) && (
          <MenuItem icon={<RotateCcw />} action={() => open('reopen')}>
            {t('Reopen wishlists', '重新选书')}
          </MenuItem>
        )}
        {demo && (
          <MenuItem icon={<BookOpen />} action={() => tryTable(friday ? undefined : 'friday')}>
            {friday
              ? t('Try the four-reader swap', '试试四人换书')
              : t('Try the three-reader swap', '试试三人换书')}
          </MenuItem>
        )}
        {demo && (
          <MenuItem icon={<ChartNoAxesColumn />} action={() => open('examples')}>
            {t('Explore 256 examples', '探索 256 种组合')}
          </MenuItem>
        )}
        <MenuItem icon={<CircleHelp />} action={() => open('about')}>
          {t('How ShelfKnot works', '使用说明')}
        </MenuItem>
        {!portable && (
          <MenuItem icon={<ScanLine />} action={() => open('join')}>
            {t('Join with a code', '输入邀请码加入')}
          </MenuItem>
        )}
        {!demo && me.active && (!mine || !locked(mine)) && (
          <MenuItem icon={<DoorOpen />} action={() => open('leave', me.id)}>
            {t('Sit this one out', '退出本次换书')}
          </MenuItem>
        )}
        {demo ? (
          <MenuItem icon={<RotateCcw />} action={reset}>
            {t('Reset the demo', '重置演示')}
          </MenuItem>
        ) : (
          <a href="/" className="menu-item">
            <ArrowUpRight />
            <span>{t('Open the demo', '打开演示')}</span>
            <ChevronRight />
          </a>
        )}
      </div>
    </div>
  );
}

function About() {
  const { t, demo, open, friday } = useDesk();
  return (
    <div className="form-stack about">
      <Eyebrow>{t('How to swap', '换书指南')}</Eyebrow>
      <h2>{t('When two can’t trade, three can.', '两人换不了，三人也能换。')}</h2>
      <ol className="guide">
        <li>
          <strong>{t('One book per reader', '每人带一本书')}</strong>
          <p>
            {t(
              'Meet in person. Mark only the books you’d like. Tap a checked book’s label to set or clear your first pick. Choosing none is fine.',
              '线下见面，只勾选愿意收下的书。点击已选书名旁的标签可设置或取消首选，也可以一本都不选。',
            )}
          </p>
        </li>
        <li>
          <strong>{t('Follow the arrows', '按箭头方向传书')}</strong>
          <p>
            {t(
              'We look for groups of two to four that include as many readers as possible, then favor first picks. Each arrow points to the next owner.',
              '每组 2 至 4 人，先让尽可能多的人换到书，再尽量满足首选。箭头指向书的新主人。',
            )}
          </p>
        </li>
        <li>
          <strong>{t('Agree before giving', '同意后再交接')}</strong>
          <p>
            {t(
              'A changed group requires fresh consent. The host starts each handoff. Once it starts, pause to resolve problems in person. Only the recipient marks a book received.',
              '换人后本组需要重新确认。主持人开始交接后，遇到问题请暂停并现场核对。收到书的人亲自确认。',
            )}
          </p>
        </li>
      </ol>
      {demo && (
        <Note>
          <strong>
            {friday
              ? t('Try the three-reader demo', '体验三人演示')
              : t('Try the four-reader demo', '体验四人演示')}
          </strong>
          <small>
            {t(
              'Select a cover, change a pick or simulate a dropout. Other readers are simulated. Refreshing resets the demo.',
              '点选封面、修改心愿、模拟离场。其他读者由系统模拟，刷新会重置演示。',
            )}
          </small>
        </Note>
      )}
      <Button onClick={() => open(null)}>{t('Back to the books', '返回书桌')}</Button>
      {demo &&
        (portable ? (
          <p className="form-hint">
            {t(
              'Offline edition. This file runs the demo on one device. Live clubs use the hosted app.',
              '离线版仅供单机演示。多人读书会需使用在线网站。',
            )}
          </p>
        ) : (
          <button className="text-link" onClick={() => open('create')}>
            {t('Host a real swap', '发起真实换书会')}
          </button>
        ))}
    </div>
  );
}

function Roster() {
  const { t, room, active, me, demo, host, open, setSelected, focusLoop } = useDesk();
  return (
    <div className="form-stack">
      <Eyebrow>{t('On the table', '本场活动')}</Eyebrow>
      <h2>{t('Readers & books', '读者和书籍')}</h2>
      <div className="roster">
        {room.readers.map((r) => {
          const group = loopOf(room, r.id);
          const label = !r.active
            ? t('Left', '已退出')
            : group
              ? group.received.includes(r.id)
                ? t('Received', '已收书')
                : group.confirmed.includes(r.id)
                  ? t('Confirmed', '已同意')
                  : t('Matched', '已匹配')
              : room.stage === 'plan'
                ? t('Waiting', '候补')
                : demo
                  ? ''
                  : r.ready
                    ? t('Ready', '已选好')
                    : t('Choosing', '选择中');
          return (
            <div className="roster-row" key={r.id}>
              <button
                className="reader-details"
                onClick={() => {
                  if (demo && room.stage === 'picks' && r.active) {
                    setSelected(r.id);
                    open(null);
                  } else if (group) {
                    focusLoop(group.id);
                    open(null);
                  } else open('inspect', r.id);
                }}
              >
                <span className="mini">
                  <Book reader={r} />
                </span>
                <span>
                  <strong>
                    {r.name}
                    {!demo && r.id === me.id ? t(' (you)', '（我）') : ''}
                  </strong>
                  <small>{r.title}</small>
                </span>
              </button>
              <span className="row-status">{label}</span>
              {host &&
                r.active &&
                (!demo || room.stage === 'plan') &&
                (!group || !locked(group)) && (
                  <button
                    className="icon"
                    onClick={() => open('leave', r.id)}
                    aria-label={t('Remove ' + r.name, '移除 ' + r.name)}
                  >
                    <DoorOpen size={18} />
                  </button>
                )}
            </div>
          );
        })}
      </div>
      {!demo && room.stage === 'picks' && active.length < 12 && (
        <Button onClick={() => open('invite')}>{t('Invite readers', '邀请读者')}</Button>
      )}
      <button className="text-link" onClick={() => open(null)}>
        {t('Back to the table', '返回书桌')}
      </button>
    </div>
  );
}

function Why() {
  const { t, room, group, demo, active, open } = useDesk();
  if (!group) return <Roster />;
  const result = demo ? solve(active) : null;
  const size = group.order.length;
  const alternative =
    demo && room.change === null && size === 3 && room.loops.length === 1 && active.length === 4
      ? group.order
          .map((id) => solve(active.filter((r) => r.id !== id)))
          .find((plan) => plan.matched === size)
      : null;
  return (
    <div className="form-stack">
      <Eyebrow>{t('Book handoffs', '书籍交接')}</Eyebrow>
      <h2>{t('Why this loop?', '为何这样配？')}</h2>
      <p>
        {t(
          'Each arrow points from the current owner to someone who picked that exact copy.',
          '箭头从原主人指向愿意收下这一本书的人。',
        )}
      </p>
      <ol className="give-list">
        {group.order.map((id, i) => {
          const r = byId(room, id),
            next = byId(room, group.order[(i + 1) % size]);
          return (
            <li key={id}>
              <span className="mini">
                <Book reader={r} />
              </span>
              <div>
                <strong>
                  {r.name} <ArrowRight /> {next.name}
                </strong>
                <small>{r.title}</small>
              </div>
            </li>
          );
        })}
      </ol>
      <Note green icon={<Check />}>
        <strong>
          {t(
            room.favorites +
              ' first pick' +
              (room.favorites === 1 ? '' : 's') +
              ' across all loops',
            '各组共满足 ' + room.favorites + ' 个首选',
          )}
        </strong>
        <small>
          {alternative && result && alternative.firstPicks < result.firstPicks
            ? t(
                'The alternative with ' +
                  alternative.loops[0].map((id) => byId(room, id).name).join(', ') +
                  ' also matches three, but gives only ' +
                  alternative.firstPicks +
                  ' first picks.',
                '换成 ' +
                  alternative.loops[0].map((id) => byId(room, id).name).join('、') +
                  ' 也能匹配三人，但只满足 ' +
                  alternative.firstPicks +
                  ' 个首选。',
              )
            : t(
                'Most readers matched first, then most first picks. Nobody receives a book outside their list.',
                '先匹配尽可能多的读者，再满足最多首选。不会分配未勾选的书。',
              )}
        </small>
      </Note>
      <p className="form-hint">
        {t(
          'Each group has two to four readers. When someone leaves, other groups stay intact and everyone in a changed loop must agree again.',
          '每组 2 至 4 人。有人离开时只重排相关组与候补，改变的小组需要重新确认。',
        )}
      </p>
      {demo && (
        <button className="text-link" onClick={() => open('examples')}>
          {t('Explore 256 examples', '探索 256 种组合')}
        </button>
      )}
      <Button onClick={() => open(null)}>{t('Back to the swap', '返回方案')}</Button>
    </div>
  );
}
function Inspect() {
  const { t, room, target, open, me, demo } = useDesk();
  const r = byId(room, target);
  const group = loopOf(room, target);
  const hand = group && handoff(group.order, target);
  return (
    <div className="form-stack">
      <Eyebrow>{t('On the table', '本场书籍')}</Eyebrow>
      <h2>{r.title}</h2>
      <div className="inspect">
        <Book reader={r} />
      </div>
      <p>
        {t('Brought by ' + r.name + '.', '由 ' + r.name + ' 带来。')}
        {!r.active
          ? t(' This reader has left.', '该读者已离开。')
          : hand
            ? t(
                ' Goes to ' + byId(room, hand.giveTo).name + ' in this plan.',
                '本方案中交给 ' + byId(room, hand.giveTo).name + '。',
              )
            : room.stage === 'plan'
              ? t(' This reader is waiting.', '正在候补。')
              : ''}
      </p>
      {group ? (
        <Button onClick={() => open('why')}>{t('See the handoffs', '查看交接顺序')}</Button>
      ) : (demo || r.id === me.id) && r.active && room.stage === 'picks' ? (
        <Button onClick={() => open('edit', r.id)}>{t('Edit book', '编辑书籍')}</Button>
      ) : (
        <Button onClick={() => open(null)}>{t('Back to the books', '返回书桌')}</Button>
      )}
    </div>
  );
}
function Results() {
  const { room, t, demo, open, focusLoop } = useDesk();
  const { waiting } = stats(room);
  return (
    <div className="form-stack">
      <Eyebrow>
        {demo ? t('Simulated receipts', '模拟收书记录') : t('Live receipts', '现场收书记录')}
      </Eyebrow>
      <h2>{t('Round totals', '本轮统计')}</h2>
      <Stats />
      <p className="form-hint">
        {t(
          'Pairs only and readers matched use the same active wishlists. A receipt is a separate action after everyone agrees.',
          '两人互换和多人匹配使用相同的在场心愿单。每人同意后，收书还需单独确认。',
        )}
      </p>
      {room.loops.map((g, i) => (
        <button
          className="result-row"
          key={g.id}
          onClick={() => {
            focusLoop(g.id);
            open(null);
          }}
        >
          <strong>
            {t('Loop ' + (i + 1), '第 ' + (i + 1) + ' 组')} <ChevronRight />
          </strong>
          {g.order.map((id) => (
            <span key={id}>
              {byId(room, id).name}
              <small>
                {g.received.includes(id)
                  ? t('Received', '已收书')
                  : g.confirmed.includes(id)
                    ? t('Confirmed only', '仅同意')
                    : t('Proposed', '已提议')}
              </small>
            </span>
          ))}
        </button>
      ))}
      {waiting.length > 0 && (
        <p>
          {t('Waiting · ', '候补 · ')}
          {waiting.map((r) => r.name).join(t(', ', '、'))}
        </p>
      )}
      <button className="text-link" onClick={() => open(null)}>
        {t('Back to the table', '返回书桌')}
      </button>
    </div>
  );
}

function Confirm() {
  const { sheet, t, send, room, group, me, target, open, host, demo } = useDesk();
  const leaving = sheet === 'leave' ? byId(room, target) : me;
  const current = loopOf(room, leaving.id);
  const self = leaving.id === me.id;
  const configs = {
    leave: [
      self
        ? t('Sit this one out?', '这次不换了？')
        : t('Remove ' + leaving.name + '?', '让 ' + leaving.name + ' 退出？'),
      t(
        'This book will leave the table. Any affected offer will be withdrawn. Other loops keep their progress.',
        '这本书将退出活动。相关方案会撤回，其他组的进度保留。',
      ) + (self && host && !demo ? t(' You will still host this club.', '你仍将主持活动。') : ''),
      t('Leave this round', '退出本轮'),
    ],
    reopen: [
      t('Reopen wishlists?', '重新开放心愿单？'),
      t(
        'Current offers and confirmations will be cleared. Everyone keeps their picks and can review them again.',
        '当前方案和确认会清空。心愿保留，大家可以重新选择。',
      ),
      t('Reopen wishlists', '重新选书'),
    ],
    start: [
      t('Ready to pass?', '准备好交接了吗？'),
      t(
        'Check that everyone in this loop is present. Once you start, this group can pause but will no longer rematch.',
        '请先确认本组所有人都在现场。开始后本组可以暂停，但不能再重排。',
      ),
      t('Start passing books', '确认开始交书'),
    ],
    close: [
      t('Close this loop?', '结束本组？'),
      t(
        'Keep existing receipts and end this handoff. Resolve remaining books in person. This cannot be undone.',
        '保留已有收书记录，结束本组交接。请现场处理剩下的书。此操作不可撤销。',
      ),
      t('Close this loop', '结束本组'),
    ],
    resume: [
      t('Everyone accounted for?', '已现场核对所有人和书？'),
      t(
        'Only resume if all copies and readers have been checked. The same handoffs and receipts will stay in place.',
        '请核对每本书和所有读者。恢复后会沿用之前的交接方案与收书记录。',
      ),
      t('Resume handoff', '恢复交接'),
    ],
  };
  const action = sheet as keyof typeof configs;
  const [heading, body, confirm] = configs[action];
  return (
    <div className="form-stack">
      <h2>{heading}</h2>
      <p>{body}</p>
      <Button
        onClick={() => {
          if (action === 'leave')
            void send(
              { type: 'leave', id: target, loop: current?.id ?? null },
              demo ? target : undefined,
            );
          else if (action === 'reopen') void send({ type: 'reopen' });
          else if (group) void send({ type: action, loop: group.id });
        }}
      >
        {confirm}
      </Button>
      <button className="text-link" onClick={() => open(null)}>
        {t('Cancel', '取消')}
      </button>
    </div>
  );
}

export function Dialogs() {
  const { t, sheet, open, error, offline, demo } = useDesk();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      d.close();
      document.body.style.overflow = before;
    };
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [sheet]);
  return (
    <dialog
      aria-label={t('Club options', '活动选项')}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        open(null);
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const rect = ref.current.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            open(null);
        }
      }}
    >
      <button
        className="icon close-button"
        onClick={() => open(null)}
        aria-label={t('Close', '关闭')}
      >
        <X />
      </button>
      {(error || offline) && <Alert />}
      <div key={sheet}>
        {sheet === 'examples' && demo ? (
          <Examples />
        ) : sheet === 'club' ? (
          <ClubMenu />
        ) : sheet === 'about' ? (
          <About />
        ) : sheet === 'create' ? (
          <Create />
        ) : sheet === 'invite' ? (
          <Invite />
        ) : sheet === 'edit' ? (
          <Edit />
        ) : sheet === 'join' ? (
          <Join />
        ) : sheet === 'roster' ? (
          <Roster />
        ) : sheet === 'why' ? (
          <Why />
        ) : sheet === 'inspect' ? (
          <Inspect />
        ) : sheet === 'results' ? (
          <Results />
        ) : (
          <Confirm />
        )}
      </div>
    </dialog>
  );
}
