import '@fontsource/montserrat/latin-600.css'
import '@fontsource/montserrat/latin-700.css'
import '@fontsource/montserrat/latin-800.css'

import { createRoot } from 'react-dom/client'

import './pore/base.css'
import PoreApp from './pore/PoreApp'

// The game before this one (+1 Centipede Legs) is still in the source, starting at App.jsx.
performance.mark('po:main')
createRoot(document.getElementById('root')).render(<PoreApp />)
