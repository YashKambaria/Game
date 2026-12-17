import { useDirectory, useLobbyPresence } from './liveLobby'
import { useEffect, useState, type FormEvent } from 'react'
import { client } from './client'
import { useIdentity } from './identity'
import { Portrait } from '../components/ui/Portrait'
import type { LobbyAction } from '../../shared/lobby'
import './lobby.css'

export function Lobby() {
  const { session, identity, failed, retry } = useIdentity()
  const profile = identity?.profile
  return (
    <main className="realms">
      <div className="atlas">
        <header>
          <a href="/">← Single-player</a>
          <strong>◇ WildMorph</strong>
          <a href="/account">{profile?.username ?? 'Account'}</a>
        </header>
        <section className="vista">
          <small>INVITATION ONLY</small>
          <h1>Private Worlds</h1>
          <p>Gather your party. Shared exploration is coming later.</p>
        </section>
        {!client || session === null ? (
          <p>
            <a href="/account">Sign in to manage worlds →</a>
          </p>
        ) : failed ? (
          <button onClick={retry}>Retry account check</button>
        ) : !profile ? (
          <p>Checking account…</p>
        ) : !profile.profile_complete ? (
          <a href="/account">Complete your profile →</a>
        ) : (
          <Directory account={profile.account_id} key={profile.account_id} />
        )}
      </div>
    </main>
  )
}

