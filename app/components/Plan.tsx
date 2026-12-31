import {
  ArrowLeftRight,
  Check,
  CheckCheck,
  Pause,
  RotateCcw,
  Undo2,
  UsersRound,
} from 'lucide-react';
import { byId, stats, type Loop } from '@/lib/room';
import { handoff } from '@/lib/matching';
import { portable } from '@/lib/edition';
import { useDesk } from './desk-state';
import Book from './Book';
import { Button, Eyebrow, Note } from './UI';

function Round() {
  const { room, t } = useDesk();
  return (
    <Eyebrow>
      {t('Round ' + String(room.round).padStart(2, '0'), '第 ' + room.round + ' 轮')}
    </Eyebrow>
  );
}

export function Stats() {
  const { room, t } = useDesk();
  const { matched, confirmed, received, direct } = stats(room);
  return (
    <dl className="facts">
      <div>
        <dt>{t('Readers in pairs only', '只允许两人互换时')}</dt>
        <dd>{direct * 2}</dd>
      </div>
      <div>
        <dt>{t('Readers matched', '匹配人数')}</dt>
        <dd>{matched}</dd>
      </div>
      <div>
        <dt>{t('Offer confirmed', '已同意人数')}</dt>
        <dd>{confirmed}</dd>
      </div>
      <div>
        <dt>{t('Book received', '已收书人数')}</dt>
        <dd>{received}</dd>
      </div>
    </dl>
  );
}

function NoPlan() {
  const { room, demo, t, send, open, host, active } = useDesk();
  const left = room.change && byId(room, room.change.left);
  const alternate = demo && active.find((reader) => reader.id === 'eli');
  return (
    <div className="panel-body">
      <Round />
      <h1>
        {left
          ? t(left.name + ' left.', left.name + ' 已退出。')
          : t('No swap yet.', '暂时没有合适的交换。')}
        {left && (
          <>
            <br />
            {t('No new loop.', '没有新组合。')}
          </>
        )}
      </h1>
      <p className="lead">
        {t(
          'No group of two to four can exchange books from these picks. Each reader keeps their own book.',
          '依照当前心愿，无法组成 2 至 4 人的交换。大家保留原书。',
        )}
      </p>
      {demo &&
      left?.id === 'jun' &&
      byId(room, 'mina').active &&
      alternate &&
      !byId(room, 'mina').wishes.includes(alternate.id) ? (
        <Note>
          <strong>
            {t(
              byId(room, 'mina').name + ' didn’t pick ' + alternate.title + '.',
              byId(room, 'mina').name + ' 没有选《' + alternate.title + '》。',
            )}
          </strong>
          <small>{t('Nobody has to accept a substitute.', '无需接受自己没有选过的书。')}</small>
        </Note>
      ) : (
        <Note>
          <strong>{t('No books should move.', '请保留手中的书。')}</strong>
          <small>
            {t(
              'Invite more readers or revisit the wishlists.',
              '可以邀请更多读者，或重新填写心愿单。',
            )}
          </small>
        </Note>
      )}
      {host && active.length > 0 && (
        <Button onClick={() => (demo ? void send({ type: 'reopen' }) : open('reopen'))}>
          {t('Reopen wishlists', '重新选书')}
        </Button>
      )}
      <div className="panel-links">
        {demo ? (
          <Reset />
        ) : (
          <button className="text-link" onClick={() => open('club')}>
            {t('Club menu', '活动菜单')}
          </button>
        )}
      </div>
    </div>
  );
}
function Reset() {
  const { reset, t } = useDesk();
  return (
    <button className="text-link" onClick={reset}>
      <RotateCcw />
      {t('Reset demo', '重置演示')}
    </button>
  );
}
function Dropout({ group }: { group: Loop }) {
  const { room, send, t } = useDesk();
  const id = group.order.includes('jun') ? 'jun' : group.order[group.order.length - 1];
  return (
    <button
      className="text-link"
      title={t('Remove ' + byId(room, id).name, '模拟 ' + byId(room, id).name + ' 退出')}
      onClick={() => void send({ type: 'leave', id, loop: group.id })}
    >
      <Undo2 />
      {t('Simulate a dropout', '模拟有人退出')}
    </button>
  );
}

