import { Analytics } from '@vercel/analytics/react'
import { createRoot } from 'react-dom/client'

const root = createRoot(document.getElementById('root')!)
const path = location.pathname.replace(/\/$/, '')
if (!path && new URLSearchParams(location.search).has('code')) {
  location.replace('/account' + location.search)
} else if (path === '/multiplayer') {
  import('./account/Lobby').then(({ Lobby }) => root.render(<Lobby />))
} else if (path === '/account') {
  import('./account/Account').then(({ Account }) => root.render(<Account />))
} else if (import.meta.env.DEV && path === '/stream') {
  import('./dev/StreamLab').then(({ StreamLab }) => root.render(<StreamLab />))
} else if (import.meta.env.DEV && path === '/world') {
  import('./dev/Atlas').then(({ Atlas }) => root.render(<Atlas />))
} else if (import.meta.env.DEV && path === '/creatures') {
  import('./dev/Studio').then(({ Studio }) => root.render(<Studio />))
} else {
  root.render(<div style={{ color: '#f7d594', padding: 32 }}>Restoring WildMorph…</div>)
  import('./account/bootstrap')
    .then(async ({ prepareGame }) => {
      if (!(await prepareGame())) return
      return Promise.all([import('./game/world/Emerald'), import('./components/ui/Hud')]).then(
        ([{ Emerald }, { Hud }]) => {
          root.render(
            <>
              <div className="loading">Primal Ascension</div>
              <Emerald />
              <Hud />
              {import.meta.env.PROD && location.protocol === 'https:' && (
                <Analytics
                  beforeSend={(event) => ({ ...event, url: location.origin + location.pathname })}
                />
              )}
            </>,
          )
        },
      )
    })
    .catch(() =>
      root.render(
        <main style={{ color: '#ffe3ae', padding: 40 }}>
          <h2>Could not load WildMorph</h2>
          <p>Check your connection or review your account. Your local saves are unchanged.</p>
          <button onClick={() => location.reload()}>Retry</button>　
          <a style={{ color: 'inherit' }} href="/account">
            Account
          </a>
        </main>,
      ),
    )
}