function Directory({ account }: { account: string }) {
  const { worlds: snapshot, refresh, live, failure } = useDirectory(account)
  const worlds = snapshot ?? []
  const [view, go] = useState<string>('list')
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [notice, say] = useState('')
  const [invite, show] = useState<{ id: string; code: string }>()
  const world = worlds.find((w) => w.id === view)
  const online = useLobbyPresence(live ? world : undefined)
  useEffect(() => {
    if (!snapshot || busy) return
    if (!world && !['list', 'join', 'create'].includes(view)) {
      navigate('list')
      say('This world is no longer available to you.')
    }
    if (invite && !world?.invites.some((i) => i.id === invite.id)) show(undefined)
  }, [snapshot, busy, view, invite, world])
  function navigate(next: string) {
    go(next)
    fail('')
    say('')
    show(undefined)
  }
  async function run(op: LobbyAction, args: Record<string, unknown> = {}) {
    wait(true)
    fail('')
    say('')
    try {
      if (op !== 'list') {
        const { data, error } = await client!.rpc('world_lobby', { op, ...args })
        if (error) throw error
        if (op === 'invite') show(data)
        else if (op === 'create' || op === 'join') navigate(data.id)
        else if (op === 'delete' || op === 'leave') navigate('list')
        else if (op === 'revoke' && invite?.id === args.subject) show(undefined)
        say(
          {
            save: 'World updated',
            join: 'Membership confirmed',
            create: 'World created',
            delete: 'World deleted',
            leave: 'You left the world',
            remove: 'Member removed',
            invite: 'New invitation ready',
            revoke: 'Invitation revoked',
          }[op],
        )
      }
      await refresh()
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? ''
      fail(
        msg.includes('world_lobby')
          ? 'World service unavailable. Check the private worlds migration.'
          : /^(World |Capacity |Member |Revoke |Complete |Invalid action)/.test(msg)
            ? msg
            : 'Request failed. Refresh your worlds and check your connection.',
      )
    } finally {
      wait(false)
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    if (view === 'join') return void run('join', { token: String(form.get('token')).trim() })
    void run(world ? 'save' : 'create', {
      target: world?.id,
      label: String(form.get('label')).trim(),
      seats: Number(form.get('seats')),
      combat: form.has('combat'),
    })
  }
  const target = world?.id
  return (
    <>
      <fieldset disabled={busy}>
        <nav>
          {[
            ['list', 'My Worlds'],
            ['create', 'Create World'],
            ['join', 'Join World'],
          ].map(([key, text]) => (
            <button key={key} aria-pressed={view === key} onClick={() => navigate(key)}>
              {text}
            </button>
          ))}
          <button aria-label="Refresh" onClick={() => run('list')}>
            ↻ Refresh
          </button>
        </nav>
        <div className="feedback" role="status">
          {failure || (busy || !snapshot ? 'Contacting the realm…' : error || notice)}
          <span className="connection">{live && !failure ? '● Live' : '○ Connecting…'}</span>
        </div>
        {invite && (
          <div className="gift">
            <small>Invitation {invite.id.slice(0, 6)} · copy now, shown once</small>
            <code>{invite.code}</code>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(invite.code)
                  fail('')
                  say('Code copied')
                } catch {
                  fail('Select the code to copy manually.')
                }
              }}
            >
              Copy code
            </button>
          </div>
        )}
        {view === 'list' && snapshot && !busy && !error && !failure && !worlds.length && (
          <article>
            <h2>Your map is waiting</h2>
            <p>Create your first world or join a friend with an invitation code.</p>
          </article>
        )}
        {view === 'list' && (
          <div className="cards">
            {worlds.map((w) => (
              <article key={w.id}>
                <small>
                  {w.mine ? 'OWNER' : 'MEMBER'} · {w.pvp ? 'PvP on' : 'PvP off'}
                </small>
                <h2>{w.name}</h2>
                <p>Owner · {w.owner}</p>
                <p>
                  {w.members.length} / {w.capacity} members
                </p>
                <button onClick={() => navigate(w.id)}>
                  {w.mine ? 'World Settings' : 'Open lobby'} →
                </button>
              </article>
            ))}
          </div>
        )}
        {view === 'join' && (
          <article>
            <h2>Join World</h2>
            <form onSubmit={submit}>
              <label>
                Invitation code
                <input
                  required
                  name="token"
                  autoComplete="off"
                  placeholder="Paste your invitation"
                />
              </label>
              <button className="gold">Join world</button>
            </form>
          </article>
        )}
        {(view === 'create' || world?.mine) && (
          <article>
            <h2>{world ? 'World Settings' : 'Create World'}</h2>
            <form
              key={JSON.stringify([view, world?.name, world?.capacity, world?.pvp])}
              onSubmit={submit}
            >
              <label>
                World name
                <input
                  name="label"
                  required
                  maxLength={40}
                  pattern=".*\S.*"
                  defaultValue={world?.name}
                  placeholder="Moonfern Hollow"
                />
              </label>
              <label>
                Capacity
                <input
                  name="seats"
                  type="number"
                  min={Math.max(2, world?.members.length ?? 0)}
                  max={50}
                  required
                  defaultValue={world?.capacity ?? 10}
                />
              </label>
              <label>
                <input name="combat" type="checkbox" defaultChecked={world?.pvp} /> Enable PvP
              </label>
              <button className="gold">{world ? 'Save changes' : 'Create world'}</button>
            </form>
          </article>
        )}
        {world && (
          <>
            <div className="cards">
              <article>
                <small>
                  Owner · {world.owner}　 PvP {world.pvp ? 'on' : 'off'}
                </small>
                <h2>{world.name}</h2>
                <p>
                  Members · {world.members.length} / {world.capacity}
                </p>
                <p className="attendance">
                  {online && live
                    ? world.members.filter((m) => online.has(m.id)).length + ' online in this lobby'
                    : 'Checking lobby presence…'}
                </p>
                {world.members.map((m) => (
                  <div className="entry" key={m.id}>
                    <Portrait id={m.avatar} />
                    {m.name}
                    {m.owner ? ' · Owner' : ''}
                    {live && online && (
                      <span className={online.has(m.id) ? 'present' : 'absent'}>
                        {online.has(m.id) ? '● Online' : '○ Offline'}
                      </span>
                    )}
                    {world.mine && !m.owner && (
                      <button
                        onClick={() =>
                          confirm('Remove ' + m.name + '? Active codes still allow rejoining.') &&
                          run('remove', { target, subject: m.id })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </article>
              {world.mine && (
                <article>
                  <h2>Invitations</h2>
                  <p>Reusable until revoked. Only share with trusted players.</p>
                  <button onClick={() => run('invite', { target })}>Generate invitation</button>
                  {world.invites.map((i) => (
                    <div className="entry" key={i.id}>
                      {i.id.slice(0, 6)} · {new Date(i.created).toLocaleString()}
                      <button onClick={() => run('revoke', { target, subject: i.id })}>
                        Revoke
                      </button>
                    </div>
                  ))}
                </article>
              )}
            </div>
            <button
              className="danger"
              onClick={() => {
                if (world.mine) {
                  const label = prompt(
                    'Permanently delete this world for everyone? Type “' +
                      world.name +
                      '” to confirm.',
                  )
                  if (label === world.name) void run('delete', { target, label })
                  else if (label !== null) fail('Name did not match. Nothing was deleted.')
                } else if (confirm('Leave this world? Rejoining requires a valid invitation.'))
                  void run('leave', { target })
              }}
            >
              {world.mine ? 'Delete world' : 'Leave world'}
            </button>
          </>
        )}
      </fieldset>
    </>
  )
}