function Completion({ group }: { group: Loop }) {
  const { room, demo, t, open, focusLoop } = useDesk();
  const other = room.loops.find((g) => !['done', 'closed'].includes(g.phase));
  const finished = group.phase === 'done';
  return (
    <div className="panel-body summary">
      <Round />
      <h1>
        {finished
          ? t('Books in new hands.', '书已交到新主人手中。')
          : t('Loop closed.', '本组已结束。')}
      </h1>
      <p className="lead">
        {finished
          ? demo
            ? t(
                'Each simulated reader confirmed their own receipt.',
                '每位模拟读者都分别确认了收书。',
              )
            : t('Everyone in this loop has marked their book received.', '本组每个人都已确认收书。')
          : t(
              'Only the receipts recorded before the pause count. Check any remaining books in person.',
              '仅统计暂停前已记录的收书。请在现场核对剩下的书。',
            )}
      </p>
      <Stats />
      {other ? (
        <Button onClick={() => focusLoop(other.id)}>{t('View next loop', '查看下一组')}</Button>
      ) : portable ? (
        <Button onClick={() => open('examples')}>{t('Try another example', '试试其他示例')}</Button>
      ) : (
        <Button onClick={() => open('create')}>
          {t(
            demo ? 'Start your own club' : 'Host another swap',
            demo ? '创建自己的读书会' : '再办一场换书会',
          )}
        </Button>
      )}
      <div className="panel-links">
        {demo && <Reset />}
        <button className="text-link" onClick={() => open('results')}>
          {t('View receipts', '查看收书记录')}
        </button>
      </div>
    </div>
  );
}

function Draft({ group }: { group: Loop }) {
  const { t, room, demo, host, send, active, open, offline, me } = useDesk();
  const { matched, direct, waiting } = stats(room);
  const change = room.change?.affected.includes(group.id) ? room.change : null;
  const newReaders = change?.added.map((id) => byId(room, id).name) ?? [];
  const staying = change?.staying.map((id) => byId(room, id).name) ?? [];
  const size = group.order.length;
  const word = t(['', '', 'Two', 'Three', 'Four'][size], ['', '', '两', '三', '四'][size]);
  const left = change && byId(room, change.left);
  const standby = waiting[0];
  const waitingForMe = !host && !group.order.includes(me.id);
  const inLoop = group.order.includes(me.id);
  return (
    <div className="panel-body offer">
      <Round />
      <h1>
        {left ? (
          <>
            {t(left.name + ' left.', left.name + ' 已退出。')}
            <br />
            {newReaders.length === 1
              ? t(newReaders[0] + ' fits.', newReaders[0] + ' 能补位。')
              : t('A new loop.', '新组合可行。')}
          </>
        ) : (
          <>
            {t(word + ' books.', word + '本书，')}
            <br />
            {size === 2 ? t('One swap.', '直接互换。') : t('One loop.', '一圈传递。')}
          </>
        )}
      </h1>
      <p className="lead">
        {left
          ? t('Everyone in this loop gets a book they chose.', '组内每个人都能拿到自己选过的书。')
          : direct === 0
            ? t('No two readers can swap directly.', '没有两位读者能直接互换。')
            : t(
                'Each reader gives one book and gets one they chose.',
                '每人交出一本，收到自己选过的一本。',
              )}
      </p>
      <dl className="facts">
        {change && newReaders.length && staying.length ? (
          <>
            <div>
              <dt>{t('Still in the loop', '仍在组内')}</dt>
              <dd>{staying.join(t(', ', '、'))}</dd>
            </div>
            <div>
              <dt>{t(newReaders.length > 1 ? 'New readers' : 'New reader', '新加入')}</dt>
              <dd>{newReaders.join(t(', ', '、'))}</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>{t('Direct swaps', '可直接互换')}</dt>
              <dd className="ink">{direct}</dd>
            </div>
            <div>
              <dt>{t('Readers matched', '匹配人数')}</dt>
              <dd>{t(matched + ' of ' + active.length, matched + ' / ' + active.length)}</dd>
            </div>
          </>
        )}
      </dl>
      {change ? (
        <Note>
          <strong>{t('New confirmations needed', '需要重新确认')}</strong>
          <small>{t('0 of ' + size + ' confirmed', '已确认 0 / ' + size + ' 人')}</small>
        </Note>
      ) : waiting.length === 1 ? (
        <Note>
          <strong>{t(standby.name + ' is waiting', standby.name + ' 正在候补')}</strong>
          <small>
            <em>{standby.title}</em>
          </small>
        </Note>
      ) : waiting.length > 1 ? (
        <Note>
          <strong>
            {t(waiting.length + ' readers waiting', waiting.length + ' 位读者在候补')}
          </strong>
          <small>{waiting.map((r) => r.name).join(t(', ', '、'))}</small>
        </Note>
      ) : (
        <Note green icon={<CheckCheck />}>
          <strong>{t('Everyone has a match.', '所有人都匹配上了。')}</strong>
          <small>{t('Wait for consent before passing books.', '同意后再交书。')}</small>
        </Note>
      )}
      {host ? (
        <Button onClick={() => void send({ type: 'ask', loop: group.id })} disabled={offline}>
          {change
            ? t('Send revised offer', '发出新方案')
            : t(
                size === 2
                  ? 'Ask both to confirm'
                  : 'Ask all ' + word.toLowerCase() + ' to confirm',
                '请' + word + '人确认',
              )}
        </Button>
      ) : (
        <p className="inline-info">
          {waitingForMe
            ? t('You can keep your book while you wait.', '候补时请保留自己的书。')
            : t('Wait for the host to send this offer.', '请等待主持人发出方案。')}
        </p>
      )}
      <div className="panel-links">
        {demo && !change ? (
          <Dropout group={group} />
        ) : demo ? (
          <Reset />
        ) : host ? (
          <button onClick={() => open('roster')} className="text-link">
            {t('Manage readers', '管理读者')}
          </button>
        ) : inLoop ? (
          <button onClick={() => open('leave', me.id)} className="text-link">
            {t('Sit this one out', '这次不换')}
          </button>
        ) : null}
        <button className="text-link" onClick={() => open('why')}>
          {t('Why this loop?', '为何这样配？')}
        </button>
      </div>
    </div>
  );
}

