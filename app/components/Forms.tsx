import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, UsersRound, Printer } from 'lucide-react';
import { byId, RuleError } from '@/lib/room';
import { normalizedCode, printedCode } from '@/lib/protocol';
import { useDesk, message, request } from './desk-state';
import { Button, Eyebrow } from './UI';
import Book, { Brand } from './Book';

export function Input({
  label,
  placeholder,
  value,
  onChange,
  max = 20,
  autoFocus = false,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  max?: number;
  autoFocus?: boolean;
}) {
  return (
    <label className="input-wrap">
      <span>{label}</span>
      <input
        type="text"
        autoComplete="off"
        spellCheck="false"
        required
        maxLength={max}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
    </label>
  );
}

export function Create({ join = false }: { join?: boolean }) {
  const { t, code, invite, accept, open, zh } = useDesk();
  const [club, setClub] = useState(''),
    [name, setName] = useState(''),
    [title, setTitle] = useState('');
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError('');
    setPending(true);
    try {
      const result = await request(join ? '/' + code : '', {
        club: club.trim() || t('Sunday Book Club', '周日读书会'),
        name,
        title,
        join,
      });
      if (!result || !('actor' in result)) throw new RuleError('unavailable');
      if (join) {
        accept(result);
        setPending(false);
      } else location.assign('/room/' + result.code + '?invite=1' + (zh ? '&lang=zh' : ''));
    } catch (e) {
      setError(message(e, t));
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="form-stack">
      <Eyebrow>{join ? t('You’re invited', '你收到了邀请') : t('Live club', '真实活动')}</Eyebrow>
      <h2>{join ? invite?.name : t('Host a book swap', '发起换书会')}</h2>
      <p>
        {join
          ? t(
              'Bring one book. Choose which others you’d take home.',
              '带来一本书，挑选你愿意带走的书。',
            )
          : t(
              'Start a fresh table for up to 12 readers. You’ll get a link and a QR code to share in person.',
              '开启一场最多 12 人的活动。创建后可分享链接或二维码。',
            )}
      </p>
      {!join && (
        <Input
          label={t('Club name', '活动名')}
          placeholder={t('Sunday Book Club', '周日读书会')}
          value={club}
          max={40}
          onChange={setClub}
          autoFocus
        />
      )}
      <Input
        label={t('Your nickname', '你的昵称')}
        placeholder={t('e.g. Mina', '例如 小叶')}
        value={name}
        onChange={setName}
      />
      <Input
        label={t('Book you’re bringing', '你带来的书')}
        placeholder={t('Book title', '书名')}
        value={title}
        max={64}
        onChange={setTitle}
      />
      <p className="form-hint">
        {t(
          'Readers see nicknames and titles. Your full wishlist stays private. Use this browser to return. The room expires after 24 hours.',
          '读者可见昵称和书名。完整心愿单仅自己可见。请用此浏览器返回，房间创建 24 小时后过期。',
        )}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Button
        disabled={pending || !name.trim() || !title.trim() || (!join && !club.trim())}
        type="submit"
      >
        {pending
          ? t('Connecting…', '连接中…')
          : join
            ? t('Join this club', '加入读书会')
            : t('Create & invite', '创建并邀请')}
      </Button>
      {!join && (
        <button type="button" className="text-link" onClick={() => open('join')}>
          {t('I have an invite code', '我有邀请码')}
        </button>
      )}
    </form>
  );
}
export function Join() {
  const { t, zh } = useDesk();
  const [entry, setEntry] = useState('');
  const code = normalizedCode(entry);
  return (
    <form
      className="form-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (code) location.assign('/room/' + code + (zh ? '?lang=zh' : ''));
      }}
    >
      <Eyebrow>{t('Invitation', '加入活动')}</Eyebrow>
      <h2>{t('Join a club', '加入读书会')}</h2>
      <p>
        {t(
          'Ask the host for the 12-character code or paste their ShelfKnot link here.',
          '向主持人获取 12 位邀请码，或粘贴 ShelfKnot 活动链接。',
        )}
      </p>
      <Input
        label={t('Code or invitation link', '邀请码或链接')}
        value={entry}
        onChange={setEntry}
        max={400}
        placeholder="XXXX XXXX XXXX"
        autoFocus
      />
      <Button type="submit" disabled={!code}>
        {t('Find my club', '查找活动')}
      </Button>
    </form>
  );
}

