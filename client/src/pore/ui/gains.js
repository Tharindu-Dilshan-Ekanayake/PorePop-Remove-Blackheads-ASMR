/** Coins that rise from where a pore popped: ten of them, used in turn. */
export const GAINS = 10
export const gains = { next: 0, nodes: [] }
export function showGain(x, y, coins) {
  const node = gains.nodes[gains.next++ % GAINS]
  if (!node) return
  node.lastChild.textContent = `+${coins}`
  node.getAnimations().forEach((a) => a.cancel())
  node.animate(
    [
      { transform: `translate(${x - 14}px, ${y - 24}px) scale(0.7)`, opacity: 1 },
      { transform: `translate(${x - 14}px, ${y - 52}px) scale(1.05)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x - 14}px, ${y - 84}px) scale(1)`, opacity: 0 },
    ],
    { duration: 900, easing: 'ease-out' },
  )
}
