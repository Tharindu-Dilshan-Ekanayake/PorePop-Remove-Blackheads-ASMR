import { useEffect, useRef } from 'react'

import { waiting } from '../daily'
import { live } from '../live'
import { bookReady, BOSS, GUIDE, levelOf, nextPlace, PLACES, PLUGS, rankOf, RUSH, rushCoins, SPECIALS, TOOL, TOOLS, WISHES, wishPay } from '../rules'
import { useSpa } from '../store'
import { GAINS, gains } from './gains'
import { Dew, Icon, PlugIcon, Star, ToolIcon } from './icons'

const open = (panel) => () => useSpa.setState({ panel })

const Round = ({ icon, tag, on, dot, big, hint, ...rest }) => (
  <div>
    <button className={`po-round${on ? ' on' : ''}${big ? ' big' : ''}${hint ? ' hint' : ''}`} aria-label={tag ?? icon} {...rest}>
      <Icon name={icon} />
      {dot && <span className="want" />}
    </button>
    {tag && <span className="po-tag po-out">{tag}</span>}
  </div>
)

/** Coins that rise from where a pore popped (gains.js). */
function Gains() {
  // Drawn once while the cover is still fading: the first one ever costs a weak GPU a freeze.
  useEffect(() => {
    const [node] = gains.nodes
    node.lastChild.textContent = '+1'
    node.animate([{ transform: 'translate(60px, 200px) scale(0.7)', opacity: 0.02 }, { transform: 'translate(60px, 190px) scale(1.05)', opacity: 0.01 }], 300)
  }, [])
  return Array.from({ length: GAINS }, (_, i) => (
    <div
      key={i}
      className="po-gain po-out"
      ref={(n) => {
        gains.nodes[i] = n
      }}
    >
      <Icon name="coin" size={18} />
      <span />
    </div>
  ))
}

/**
 * The ring round the spot the guide means, with a finger that shows what to do there: no reading
 * needed. Moved straight in the DOM, every frame; the finger steps aside while yours is at work.
 */
