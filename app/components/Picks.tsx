import { Check, UsersRound, UserPlus, Pencil, CheckCircle2, Star } from 'lucide-react';
import { solve } from '@/lib/matching';
import { Button, Eyebrow, Note } from './UI';
import { useDesk } from './desk-state';
import type { Reader } from '@/lib/room';

export function Picks() {
  const { room, active, subject, send, demo, friday, t, host, open, busy, offline, me } = useDesk();
  const { name, id, first, wishes, ready } = subject;
  const options = active.filter((r) => r.id !== id);
  // Keep rows still while checking or re-ranking books.
  if (demo && !friday && id === 'mina')
    options.sort(
      (a, b) => ['jun', 'eli', 'theo'].indexOf(a.id) - ['jun', 'eli', 'theo'].indexOf(b.id),
    );
  function save(wants: string[], choice: string | null, done: boolean) {
    void send(
      {
        type: 'picks',
        wishes: wants,
        first: choice,
        ready: done,
        edit: subject.edit,
        roster: room.roster,
      },
      id,
    );
  }
  function toggle(r: Reader) {
    const selected = wishes.includes(r.id);
    const next = selected ? wishes.filter((w) => w !== r.id) : [...wishes, r.id];
    const pick = selected ? (first === r.id ? null : first) : !wishes.length ? r.id : first;
    save(next, pick, demo);
  }
  const direct = demo ? solve(active, 2).matched / 2 : 0;
  const readyCount = active.filter((r) => r.ready).length;
  const all = active.length >= 2 && readyCount === active.length;
  const hostOnly = !demo && !me.active;
  return (
    <div className={'panel-body picks' + (options.length > 4 ? ' long-list' : '')}>
      <Eyebrow>
        {demo
          ? t('Wishlists', '读者心愿')
          : hostOnly
            ? t('Hosting', '主持人')
            : t('Your wishlist', '我的心愿')}
      </Eyebrow>
      <h1 dir="auto">
        {demo
          ? t(name + '’s picks', name + ' 的心愿')
          : hostOnly
            ? t('Your club', '你的读书会')
            : t('Your picks', '我的选择')}
      </h1>
      <p className="lead">
        {demo
          ? t('What would ' + name + ' take home?', name + ' 愿意换回哪几本书？')
          : hostOnly
            ? t('You’re hosting without a book.', '你已退出交换，仍可主持本场。')
            : options.length === 0
              ? t(
                  'One book each. Invite your readers to join the table.',
                  '每人带一本书，邀请大家加入吧。',
                )
              : t(
                  'Choose any books you’d take home, or leave them all unchecked.',
                  '勾选你愿意带走的书，也可以一本都不选。',
                )}
      </p>
      {!hostOnly && options.length > 0 && (
        <div className="wishlist" role="group" aria-label={t('Acceptable books', '愿意收下的书')}>
          {options.map((b) => {
            const checked = wishes.includes(b.id);
            const favorite = first === b.id;
            const label = t(b.title + ' from ' + b.name, b.name + ' 的《' + b.title + '》');
            const showOwner =
              !demo || friday || options.filter((r) => r.title === b.title).length > 1;
            return (
              <div className="wish" key={b.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={label}
                    disabled={busy || offline}
                    onChange={() => toggle(b)}
                  />
                  <span className="box" aria-hidden="true">
                    {checked && <Check strokeWidth={3} />}
                  </span>
                  <span className="wish-title">
                    <span dir="auto">{b.title}</span>
                    {showOwner && (
                      <small>
                        {t('From ', '来自 ')}
                        {b.name}
                      </small>
                    )}
                  </span>
                </label>
                {checked && (
                  <button
                    type="button"
                    className={'rank' + (favorite ? ' favorite' : '')}
                    aria-pressed={favorite}
                    disabled={busy || offline}
                    aria-label={
                      favorite
                        ? t('Remove first pick ' + b.title, '取消首选 ' + b.title)
                        : t(
                            'Also happy with · Make ' + b.title + ' first pick',
                            '也愿意收下 · 将 ' + b.title + ' 设为首选',
                          )
                    }
                    title={
                      favorite
                        ? t('Remove first pick', '取消首选')
                        : t('Make first pick', '设为首选')
                    }
                    onClick={() => save(wishes, favorite ? null : b.id, demo)}
                  >
                    {favorite ? (
                      <>{t('First pick', '首选')}</>
                    ) : (
                      <>
                        <Star size={15} />
                        {t('Also happy with', '也愿意收下')}
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {demo ? (
        <>
          <Note green={direct > 0}>
            <strong aria-live="polite">
              {direct === 0
                ? t('No two readers match.', '没有两位读者能直接互换。')
                : t(
                    direct + ' direct swap' + (direct > 1 ? 's' : '') + ' possible.',
                    direct + ' 组可以直接互换。',
                  )}
            </strong>
          </Note>
          <Button onClick={() => void send({ type: 'match' })} disabled={active.length < 2}>
            {t('Find a group swap', '寻找多人交换')}
          </Button>
          <div className="panel-links">
            <button className="text-link" onClick={() => open('edit', id)}>
              {t('Edit book list', '编辑书单')}
            </button>
          </div>
        </>
      ) : (
        <>
          <Note icon={<UsersRound />} green={all}>
            <strong>
              {t(
                readyCount + ' of ' + active.length + ' ready',
                readyCount + ' / ' + active.length + ' 人已选好',
              )}
            </strong>
            <small>
              {active.length < 2
                ? t('Share the invitation link or QR code.', '分享邀请链接或二维码。')
                : all
                  ? t('The host can find swaps now.', '主持人现在可以开始匹配。')
                  : t('You can still change your picks.', '匹配开始前仍可修改。')}
            </small>
          </Note>
          {active.length < 2 ? (
            <Button onClick={() => open('invite')}>
              <UserPlus />
              {t('Invite readers', '邀请读者')}
            </Button>
          ) : host && all ? (
            <Button disabled={offline} onClick={() => void send({ type: 'match' })}>
              {t('Find a group swap', '寻找多人交换')}
            </Button>
          ) : !ready && !hostOnly ? (
            <Button disabled={offline} onClick={() => save(wishes, first, true)}>
              {wishes.length ? t('I’m ready', '我选好了') : t('Ready with no picks', '这次不选书')}
            </Button>
          ) : (
            <button className="outline wide" onClick={() => open('roster')}>
              <CheckCircle2 />
              {t('View readers', '查看读者')}
            </button>
          )}
          <div className="panel-links">
            {!hostOnly && (
              <button className="text-link" onClick={() => open('edit', me.id)}>
                <Pencil size={15} />
                {t('Edit my book', '修改我的书')}
              </button>
            )}
            <button className="text-link" onClick={() => open('club')}>
              {t('Club menu', '活动菜单')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
