import { useEffect, useState } from 'react'

import { useQuality } from '../../store/quality'
import { ALL_THREE, GIFTS, tasksOf, waiting } from '../daily'
import { syncBoards, useBoards } from '../online'
import { BOOK_GIFTS, bookReady, bookSize, FINISH, GUIDE, levelGift, levelOf, LOOKS, PLUGS, rankOf, TITLE, TONES, TOOLS } from '../rules'
import { useSpa, wipeSave } from '../store'
import { Icon, LookIcon, PlugIcon, ToolIcon } from './icons'

const close = () => useSpa.setState({ panel: null })
const Price = ({ n }) => (
  <>
    <Icon name="coin" size={18} />
    {n}
  </>
)

function Tools() {
  const { coins, owned } = useSpa()
  const buy = useSpa((s) => s.buy)
  return TOOLS.map((t) => {
    const has = t.id in owned
    const level = owned[t.id] ?? 0
    const cost = has ? t.up[level] : t.price
    return (
      <div className="po-item" key={t.id}>
        <ToolIcon id={t.id} level={has ? level : 0} size={58} />
        <div>
          <b>{has && level ? `${FINISH[level].name} ${t.name.toLowerCase()}` : t.name}</b>
          {has && (
            <span className="po-pips">
              {[0, 1, 2, 3].map((i) => (
                <i key={i} style={{ background: i <= level ? '#ffb458' : '#fff' }} />
              ))}
            </span>
          )}
          <small>{has ? (cost ? `Next: ${FINISH[level + 1].name}, faster and wider` : 'The best there is!') : t.hint}</small>
        </div>
        <button className="po-btn" disabled={cost === undefined || coins < cost} onClick={() => buy(t.id)}>
          {cost === undefined ? 'Max' : <Price n={cost} />}
        </button>
      </div>
    )
  })
}

function Looks({ kind }) {
  const { coins, look, bought } = useSpa()
  const wear = useSpa((s) => s.wear)
  return (
    <div className="po-grid">
      {LOOKS[kind].list.map((item) => {
        const has = !item.price || bought.includes(`${kind}:${item.id}`)
        const on = look[kind] === item.id
        return (
          <button key={item.id} className={on ? 'on' : ''} disabled={!has && coins < item.price} onClick={() => wear(kind, item.id)}>
            <LookIcon kind={kind} item={item} />
            <b>{item.name}</b>
            <small>{on ? 'On' : has ? 'Use' : <Price n={item.price} />}</small>
          </button>
        )
      })}
    </div>
  )
}

