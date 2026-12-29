import { useState } from 'react'

import { AD_REWARDS, HATS, PRODUCTS } from '@shared/balance'
import { formatClock } from '@shared/format'

import { isRewardedAvailable, watchRewardedAd } from '../../bloxity/services'
import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { BuyButton, ChunkyButton, Price, Wins } from '../hud/parts'
import { COLORS, GRADIENTS, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import Panel from './Panel'

const SECTIONS = [
  { title: 'Boosts', skus: ['train_x2', 'wins_x2', 'auto_bubbles', 'starter_pack'] },
  { title: 'Levels', skus: ['level_1', 'level_4', 'level_20'] },
  { title: 'Treadmills', skus: ['pad_x10', 'pad_x25', 'pad_x50', 'pad_x100'] },
  { title: 'Bodies', skus: ['body_hornet', 'body_leviathan', 'body_voidling'] },
]

function Card({ sku, owned }) {
  const { name, blurb, icon } = PRODUCTS[sku]
  return (
    <div className="flex items-center" style={{ padding: u(14), gap: u(16), background: 'rgba(12, 16, 34, 0.55)', border: `${u(5)} solid #1b1b1f`, borderRadius: u(14) }}>
      <Icon name={icon} size={u(104)} />
      <div className="flex min-w-0 flex-1 flex-col" style={{ gap: u(6) }}>
        <span style={{ fontSize: u(36), lineHeight: 1 }}>
          <StrokeText stroke={u(7)}>{name}</StrokeText>
        </span>
        <span style={{ fontSize: `max(${u(23)}, 10px)`, lineHeight: 1.2, color: '#d8e6ff' }}>{blurb}</span>
      </div>
      {owned ? (
        <span className="flex items-center" style={{ gap: u(6), fontSize: u(32) }}>
          <Icon name="check" size={u(40)} />
          <StrokeText stroke={u(7)} fill="#a8ff5c">
            OWNED
          </StrokeText>
        </span>
      ) : (
        <BuyButton sku={sku} title={`Buy ${name}`} face={COLORS.green} radius={12} style={{ minWidth: u(150), height: `max(${u(76)}, 32px)`, padding: `0 ${u(18)}` }}>
          <Price sku={sku} size={36} />
        </BuyButton>
      )}
    </div>
  )
}

/** One funny hat: buy it, then put it on and take it off as you like. */
function Hat({ hat }) {
  const owned = useGame((s) => s.profile.hats.includes(hat.id))
  const worn = useGame((s) => s.profile.hat === hat.id)
  const button = { className: 'w-full', radius: 12, style: { height: `max(${u(72)}, 32px)` } }
  return (
    <div className="flex flex-col items-center text-center" style={{ padding: u(12), gap: u(6), background: worn ? 'rgba(76, 163, 248, 0.45)' : 'rgba(12, 16, 34, 0.55)', border: `${u(5)} solid #1b1b1f`, borderRadius: u(14) }}>
      <Icon name={`hat:${hat.id}`} size={u(116)} />
      <span style={{ fontSize: u(33), lineHeight: 1 }}>
        <StrokeText stroke={u(7)}>{hat.name}</StrokeText>
      </span>
      <span className="flex-1" style={{ fontSize: `max(${u(22)}, 10px)`, lineHeight: 1.15, color: '#d8e6ff' }}>{hat.line}</span>
      {owned ? (
        <ChunkyButton onClick={() => actions.wear(worn ? '' : hat.id)} title={`${worn ? 'Take off' : 'Wear'} ${hat.name}`} face={worn ? COLORS.grey : COLORS.blue} {...button}>
          <span style={{ fontSize: u(32) }}>
            <StrokeText stroke={u(7)}>{worn ? 'TAKE OFF' : 'WEAR'}</StrokeText>
          </span>
        </ChunkyButton>
      ) : (
        <BuyButton sku={`hat_${hat.id}`} title={`Buy ${hat.name}`} face={COLORS.green} {...button}>
          <Price sku={`hat_${hat.id}`} size={34} />
        </BuyButton>
      )}
    </div>
  )
}

function Heading({ children }) {
  return (
    <h2 className="m-0" style={{ fontSize: u(42), marginBottom: u(10), fontWeight: 'inherit' }}>
      <StrokeText stroke={u(9)} gradient={GRADIENTS.gold}>
        {children}
      </StrokeText>
    </h2>
  )
}

/** Watch an ad for a few minutes of boost; only where Bloxity has ads to show. */
function AdCard({ placement }) {
  const { label, icon, cooldownMs } = AD_REWARDS[placement]
  const [busy, setBusy] = useState(false)
  const lastAt = useGame((s) => s.session.adAt?.[placement] || 0)
  const now = useNow(1000)
  const wait = lastAt + cooldownMs - now
  const watch = async () => {
    setBusy(true)
    await watchRewardedAd(placement)
    setBusy(false)
  }
  return (
    <ChunkyButton onClick={watch} disabled={busy || wait > 0} title={label} face={COLORS.pink} style={{ padding: u(14), gap: u(14) }}>
      <Icon name={icon} size={u(70)} />
      <span style={{ fontSize: u(32) }}>
        <StrokeText stroke={u(7)}>{wait > 0 ? formatClock(wait) : `FREE ${label}`}</StrokeText>
      </span>
    </ChunkyButton>
  )
}

/** Everything there is to buy, by kind, and the Wins you have to spend. */
export function StorePanel() {
  const passes = useGame((s) => s.profile.passes)
  const bodies = useGame((s) => s.profile.bodies)
  const wins = useGame((s) => s.profile.wins)
  const owned = ({ pass, body }) => Boolean((pass && passes[pass]) || (body && bodies.includes(body)))
  return (
    <Panel title="Shop" icon="shop" width={1100} tint="46 40 92">
      {/* Clear of the cross in the corner, which is 38 px or more on a phone. */}
      <div className="flex justify-end" style={{ marginTop: u(-20), paddingRight: `max(${u(50)}, 30px)` }}>
        <Wins amount={wins} size={40} />
      </div>
      {isRewardedAvailable() && (
        <div className="shop-grid grid" style={{ gap: u(14), marginBottom: u(12) }}>
          {Object.keys(AD_REWARDS).map((placement) => (
            <AdCard key={placement} placement={placement} />
          ))}
        </div>
      )}
      <section style={{ marginBottom: u(20) }}>
        <Heading>Funny Hats</Heading>
        <div className="hat-grid grid" style={{ gap: u(14) }}>
          {HATS.map((hat) => (
            <Hat key={hat.id} hat={hat} />
          ))}
        </div>
      </section>
      {SECTIONS.map(({ title, skus }) => (
        <section key={title} style={{ marginBottom: u(20) }}>
          <Heading>{title}</Heading>
          <div className="shop-grid grid" style={{ gap: u(14) }}>
            {skus.map((sku) => (
              <Card key={sku} sku={sku} owned={owned(PRODUCTS[sku].grant)} />
            ))}
          </div>
        </section>
      ))}
    </Panel>
  )
}

export default StorePanel
