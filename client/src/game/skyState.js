import { Color } from 'three'

import { SKY } from './sceneStyle'

/** Sky shader uniforms, module-level: the dome is the only thing that reads them. */
export const skyUniforms = {
  topColor: { value: new Color(SKY.top).convertLinearToSRGB() },
  horizonColor: { value: new Color(SKY.horizon).convertLinearToSRGB() },
}