function Ring() {
  const ref = useRef(null)
  const guide = useSpa((s) => s.guide)
  const show = guide < 0 ? null : GUIDE[guide].show
  useEffect(() => {
    let was = false
    let low = 0
    live.afterFrame = (spa) => {
      const node = ref.current
      if (!node || !spa) return
      const p = spa.ringAt()
      // The finger belongs below the ring when the tool reaches up from it.
      const down = spa.lift()
      if (down !== low) node.lastChild.style.transform = `translateY(${(low = down)}px)`
      node.style.opacity = p ? 1 : 0
      if (p) node.style.transform = `translate(${p.x}px, ${p.y}px)`
      const busy = spa.mode !== 'idle'
      if (busy === was) return
      node.classList.toggle('busy', (was = busy))
      // A finger at work: the buttons step aside, and there's only the face.
      node.parentElement.classList.toggle('working', busy && spa.touch)
    }
    return () => {
      live.afterFrame = null
    }
  }, [])
  return (
    <div className="po-ring" ref={ref}>
      <i />
      <div>
        {show && show !== 'find' && (
          <svg key={guide} className={`finger ${show}`} viewBox="0 0 48 64" aria-hidden="true">
            <path d="M17 6a6 6 0 0 1 12 0v22l12 3c4 1 6 4 5 8l-3 14c-1 5-4 8-9 8H22c-4 0-7-2-9-5L3 42c-2-3-1-6 1-7 3-2 6-1 8 1l5 5Z" fill="#fff8ec" stroke="#56352b" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </div>
  )
}

const STAGES = [
  { does: 'extract', name: 'Extract' },
  { does: 'tidy', name: 'Tidy' },
  { does: 'soothe', name: 'Cool' },
  { does: 'mend', name: 'Close' },
]
function progress({ total, popped, loose, calm, healed }) {
  if (popped < total) return [0, popped]
  if (loose) return [1, total - loose]
  if (calm < total) return [2, calm]
  return [3, healed]
}

/** The tool that has to come next, or null: the boss's, or the one for what is left of the difficult pores. */
function needed({ total, popped, hard, sore, step }) {
  if (step >= 0 && step < 4) return BOSS[step].tool
  const left = total - popped
  if (hard && left <= hard + sore) return 'gel'
  return sore && left === sore ? 'tweezers' : null
}

/** Under the bar: what the client wishes for, or how far the boss pore is. */
function Wish() {
  const wish = useSpa((s) => s.wish)
  const client = useSpa((s) => s.client)
  const { step } = useSpa((s) => s.counts)
  const part = useSpa((s) => s.counts.part)
  if (client.special === 'boss') {
    if (step < 0) return null
    return (
      <div className="po-boss">
        {BOSS.map((b, i) => (
          <span key={b.tool} className={i < step ? 'past' : i === step ? 'now' : ''}>
            {i < step ? <Icon name="check" size={16} /> : <ToolIcon id={b.tool} level={useSpa.getState().owned[b.tool] ?? 0} size={30} />}
            <i style={{ width: i < step ? '100%' : i === step ? `${part * 100}%` : 0 }} />
          </span>
        ))}
      </div>
    )
  }
  if (!client.wish) return null
  const { id, goal } = client.wish
  return (
    <div className={`po-wish ${wish.state}`}>
      <Icon name={wish.state === 'met' ? 'check' : 'heart'} size={16} />
      <span>{WISHES[id].text(goal)}</span>
      {wish.state === 'on' && (
        <b>
          {goal ? `${wish.did}/${goal}` : <Icon name="coin" size={14} />}
          {!goal && wishPay(client.n)}
        </b>
      )}
    </div>
  )
}

function Progress() {
  const counts = useSpa((s) => s.counts)
  const client = useSpa((s) => s.client)
  const combo = useSpa((s) => s.combo)
  if (!counts.total) return null
  const [at, done] = progress(counts)
  return (
    <div className="po-top">
      <div className="po-card2">
        <div className="who">
          <b>
            {client.name}
            {client.special && <em>{SPECIALS[client.special].name}</em>}
            {client.place !== 'face' && <em>{PLACES[client.place].name}</em>}
          </b>
          <span>
            {done}/{counts.total}
          </span>
        </div>
        <div className="po-bar">
          <i style={{ width: `${(done / counts.total) * 100}%` }} />
        </div>
        <div className="po-stages">
          {STAGES.map((s, i) => (
            <span key={s.does} className={i === at ? 'now' : i < at ? 'past' : ''}>
              {s.name}
            </span>
          ))}
        </div>
        <Wish />
      </div>
      <Combo n={combo} />
    </div>
  )
}

const Combo = ({ n }) =>
  n > 2 ? (
    <div className={`po-combo po-out${n >= 10 ? ' hot' : ''}`} key={n}>
      Combo {n}
    </div>
  ) : null

function Rail() {
  const { tool, owned, counts, guide, coins, rush } = useSpa()
  const setTool = useSpa((s) => s.setTool)
  const [at] = progress(counts)
  const want = counts.total && guide < 0 && !rush ? STAGES[at].does : null
  const next = guide < 0 && !rush && at === 0 ? needed(counts) : null
  // One tool at a time while Dew explains.
  const only = guide >= 0 && GUIDE[guide].show !== 'find' ? GUIDE[guide].tool : null
  return (
    <div className="po-rail">
      {TOOLS.filter((t) => !rush || RUSH.tools.includes(t.id)).map((t) => {
        const has = t.id in owned
        return (
          <button key={t.id} className={`po-tool${tool === t.id ? ' on' : ''}${has ? '' : ' off'}${only && only !== t.id ? ' later' : ''}`} disabled={Boolean(only)} aria-label={t.name} onClick={() => (has ? setTool(t.id) : useSpa.setState({ panel: 'shop' }))}>
            <ToolIcon id={t.id} level={rush ? 0 : (owned[t.id] ?? 0)} size={56} />
            {!has && (
              <span className="cost">
                <Icon name="lock" size={13} />
                {t.price}
              </span>
            )}
            {((has && t.id === next && tool !== next) || (has && t.does === want && t.does !== 'extract' && TOOL[tool].does !== want) || (!has && coins >= t.price && guide < 0)) && <span className="want" />}
          </button>
        )
      })}
    </div>
  )
}

function Says() {
  const guide = useSpa((s) => s.guide)
  const say = useSpa((s) => s.say)
  const quiet = useSpa((s) => Boolean(s.result || s.rush))
  const above = useSpa((s) => s.touch && s.above)
  useEffect(() => {
    if (!say) return undefined
    const t = setTimeout(() => useSpa.setState({ say: null }), say.ms)
    return () => clearTimeout(t)
  }, [say])
  const text = quiet ? null : (say?.text ?? (guide >= 0 ? ((above && GUIDE[guide].touch) || GUIDE[guide].text) : null))
  if (!text) return null
  return (
    <div className={`po-dew${guide >= 0 ? ' guide' : ''}`} key={text}>
      <Dew />
      <div className="bubble">
        <p>{text}</p>
        {guide >= 0 && (
          <div className="steps">
            {GUIDE.map((g, i) => (
              <i key={i} className={i < guide ? 'done' : i === guide ? 'now' : ''} />
            ))}
            <button onClick={() => useSpa.setState({ guide: -1, guideLeft: 0 })}>Skip</button>
          </div>
        )}
      </div>
    </div>
  )
}

function Result() {
  const { result, client, tray, counts, found } = useSpa()
  const plug = found && PLUGS.find((p) => p.id === found)
  const next = useSpa((s) => s.next)
  if (!result) return null
  const soon = nextPlace(client.n)
  return (
    <>
      {tray ? (
        <div className="po-done">
          <h2 className="po-out">{counts.total} plugs from one {PLACES[client.place].what}!</h2>
        </div>
      ) : (
        <div className="po-done">
          <h2 className="po-out">{client.name} is glowing!</h2>
          <div className="stars">
            <Star on size={56} />
            <Star on size={72} />
            <Star on size={56} />
          </div>
          <div className="won po-out">
            <Icon name="coin" size={26} /> +{result.bonus}
            {result.wish > 0 && (
              <>
                <Icon name="heart" size={24} /> +{result.wish}
              </>
            )}
          </div>
          {plug && (
            <button className="po-found" onClick={open('book')}>
              <PlugIcon plug={plug} known size={34} /> {plug.name}: new in your book
            </button>
          )}
          {soon && (
            <p className="po-soon">
              <Icon name={soon.id} size={20} /> New place: {soon.name}, {soon.left === 1 ? 'your next client!' : `in ${soon.left} clients`}
            </p>
          )}
        </div>
      )}
      <div className="po-next">
        <button className="po-btn soft" onClick={() => useSpa.setState({ tray: !tray })}>
          {tray ? `The ${PLACES[client.place].name.toLowerCase()}` : 'See the haul'}
        </button>
        <button className="po-btn" onClick={next}>
          Next client
        </button>
      </div>
    </>
  )
}

function Rush() {
  const { rush, life, combo } = useSpa()
  const { startRush, leaveRush } = useSpa()
  if (rush.phase === 'count') {
    return (
      <div className="po-count po-out" key={rush.left}>
        {rush.left}
      </div>
    )
  }
  if (rush.phase === 'go') {
    return (
      <div className="po-top">
        <div className={`po-clock${rush.left <= 10 ? ' last' : ''}`}>
          <b>{rush.left}</b>
          <span>{rush.score} points</span>
        </div>
        <Combo n={combo} />
      </div>
    )
  }
  if (rush.phase !== 'over') return null
  return (
    <div className="po-shade">
      <div className="po-over">
        <h2>{rush.record ? 'New record!' : 'Time’s up!'}</h2>
        <div className="score">{rush.score}</div>
        <p>
          Your best: {life.rush} · <Icon name="coin" size={18} /> +{rushCoins(rush.score)}
        </p>
        <div className="two">
          <button className="po-btn soft" onClick={leaveRush}>
            Back
          </button>
          <button className="po-btn" onClick={startRush}>
            Again
          </button>
        </div>
        <button className="link" onClick={open('ranks')}>
          This week’s best
        </button>
      </div>
    </div>
  )
}

export default function Hud() {
  const { coins, tool, orbit, hidden, counts, result, guide, life, daily, rush, n, tray, book, bookPaid } = useSpa()
  const startRush = useSpa((s) => s.startRush)
  const leaveRush = useSpa((s) => s.leaveRush)
  const place = useSpa((s) => s.client.place)
  const spa = () => live.spa
  if (hidden) {
    return (
      <div className="po-hud">
        <div className="po-corner">
          <Round icon="eye" onClick={() => useSpa.setState({ hidden: false })} />
        </div>
      </div>
    )
  }
  const t = TOOL[tool]
  // The last few hide well: Find shows itself.
  const [at, done] = progress(counts)
  const few = counts.total > 0 && counts.total - done <= 4 && at !== 1 && guide < 0 && !rush && !result
  const { level, have, need } = levelOf(life.pores)
  // While Dew explains, only what that step needs is on the screen.
  const learning = guide >= 0 && !result && GUIDE[guide].show !== 'find'
  const busy = result || tray || (rush && rush.phase !== 'go')
  return (
    <div className="po-hud">
      <Ring />
      <div className={`po-coins${busy ? ' wide' : ''}`}>
        <button className="po-chip" onClick={open('shop')} disabled={Boolean(rush)}>
          <Icon name="coin" size={26} />
          <span>{coins.toLocaleString('en')}</span>
        </button>
        <button className="po-level" onClick={open('ranks')} disabled={Boolean(rush)} aria-label={`Level ${level}, ${rankOf(level)}`}>
          <b>Lv {level}</b>
          <span className="po-bar">
            <i style={{ width: `${(have / need) * 100}%` }} />
          </span>
        </button>
      </div>
      {!busy && !rush && <Progress />}
      <div className="po-corner">
        {rush ? (
          rush.phase === 'go' && <Round icon="close" onClick={leaveRush} />
        ) : (
          <>
            {guide < 0 && <Round icon="gift" dot={waiting(daily) || bookReady(book, bookPaid)} onClick={open('today')} />}
            {guide < 0 && <Round icon="cup" onClick={open('ranks')} />}
            <Round icon="gear" onClick={open('settings')} />
          </>
        )}
      </div>
      {!tray && !learning && !(rush && rush.phase !== 'go') && (
        <div className="po-left">
          <Round icon="find" tag="Find" big hint={guide >= 0 || few} onClick={() => spa()?.find()} />
          <Round icon="orbit" tag="Turn" on={orbit} onClick={() => useSpa.setState({ orbit: !orbit })} />
          <Round icon={place} tag={PLACES[place].name} onClick={() => spa()?.home()} />
          {!rush && <Round icon="shop" tag="Shop" onClick={open('shop')} />}
          {!rush && n >= RUSH.from && guide < 0 && <Round icon="bolt" tag="Rush" onClick={startRush} />}
        </div>
      )}
      {!busy && <Rail />}
      {!tray && !learning && (
        <>
          <div className="po-turn">
            <Round icon="left" onClick={() => spa()?.turn(-0.45, 0)} />
            <Round icon="right" onClick={() => spa()?.turn(0.45, 0)} />
          </div>
          <div className="po-zoom">
            <Round icon="minus" onClick={() => spa()?.zoom(1.6)} />
            <Round icon="plus" onClick={() => spa()?.zoom(0.62)} />
          </div>
        </>
      )}
      {!busy && guide < 0 && (
        <div className="po-foot">
          <div>
            <b>{orbit ? 'Turning' : t.name}</b>
            <small>{orbit ? 'Drag to look around' : t.hint}</small>
          </div>
        </div>
      )}
      <Says />
      <Gains />
      {rush ? <Rush /> : <Result />}
    </div>
  )
}
