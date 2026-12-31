import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { catalogue, exampleRoom, type Outcome } from '@/lib/examples';
import { byId } from '@/lib/room';
import { useDesk } from './desk-state';
import Book from './Book';
import { Button, Eyebrow } from './UI';

export function Examples() {
  const { t, tryTable } = useDesk();
  const groups = useMemo(() => catalogue(), []);
  const [kind, pick] = useState<Outcome>('four');
  const [num, setNum] = useState(0);
  const entries = groups[kind];
  const room = exampleRoom(entries[num]);
  const total = Object.values(groups).flat().length;
  const extra = groups.three.length + groups.four.length;
  const options: [Outcome, string][] = [
    ['pair', t('A pair can swap', '可以两两互换')],
    ['three', t('Three-way only', '只能三人换')],
    ['four', t('Four-way only', '只能四人换')],
    ['none', t('No possible swap', '无法交换')],
  ];
  const rotate = (offset: number) => setNum((num + offset + entries.length) % entries.length);
  return (
    <div className="examples form-stack">
      <Eyebrow>{t('A small experiment', '偏好实验')}</Eyebrow>
      <h2>{t('What pairs miss', '两人互换会错过什么？')}</h2>
      <p>
        {t(
          'Four readers each choose one other book or none. That gives ' +
            total +
            ' combinations. In ' +
            extra +
            ', only a group swap works.',
          '四位读者各选另一本书或不选，共 ' +
            total +
            ' 种组合。其中有 ' +
            extra +
            ' 种只能靠多人交换。',
        )}
      </p>
      <div className="distribution" aria-hidden="true">
        {options.map(([id]) => (
          <span className={'slice ' + id} key={id} style={{ flexGrow: groups[id].length }} />
        ))}
      </div>
      <div className="outcomes" role="group" aria-label={t('Choose a result', '选择结果')}>
        {options.map(([id, name]) => (
          <button
            key={id}
            aria-pressed={id === kind}
            onClick={() => {
              pick(id);
              setNum(0);
            }}
          >
            <span className={'slice ' + id} />
            <strong>{groups[id].length}</strong>
            <span>{name}</span>
            {kind === id && <Check aria-hidden="true" size={18} />}
          </button>
        ))}
      </div>
      <section className="table-example" aria-label={t('Example picks', '示例选择')}>
        <div className="example-nav">
          <button
            aria-label={t('Previous example', '上一个示例')}
            className="icon"
            onClick={() => rotate(-1)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {t(
              'Example ' + (num + 1) + ' of ' + entries.length,
              '示例 ' + (num + 1) + ' / ' + entries.length,
            )}
          </span>
          <button
            aria-label={t('Next example', '下一个示例')}
            className="icon"
            onClick={() => rotate(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <ul aria-live="polite">
          {room.readers.map((r) => {
            const wanted = r.first ? byId(room, r.first) : null;
            return (
              <li key={r.id}>
                <span className="mini" aria-hidden="true">
                  <Book reader={r} />
                </span>
                <strong>{r.name}</strong>
                {wanted ? (
                  <span>
                    {t('wants ', '想要 ')}
                    <em>{wanted.title}</em>
                  </span>
                ) : (
                  <span>{t('chooses none', '这次不选')}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <Button onClick={() => tryTable(entries[num])}>{t('Try these picks', '试试这组选择')}</Button>
      <p className="form-hint">
        {t(
          'These are calculated examples. Trying one replaces the demo picks. Real club data stays separate.',
          '以上为计算得出的示例。试用时会替换演示心愿，不影响真实活动。',
        )}
      </p>
    </div>
  );
}
