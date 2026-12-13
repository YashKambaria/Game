import { createRoot } from 'react-dom/client'
import { Game } from './game/core/Game'
import { Hud } from './components/ui/Hud'

createRoot(document.getElementById('root')!).render(
  <>
    <div className="loading">Primal Ascension</div>
    <Game />
    <Hud />
  </>,
)
