import { GAME_SLUG } from '../bloxity/identity'
import { safeCall, waitForSDK } from '../bloxity/sdk'

/** The little this game needs of Boxity: say hello, no banners, and take its loading screen away. */
let sdkReady = null

export function startPlatform() {
  sdkReady ??= waitForSDK()
    .then((sdk) => {
      sdk.init({ gameSlug: GAME_SLUG })
      safeCall(sdk.ads?.declareScreens?.bind(sdk.ads), { gameplay: { show: false }, panel: { show: false } })
      return sdk
    })
    .catch((err) => {
      console.warn('[porepop] playing without Boxity:', err?.message ?? err)
      return null
    })
}
export function loadingDone() {
  sdkReady?.then((sdk) => safeCall(sdk?.game?.loadingEnd?.bind(sdk?.game)))
}