function Progress({ group }: { group: Loop }) {
  const { room, host, t, open, offline, send, personal, perspective, setShowConsent, demo } =
    useDesk();
  const count = group.order.length;
  const approved = group.confirmed.includes(perspective);
  const received = group.received.includes(perspective);
  const mine = group.order.includes(perspective);
  const giving = group.phase === 'passing';
  const paused = group.phase === 'paused';
  const ready = group.phase === 'ready';
  const complete = giving || paused ? group.received : group.confirmed;
  const subset = group.order
    .filter((id) => !complete.includes(id))
    .map((id) => byId(room, id).name);
  const revised = room.change?.affected.includes(group.id);
  const status = t(
    complete.length + ' of ' + count + (giving ? ' received' : ' confirmed'),
    complete.length + ' / ' + count + (giving ? ' 人已收书' : ' 人已确认'),
  );
  return (
    <>
      <Note
        icon={paused ? <Pause /> : ready ? <CheckCheck /> : <UsersRound />}
        green={ready || giving}
      >
        <strong>{paused ? t('Handoff on hold', '交接暂停') : status}</strong>
        <small>
          {paused
            ? t(
                'Keep all books in place. Ask the host to check each copy.',
                '请保留手中的书，由主持人逐本核对。',
              )
            : ready
              ? t('Wait for the host to start the handoff.', '等主持人开始交接。')
              : giving
                ? t('Mark received only once the book is in your hands.', '书到手后再点确认。')
                : t('Keep your book until everyone agrees.', '请等所有人都同意后再交书。')}
        </small>
      </Note>
      {paused ? (
        host ? (
          <>
            <Button disabled={offline} onClick={() => open('resume')}>
              {t('Check and resume', '核对后继续')}
            </Button>
            <div className="panel-links">
              <button className="text-link" onClick={() => open('close')}>
                {t('Close with existing receipts', '保留现有记录并结束')}
              </button>
            </div>
          </>
        ) : (
          <p className="inline-info">
            {t('The host will review this handoff.', '请等待主持人核对交接。')}
          </p>
        )
      ) : !personal && mine ? (
        <Button onClick={() => setShowConsent(true)}>{t('View my handoff', '查看我的交接')}</Button>
      ) : ready ? (
        host ? (
          <Button
            disabled={offline}
            onClick={() => (demo ? void send({ type: 'start', loop: group.id }) : open('start'))}
          >
            {t('Start the handoff', '开始交书')}
          </Button>
        ) : (
          <p className="inline-info">
            {t('All agreed. Hold your book for now.', '全员同意，暂时请保留手里的书。')}
          </p>
        )
      ) : giving && mine && !received ? (
        <Button disabled={offline} onClick={() => void send({ type: 'receive', loop: group.id })}>
          {t('I received my book', '我已收到这本书')}
        </Button>
      ) : !giving && mine && !approved ? (
        <Button disabled={offline} onClick={() => void send({ type: 'confirm', loop: group.id })}>
          {revised ? t('Accept new swap', '同意新方案') : t('Accept this swap', '同意换书')}
        </Button>
      ) : (
        <p className="inline-info" aria-live="polite">
          {subset.length
            ? t('Waiting for ' + subset.join(', '), '正在等待 ' + subset.join('、'))
            : t('Wait for the host.', '请等待主持人。')}
        </p>
      )}
      {!paused && (
        <div className="panel-links">
          {giving && (mine || host) && (
            <button
              className="text-link"
              onClick={() => void send({ type: 'pause', loop: group.id })}
            >
              <Pause />
              {t('Pause handoff', '暂停交接')}
            </button>
          )}
          {!giving && mine && (
            <button className="text-link" onClick={() => open('leave', perspective)}>
              {t('Sit this one out', '这次不换了')}
            </button>
          )}
          {demo && !giving && !revised && <Dropout group={group} />}
          {!demo && host && !giving && !mine && (
            <button className="text-link" onClick={() => open('roster')}>
              {t('Manage readers', '管理读者')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Consent({ group }: { group: Loop }) {
  const { room, t, personal, perspective, demo, setShowConsent } = useDesk();
  const p = byId(room, perspective);
  const pair = personal ? handoff(group.order, perspective) : null;
  const to = pair ? byId(room, pair.giveTo) : null;
  const from = pair ? byId(room, pair.takeFrom) : null;
  const change = room.change?.affected.includes(group.id) ? room.change : null;
  const ready = group.phase === 'ready',
    giving = group.phase === 'passing',
    paused = group.phase === 'paused';
  const responded = group.confirmed.includes(p.id);
  return (
    <div className="panel-body consent">
      <Round />
      <h1>
        {paused
          ? t('Check the books.', '先核对书。')
          : ready
            ? t('Everyone agreed.', '全员已同意。')
            : giving
              ? t('Pass the books.', '现在可以交书。')
              : personal && responded
                ? t('You’re in.', '你已同意。')
                : change
                  ? t('The swap changed.', '换书方案变了')
                  : personal
                    ? t('Is this a yes?', '你愿意换吗？')
                    : t('Waiting for replies.', '等待大家回复。')}
      </h1>
      {personal && to && from ? (
        <>
          <p className="lead">
            {paused
              ? t('No automatic rematch after handoffs start.', '交接开始后不会自动重排。')
              : giving
                ? t(
                    'Give ' + p.title + ' to ' + to.name + '.',
                    '请把《' + p.title + '》交给 ' + to.name + '。',
                  )
                : ready
                  ? t('Everyone in your loop has confirmed.', '组内每个人都确认了这次交换。')
                  : change && change.added.length === 1
                    ? t(
                        byId(room, change.left).name +
                          ' left. ' +
                          byId(room, change.added[0]).name +
                          ' can join.',
                        byId(room, change.left).name +
                          ' 已退出，' +
                          byId(room, change.added[0]).name +
                          ' 可以补位。',
                      )
                    : t('Check the two books before you agree.', '请先核对这两本书。')}
          </p>
          <div className="handoff">
            <div>
              <span>{t('You bring', '你带来的书')}</span>
              <Book reader={p} />
              <strong>{t('To ' + to.name, '交给 ' + to.name)}</strong>
            </div>
            <ArrowLeftRight className="exchange-glyph" aria-hidden="true" />
            <div>
              <span>{t('You get', '你将收到的书')}</span>
              <Book reader={from} />
              <strong>{t('From ' + from.name, '来自 ' + from.name)}</strong>
            </div>
          </div>
          <p className="wish-confirm">
            <Check aria-hidden="true" />
            {t(from.title + ' is on your list.', '《' + from.title + '》在你的心愿单中')}
          </p>
        </>
      ) : (
        <p className="lead">
          {t('Each reader answers for their own book.', '每位读者只能为自己确认。')}
        </p>
      )}
      <Progress group={group} />
      {demo && personal && (
        <p className="fineprint">
          {t(
            'Demo · You’re ' + p.name + '. Other readers are simulated.',
            '演示中你是 ' + p.name + '，其余读者由系统模拟。',
          )}
        </p>
      )}
      {!demo && personal && (
        <button className="small-action" onClick={() => setShowConsent(false)}>
          {t('See group handoffs', '查看全组交接')}
        </button>
      )}
    </div>
  );
}
function Waiting() {
  const { t, room, me, open } = useDesk();
  const finished = room.loops.every((g) => ['done', 'closed'].includes(g.phase));
  return (
    <div className="panel-body summary">
      <Round />
      <h1>
        {finished ? t('Keep your book.', '保留你的书。') : t('You’re on standby.', '你正在候补。')}
      </h1>
      <p className="lead">
        {finished
          ? t('This round ended without a match for you.', '本轮已结束，暂时没有适合你的方案。')
          : t(
              'Keep ' +
                me.title +
                ' with you. If an offer changes, you may get a new invitation on this screen.',
              '请保留《' + me.title + '》。如有读者退出，新的方案可能会出现在这里。',
            )}
      </p>
      <Stats />
      <Button onClick={() => open('results')}>{t('View the round', '查看本轮详情')}</Button>
      {!finished && (
        <div className="panel-links">
          <button className="text-link" onClick={() => open('leave', me.id)}>
            {t('Leave the waitlist', '退出候补')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Plan() {
  const { group, demo, host, mine } = useDesk();
  if (!group) return <NoPlan />;
  if (!demo && !host && !mine) return <Waiting />;
  if (group.phase === 'draft') return <Draft group={group} />;
  if (group.phase === 'done' || group.phase === 'closed') return <Completion group={group} />;
  return <Consent group={group} />;
}
