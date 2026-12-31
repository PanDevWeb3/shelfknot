import { Check, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { useId, useState, type CSSProperties } from 'react';
import { byId, type Reader } from '@/lib/room';
import { handoff } from '@/lib/matching';
import Book, { Knot } from './Book';
import { useDesk } from './desk-state';

type Place = [number, number, number];
const loopPlaces: Record<number, Place[]> = {
  2: [
    [238, 222, 279],
    [762, 222, 279],
  ],
  3: [
    [500, 43, 247],
    [775, 463, 247],
    [225, 463, 247],
  ],
  4: [
    [255, 52, 228],
    [745, 52, 228],
    [745, 480, 228],
    [255, 480, 228],
  ],
};
const paths: Record<number, string[]> = {
  2: ['M405 311 Q500 257 595 311', 'M595 518 Q500 572 405 518'],
  3: ['M646 216 Q751 266 773 436', 'M630 743 Q500 821 370 743', 'M225 437 Q230 283 354 215'],
  4: [
    'M395 197 Q500 144 605 197',
    'M879 310 Q949 424 879 537',
    'M605 670 Q500 723 395 670',
    'M121 537 Q51 424 121 310',
  ],
};
function shelfPlace(total: number, index: number): Place {
  if (total === 1) return [500, 160, 356];
  if (total === 2)
    return [
      [260, 190, 305],
      [740, 190, 305],
    ][index] as Place;
  if (total <= 4) return [index % 2 ? 700 : 300, index < 2 ? 46 : 473, 250];
  const cols = total > 9 ? 4 : 3;
  const rows = Math.ceil(total / cols);
  const w = total <= 6 ? 226 : 157;
  const gap = total <= 6 ? 310 : total <= 9 ? 280 : 238;
  const row = Math.floor(index / cols);
  const columnsHere = Math.min(cols, total - row * cols);
  return [
    500 + ((index % cols) - (columnsHere - 1) / 2) * gap,
    rows === 2 ? 64 + row * 415 : 41 + row * 282,
    w,
  ];
}
function ArrowPaths({ order, highlight }: { order: string[]; highlight: string }) {
  const uid = 'arrow' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg aria-hidden="true" viewBox="0 0 1000 900" className="arrows">
      <defs>
        <marker
          id={uid}
          markerWidth="6"
          markerHeight="6"
          refX="4.2"
          refY="3"
          orient="auto"
          viewBox="0 0 6 6"
        >
          <path d="M0 .25 5.5 3 0 5.75Z" fill="currentColor" />
        </marker>
      </defs>
      {paths[order.length].map((d, i) => (
        <path
          className={'arrow-line ' + (highlight && highlight !== order[i] ? 'dim' : '')}
          d={d}
          key={i}
          stroke="currentColor"
          strokeWidth="7.5"
          fill="none"
          markerEnd={'url(#' + uid + ')'}
          style={{ '--step': i } as CSSProperties}
        />
      ))}
    </svg>
  );
}