const TABS = [['tools', 'Tools'], ...Object.entries(LOOKS).map(([k, v]) => [k, v.name])]
function Shop() {
  const [tab, setTab] = useState('tools')
  return (
    <>
      <div className="po-tabs" role="tablist">
        {TABS.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="po-scroll" key={tab}>
        {tab === 'tools' ? <Tools /> : <Looks kind={tab} />}
      </div>
    </>
  )
}

/** What there is to come back for, on two pages. */
function Pages({ on }) {
  const { daily, book, bookPaid } = useSpa()
  return (
    <div className="po-tabs" role="tablist">
      {[
        ['today', 'Today', waiting(daily)],
        ['book', `Plug book ${bookSize(book)}/${PLUGS.length}`, bookReady(book, bookPaid)],
      ].map(([id, name, dot]) => (
        <button key={id} role="tab" aria-selected={on === id} className={on === id ? 'on' : ''} onClick={() => useSpa.setState({ panel: id })}>
          {name}
          {dot && on !== id && <span className="want" />}
        </button>
      ))}
    </div>
  )
}

function Book() {
  const { book, bookPaid } = useSpa()
  const takeBook = useSpa((s) => s.takeBook)
  const size = bookSize(book)
  return (
    <>
      <Pages on="book" />
      <div className="po-scroll">
        <div className="po-gifts three">
          {BOOK_GIFTS.map(([n, pays]) => {
            const paid = bookPaid.includes(n)
            const ready = size >= n && !paid
            return (
              <button key={n} className={paid ? 'past' : ready ? 'now' : ''} disabled={!ready} onClick={() => takeBook(n)}>
                <small>{ready ? 'Take it!' : `${n} plugs`}</small>
                <b>
                  <Icon name={paid ? 'check' : 'coin'} size={18} />
                  {pays}
                </b>
              </button>
            )
          })}
        </div>
        <div className="po-grid plugs">
          {PLUGS.map((p) => (
            <div key={p.id} className={book[p.id] ? 'has' : ''}>
              <PlugIcon plug={p} known={Boolean(book[p.id])} />
              <b>{book[p.id] ? p.name : '???'}</b>
              <small>{book[p.id] ? `×${book[p.id]}` : p.boss ? 'Boss pore' : p.odds > 6 ? 'Rare' : 'Very rare'}</small>
            </div>
          ))}
        </div>
        <p className="po-note">Two clients in three hide a striped plug somewhere. Every fifth one has a boss pore.</p>
      </div>
    </>
  )
}

function Today() {
  const { daily, gifts } = useSpa()
  const { takeGift, takeTask } = useSpa()
  const tasks = tasksOf(daily.day)
  // The week's row: where we are in it (still on yesterday's once today's is taken).
  const at = (daily.gift ? gifts - 1 : gifts) % GIFTS.length
  const all = tasks.every((t) => daily.paid.includes(t.id))
  return (
    <>
    <Pages on="today" />
    <div className="po-scroll">
      <div className="po-gifts">
        {GIFTS.map((c, i) => (
          <div key={i} className={i < at || (i === at && daily.gift) ? 'past' : i === at ? 'now' : ''}>
            <small>Day {i + 1}</small>
            {i < at || (i === at && daily.gift) ? <Icon name="check" size={22} /> : <Icon name="coin" size={22} />}
            <b>{c}</b>
          </div>
        ))}
      </div>
      <button className="po-btn wide" disabled={daily.gift} onClick={takeGift}>
        {daily.gift ? 'The next one is tomorrow' : `Take today’s ${GIFTS[at]} coins`}
      </button>
      {tasks.map((t) => {
        const did = Math.min(daily.did[t.id] ?? 0, t.goal)
        const paid = daily.paid.includes(t.id)
        return (
          <div className="po-item" key={t.id}>
            <div>
              <b>{t.text(t.goal)}</b>
              <span className="po-bar">
                <i style={{ width: `${(did / t.goal) * 100}%` }} />
              </span>
              <small>
                {did}/{t.goal}
              </small>
            </div>
            <button className="po-btn" disabled={paid || did < t.goal} onClick={() => takeTask(t.id)}>
              {paid ? <Icon name="check" size={20} /> : <Price n={t.pays} />}
            </button>
          </div>
        )
      })}
      <div className="po-item">
        <div>
          <b>All three done</b>
          <small>New ones every day</small>
        </div>
        <button className="po-btn" disabled={!all || daily.paid.includes('all')} onClick={() => takeTask('all')}>
          {daily.paid.includes('all') ? <Icon name="check" size={20} /> : <Price n={ALL_THREE} />}
        </button>
      </div>
    </div>
    </>
  )
}

const BOARDS = [
  ['rush', 'Rush, this week'],
  ['stars', 'Stars'],
  ['pores', 'Pores'],
]
function Ranks() {
  const { life } = useSpa()
  const { state, boards } = useBoards()
  const [tab, setTab] = useState('rush')
  useEffect(() => {
    syncBoards(true)
  }, [])
  const { level, have, need } = levelOf(life.pores)
  const board = boards?.[tab]
  return (
    <>
      <div className="po-meta">
      <div className="po-me">
        <div className="lv">{level}</div>
        <div>
          <b>{rankOf(level)}</b>
          <span className="po-bar">
            <i style={{ width: `${(have / need) * 100}%` }} />
          </span>
          <small>
            {need - have} pores to level {level + 1} (+{levelGift(level + 1)} coins)
          </small>
        </div>
      </div>
      <div className="po-stats">
        {[
          ['Pores', life.pores],
          ['Stars', life.stars],
          ['Best combo', life.combo],
          ['Best rush', life.rush],
        ].map(([name, v]) => (
          <div key={name}>
            <b>{v.toLocaleString('en')}</b>
            <small>{name}</small>
          </div>
        ))}
      </div>
      </div>
      <div className="po-tabs" role="tablist">
        {BOARDS.map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="po-scroll po-board">
        {!board && <p className="po-note">{state === 'off' ? 'The leaderboard can’t be reached right now. Your own records above are safe.' : 'Fetching the leaderboard…'}</p>}
        {board && !board.top.length && <p className="po-note">Nobody yet. Be the first!</p>}
        {board?.top.map((r, i) => (
          <div key={i} className={`line${r.me ? ' me' : ''}${i < 3 ? ` top${i + 1}` : ''}`}>
            <i>{i + 1}</i>
            <span>{r.me ? `${r.name} (you)` : r.name}</span>
            <b>{r.value.toLocaleString('en')}</b>
          </div>
        ))}
        {board?.you && !board.top.some((r) => r.me) && (
          <div className="line me">
            <i>{board.you.place}</i>
            <span>You</span>
            <b>{board.you.value.toLocaleString('en')}</b>
          </div>
        )}
      </div>
    </>
  )
}

const LOUD = [
  [0, 'Off'],
  [0.5, 'Soft'],
  [1, 'Full'],
]
function Settings() {
  const { handTone, volume, airVolume, result, guide, touch, above } = useSpa()
  const setVolumes = useSpa((s) => s.setVolumes)
  const { level, setLevel } = useQuality()
  return (
    <div className="po-scroll">
      <div className="po-row">
        Tool sounds
        <div className="po-pick">
          {LOUD.map(([v, name]) => (
            <button key={v} className={volume === v ? 'on' : ''} onClick={() => setVolumes({ volume: v })}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="po-row">
        Background
        <div className="po-pick">
          {LOUD.map(([v, name]) => (
            <button key={v} className={airVolume === v ? 'on' : ''} onClick={() => setVolumes({ airVolume: v })}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="po-row">
        Graphics
        <div className="po-pick">
          {['LOW', 'MEDIUM', 'HIGH'].map((l) => (
            <button key={l} className={level === l ? 'on' : ''} onClick={() => setLevel(l)}>
              {l[0] + l.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      {touch && (
        <div className="po-row">
          Tools
          <div className="po-pick">
            {[[true, 'Above my finger'], [false, 'Under it']].map(([v, name]) => (
              <button key={name} className={above === v ? 'on' : ''} onClick={() => useSpa.setState({ above: v })}>
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="po-row">
        Your hands
        <div className="po-pick">
          {TONES.map((t) => (
            <button key={t.id} aria-label={t.id} className={`swatch${handTone === t.id ? ' on' : ''}`} style={{ background: t.skin }} onClick={() => useSpa.setState({ handTone: t.id })} />
          ))}
        </div>
      </div>
      {!result && guide < 0 && (
        <div className="po-row">
          How to play
          <button className="po-btn small soft" onClick={() => useSpa.setState({ panel: null, orbit: false, guide: 0, guideLeft: GUIDE[0].times })}>
            Show me again
          </button>
        </div>
      )}
      <div className="po-row">
        Just the face
        <button className="po-btn small soft" onClick={() => useSpa.setState({ hidden: true, panel: null })}>
          Hide buttons
        </button>
      </div>
      <div className="po-row">
        Start all over
        <button
          className="po-btn small soft"
          onClick={() => {
            if (!window.confirm(`Start ${TITLE} again from the beginning? Your coins and tools will be gone.`)) return
            useSpa.setState({ client: null })
            wipeSave()
            window.location.reload()
          }}
        >
          Reset
        </button>
      </div>
      <p className="po-note">Mouse: drag beside the face (or with the right button) to turn, wheel to zoom. Touch: two fingers do both. Faces made from MakeHuman (CC0).</p>
    </div>
  )
}

const PANELS = { shop: ['Shop', Shop], today: ['For you', Today], book: ['For you', Book], ranks: ['You and the others', Ranks], settings: ['Settings', Settings] }

export default function Panels() {
  const panel = useSpa((s) => s.panel)
  const coins = useSpa((s) => s.coins)
  if (!panel) return null
  const [title, Body] = PANELS[panel]
  return (
    <div className="po-shade" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="po-panel">
        <header>
          {title}
          <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {(panel === 'shop' || panel === 'today' || panel === 'book') && (
              <span className="po-chip">
                <Icon name="coin" size={22} />
                {coins.toLocaleString('en')}
              </span>
            )}
            <button className="po-round" aria-label="Close" onClick={close}>
              <Icon name="close" />
            </button>
          </span>
        </header>
        <Body />
      </div>
    </div>
  )
}