export function Invite() {
  const { t, code, room, open, zh, active, session } = useDesk();
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const url = location.origin + '/room/' + code + (zh ? '?lang=zh' : '');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const expires = session
    ? new Date(session.expires).toLocaleString(zh ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      })
    : '';
  const printCard = (
    <article className="table-card">
      <Brand />
      <div className="table-card-line" />
      <h2>{room.name}</h2>
      <p>{t('Bring one book. Scan to join.', '每人带一本书，扫码加入。')}</p>
      <QRCodeSVG
        value={url}
        size={212}
        level="M"
        marginSize={4}
        fgColor="#06341f"
        title={t('Join this room', '加入本场')}
      />
      <strong className="table-code">{printedCode(code!)}</strong>
      <small>{url}</small>
      <ol>
        <li>
          {t(
            'Pick only books you would take home. You can choose none.',
            '只勾选愿意带走的书。也可以一本都不选。',
          )}
        </li>
        <li>
          {t(
            'Wait for everyone to agree and the host to start.',
            '请等全组同意、主持人宣布开始后再交书。',
          )}
        </li>
        <li>
          {t(
            'Follow the arrows. Mark your book received once it is in your hands.',
            '按箭头传递，拿到书后亲自确认收书。',
          )}
        </li>
      </ol>
      {local && (
        <small>
          {t(
            'Local preview. This link only works on the host computer.',
            '本机预览，链接仅在主持人的电脑上有效。',
          )}
        </small>
      )}
      <footer>
        {t('Private invitation · Expires ', '仅限受邀读者 · 过期时间 ')}
        {expires}
      </footer>
    </article>
  );
  return (
    <>
      {printCard}
      <div className="form-stack invite-sheet">
        <Eyebrow>{t('Invite readers', '邀请读者')}</Eyebrow>
        <h2>{room.name}</h2>
        <p>
          {t(
            'Scan to join on a different phone, or enter this code in the club menu.',
            '用另一部手机扫描加入，也可在活动菜单中输入邀请码。',
          )}
        </p>
        <div className="qr-wrap">
          <QRCodeSVG
            value={url}
            size={176}
            level="M"
            marginSize={3}
            fgColor="#07331c"
            title={t('Scan to join this room', '扫码加入本场')}
          />
        </div>
        <strong className="big-code">{printedCode(code!)}</strong>
        {manual ? (
          <input
            className="copy-url"
            aria-label={t('Invitation link', '邀请链接')}
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            autoFocus
          />
        ) : (
          <Button onClick={() => void copy()} arrow={false}>
            {copied ? <Check /> : <Copy />}
            {copied ? t('Link copied', '已复制链接') : t('Copy invite link', '复制邀请链接')}
          </Button>
        )}
        <p className="form-hint">
          {t(
            'Anyone with the link can join until matching starts. Only share it with your club.',
            '匹配开始前，持有链接的人都可以加入。请只发给参加活动的读者。',
          )}
        </p>
        {local && (
          <p className="form-hint">
            {t(
              'Local preview. This address only works on this computer.',
              '本机预览地址仅能在这台电脑上使用。',
            )}
          </p>
        )}
        <div className="invite-actions">
          <button type="button" className="text-link" onClick={() => window.print()}>
            <Printer />
            {t('Print table card', '打印邀请卡')}
          </button>
          <button className="text-link" onClick={() => open(null)}>
            <UsersRound />
            {t('Back to the table', '返回书桌')} · {active.length}/12
          </button>
        </div>
      </div>
    </>
  );
}

export function Edit() {
  const { room, demo, target, send, t, active, setSelected, setError } = useDesk();
  const [id, choose] = useState(target);
  const original = byId(room, id);
  const [name, setName] = useState(original.name),
    [title, setTitle] = useState(original.title);
  const changed = title.trim() !== original.title;
  function pick(next: string) {
    const r = byId(room, next);
    choose(next);
    setName(r.name);
    setTitle(r.title);
    setError('');
  }
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await send({ type: 'book', name, title, edit: original.edit }, id)) setSelected(id);
      }}
    >
      <Eyebrow>{t('Book list', '书单')}</Eyebrow>
      <h2>{demo ? t('Edit the shelf', '编辑书单') : t('Edit my book', '修改我的书')}</h2>
      {demo && (
        <div className="edit-choices">
          {active.map((r) => (
            <button key={r.id} type="button" aria-pressed={id === r.id} onClick={() => pick(r.id)}>
              <Book reader={r.id === id && title.trim() ? { ...r, title } : r} />
              <span>{r.name}</span>
            </button>
          ))}
        </div>
      )}
      <Input
        label={t('Nickname', '昵称')}
        placeholder={t('Reader', '读者')}
        value={name}
        onChange={setName}
      />
      <Input
        label={t('Book title', '书名')}
        placeholder={t('Book title', '书名')}
        value={title}
        max={64}
        onChange={setTitle}
      />
      <p className="form-hint">
        {changed
          ? t(
              'Replacing this book clears it from all wishlists. Readers can choose the new copy.',
              '更换书籍会把原书从所有心愿单中移除。大家可以重新选择新书。',
            )
          : t(
              'Each copy is tied to its reader, even when titles match.',
              '同名书按带来的读者区分。',
            )}
      </p>
      <Button disabled={!name.trim() || !title.trim()} type="submit">
        {t('Save changes', '保存修改')}
      </Button>
    </form>
  );
}