function BookButton({
  reader,
  place,
  hidden,
  highlight,
  position,
}: {
  reader: Reader;
  place: Place;
  hidden: boolean;
  highlight: (id: string) => void;
  position: number;
}) {
  const { demo, room, subject, group, setSelected, open, t } = useDesk();
  const picks = room.stage === 'picks';
  const selected = picks && reader.id === subject.id;
  const [x, y, w] = place;
  const style = {
    '--x': (x - w / 2) / 10 + '%',
    '--y': y / 9 + '%',
    '--w': w / 10 + '%',
    '--number': position,
  } as CSSProperties;
  const name = reader.name;
  const desc = group && !hidden ? byId(room, handoff(group.order, reader.id).giveTo) : null;
  const label = desc
    ? t(
        name + ' gives ' + reader.title + ' to ' + desc.name,
        name + ' 将《' + reader.title + '》交给 ' + desc.name,
      )
    : demo && picks
      ? t(
          'Edit ' + name + '’s picks for ' + reader.title,
          '编辑 ' + name + ' 的心愿，带来《' + reader.title + '》',
        )
      : t(name + ' brought ' + reader.title, name + ' 带来《' + reader.title + '》');
  return (
    <button
      className={'placed-book' + (selected ? ' selected' : '') + (hidden ? ' concealed' : '')}
      style={style}
      aria-label={label}
      aria-hidden={hidden || undefined}
      aria-pressed={picks && demo ? selected : undefined}
      disabled={hidden}
      data-reader={reader.id}
      onMouseEnter={() => highlight(reader.id)}
      onMouseLeave={() => highlight('')}
      onFocus={() => highlight(reader.id)}
      onBlur={() => highlight('')}
      onClick={() => {
        if (picks && demo) setSelected(reader.id);
        else open('inspect', reader.id);
      }}
    >
      <Book reader={reader} />
      <span className="reader-label">
        <span dir="auto">{name}</span>
        {(selected || (picks && !demo && reader.ready) || group?.confirmed.includes(reader.id)) && (
          <Check aria-hidden="true" strokeWidth={3.4} />
        )}
      </span>
    </button>
  );
}
export default function Board() {
  const { active, room, group, focusLoop, t, demo, open } = useDesk();
  const [highlight, setHighlight] = useState('');
  const order = group?.order;
  const plan = room.stage === 'plan';
  const many = room.loops.length > 1;
  const idx = room.loops.indexOf(group);
  const step = (n: number) =>
    focusLoop(room.loops[(idx + n + room.loops.length) % room.loops.length].id);
  const label = t('Book handoffs', '书籍交接');
  const current = highlight && order?.includes(highlight) ? byId(room, highlight) : null;
  return (
    <section
      className={
        'board ' + (plan && order ? 'plan' : 'shelves') + (active.length > 4 ? ' numerous' : '')
      }
      aria-label={plan && order ? label : t('Books on the table', '桌上的书')}
    >
      {plan && order && (
        <div className="board-heading">
          <span className="eyebrow">{label}</span>
          {many && (
            <div className="loop-stepper">
              <button aria-label={t('Previous loop', '上一组')} onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <span>
                {idx + 1} / {room.loops.length}
              </span>
              <button aria-label={t('Next loop', '下一组')} onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="canvas" data-count={active.length}>
        {order && (
          <>
            <ArrowPaths key={group.id} order={order} highlight={current?.id ?? ''} />
            <Knot className={'center-knot count-' + order.length} />
          </>
        )}
        {room.readers.map((r, i) => {
          const position = active.indexOf(r);
          const match = order?.indexOf(r.id) ?? -1;
          const hidden = position < 0 || Boolean(order && match < 0);
          const place =
            order && match >= 0
              ? loopPlaces[order.length][match]
              : shelfPlace(Math.max(1, active.length), Math.max(0, position));
          return (
            <BookButton
              key={r.id}
              reader={r}
              position={i}
              place={place}
              hidden={hidden}
              highlight={setHighlight}
            />
          );
        })}
        {active.length === 0 && (
          <div className="no-books">
            <BookOpen />
            {t('No books remain on the table.', '书桌上没有书了。')}
          </div>
        )}
      </div>
      {order && (
        <div className="board-foot">
          {current ? (
            <span className="hover-note">
              {current.name} <strong>→</strong> {byId(room, handoff(order, current.id).giveTo).name}{' '}
              · <em>{current.title}</em>
            </span>
          ) : (
            <button className="board-link" onClick={() => open('why')}>
              {t('How this swap works', '查看交接顺序')}
            </button>
          )}
        </div>
      )}
      {!plan && demo && (
        <div className="board-foot">
          <span>
            {t('Select a book to edit that reader’s picks', '点选一本书，编辑这位读者的心愿')}
          </span>
        </div>
      )}
    </section>
  );
}
