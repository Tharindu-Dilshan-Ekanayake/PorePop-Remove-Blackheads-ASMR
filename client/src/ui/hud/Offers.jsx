import { PRODUCTS } from '@shared/balance'

import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { BuyButton, Price } from './parts'
import { COLORS, GRADIENTS, u } from './style'

/** A little red tag on the corner of an offer. */
function Tag({ children, style }) {
  return (
    <span className="pointer-events-none absolute z-10" style={{ padding: `${u(4)} ${u(14)}`, borderRadius: u(12), background: '#e02a40', border: `${u(4)} solid #1b1b1f`, fontSize: u(22), lineHeight: 1.1, transform: 'rotate(3deg)', ...style }}>
      <StrokeText stroke={u(4)}>{children}</StrokeText>
    </span>
  )
}

/** x2 Train and x2 Wins: a rainbow plate with a big icon hanging off its left end. */
function RainbowOffer({ sku, tag }) {
  const { name, icon } = PRODUCTS[sku]
  return (
    <div className="relative flex flex-col items-center" style={{ width: u(352) }}>
      <BuyButton sku={sku} title={name} face={GRADIENTS.rainbow} radius={18} className="w-full" style={{ height: u(112), justifyContent: 'flex-end', paddingRight: u(20) }}>
        <Icon name={icon} size={u(118)} style={{ position: 'absolute', left: u(-22), top: u(-10) }} />
        <span style={{ fontSize: u(50) }}>
          <StrokeText stroke={u(11)}>{name}</StrokeText>
        </span>
      </BuyButton>
      <span style={{ marginTop: u(12) }}>
        <Price sku={sku} before="ONLY" size={34} />
      </span>
      {tag && <Tag style={{ right: u(-6), top: u(-20) }}>{tag}</Tag>}
    </div>
  )
}

function StarterPack() {
  return (
    <div className="hud-starter flex flex-col items-center">
      <BuyButton sku="starter_pack" title="Starter Pack" face={COLORS.green} radius={70} border={7} style={{ width: u(138), height: u(138) }}>
        <Icon name="gift" size={u(96)} />
      </BuyButton>
      <span style={{ fontSize: u(27), marginTop: u(12) }}>
        <StrokeText stroke={u(7)}>STARTER PACK!</StrokeText>
      </span>
      <Price sku="starter_pack" before="ONLY" size={26} />
    </div>
  )
}

/** Shown while you run: bubbles popped for you, and how many got away so far. */
function AutoBubbles() {
  const missed = useGame((s) => s.missed)
  return (
    <div className="relative flex flex-col items-center" style={{ width: u(352) }}>
      <BuyButton sku="auto_bubbles" title="Auto Bubbles" face="#aedaf9" radius={18} className="w-full" style={{ height: u(120), justifyContent: 'flex-end', paddingRight: u(24) }}>
        <Icon name="bubble" size={u(128)} style={{ position: 'absolute', left: u(-14), top: u(-10) }} />
        <span className="text-center" style={{ fontSize: u(38), lineHeight: 1.05 }}>
          <StrokeText stroke={u(9)}>
            AUTO
            <br />
            BUBBLES
          </StrokeText>
        </span>
      </BuyButton>
      <Tag style={{ right: u(-4), top: u(-22) }}>RECOMMENDED</Tag>
      {missed > 0 && <Tag style={{ left: u(-8), top: u(104), transform: 'rotate(-3deg)' }}>MISSED {missed}</Tag>}
      <span style={{ fontSize: u(25), marginTop: u(14) }}>
        <StrokeText stroke={u(6)}>Pops every bubble, even AFK!</StrokeText>
      </span>
      <Price sku="auto_bubbles" before="ONLY" size={32} />
    </div>
  )
}

/** The right side, in the lobby only: what's worth having, less what you have already. */
export function Offers() {
  const lobby = useGame((s) => s.zone.section < 0)
  const running = useGame((s) => s.zone.pad >= 0)
  const passes = useGame((s) => s.profile.passes)
  // Held upright there's no room for these beside the card of a body or a locked treadmill.
  const card = useGame((s) => s.zone.stand >= 0 || (s.zone.padNear >= 0 && !s.openPads[s.zone.padNear]))
  // The jump button is under them then.
  const touch = useTouch()
  if (!lobby) return null
  return (
    <div className={`hud-offers ${card ? 'hud-offers-card' : ''} ${touch ? 'hud-offers-touch' : ''} pointer-events-none absolute flex flex-col items-end`} style={{ gap: u(26) }}>
      {running && !passes.autoBubbles && <AutoBubbles />}
      {!passes.trainX2 && <RainbowOffer sku="train_x2" tag={running ? 'OP!' : null} />}
      {!running && !passes.winsX2 && <RainbowOffer sku="wins_x2" />}
      {!running && !passes.starter && <StarterPack />}
    </div>
  )
}
