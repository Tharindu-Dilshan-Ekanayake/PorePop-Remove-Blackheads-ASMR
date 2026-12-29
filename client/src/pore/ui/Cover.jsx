import { useState } from 'react'

import { FIRST_PICK, TITLE, TONES } from '../rules'
import { useSpa } from '../store'
import { Client } from './icons'

/** Soft shapes of skin behind the loading screen and the first choice. */
const Blobs = () => (
  <svg className="blobs" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 58 C30 44 60 66 95 54 S140 38 160 44 V90 H0Z" fill="#efae90" />
    <path d="M0 74 C36 60 70 82 106 70 S146 58 160 62 V90 H0Z" fill="#e4977d" />
    <path d="M60 90 C90 78 130 84 160 74 V90Z" fill="#cc7c66" />
  </svg>
)

function Choose() {
  const begin = useSpa((s) => s.begin)
  const [pick, setPick] = useState(FIRST_PICK)
  return (
    <div className="po-start">
      <h2>Choose your first client</h2>
      <div className="po-clients">
        {['female', 'male'].flatMap((sex) =>
          TONES.map((t) => (
            <button key={sex + t.id} aria-label={`${t.id} ${sex}`} className={pick.tone === t.id && pick.sex === sex ? 'on' : ''} onClick={() => setPick((p) => ({ ...p, tone: t.id, sex }))}>
              <Client tone={t} sex={sex} />
            </button>
          )),
        )}
      </div>
      <h3>Your hands</h3>
      <div className="po-pick">
        {TONES.map((t) => (
          <button key={t.id} aria-label={`${t.id} hands`} className={`swatch${pick.hands === t.id ? ' on' : ''}`} style={{ background: t.skin }} onClick={() => setPick((p) => ({ ...p, hands: t.id }))} />
        ))}
      </div>
      <button
        className="po-btn"
        onClick={() => begin(pick)}
      >
        Start
      </button>
    </div>
  )
}

export default function Cover({ part, failed }) {
  const screen = useSpa((s) => s.screen)
  return (
    <div className={`po-cover${screen === 'play' ? ' out' : ''}`}>
      <Blobs />
      {screen === 'start' ? (
        <Choose />
      ) : (
        <div className="po-card">
          <h1>
            {TITLE}! <small>Removes Blackheads ASMR</small>
          </h1>
          {failed ? (
            <>
              <div className="po-load">The face didn’t arrive. Is the internet on?</div>
              <button className="po-btn" onClick={() => window.location.reload()}>
                Try again
              </button>
            </>
          ) : (
            <>
              <div className="po-load">
                <span>Warming the towels…</span>
                <span>{Math.round(part * 100)}%</span>
              </div>
              <div className="po-bar">
                <i style={{ width: `${(part) * 100}%` }} />
              </div>
              <div className="po-note">Best with headphones: every tool has its own soft sound, left and right.</div>
              <div className="po-note">Close-ups of pores ahead: they may bother you if you have trypophobia.</div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
