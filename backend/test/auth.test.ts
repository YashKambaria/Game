import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { config } from '../src/config.ts'
import { accountClaims, roomAuth, verifier } from '../src/auth.ts'
import { start } from '../src/server.ts'

test('missing configuration fails closed and non-project URLs are rejected', async (t) => {
  const server = await start({ ...config({}), PORT: 0 })
  t.after(server.close)
  const response = await fetch('http://127.0.0.1:' + server.port + '/api/account')
  assert.equal(response.status, 503)
  assert.equal(await roomAuth(null)(null, { accountId: randomUUID() }, {}), false)
  assert.throws(() => config({ SUPABASE_URL: 'http://example.org' }))
  assert.throws(() =>
    config({ SUPABASE_URL: 'https://example.org', SUPABASE_PUBLISHABLE_KEY: 'not-a-public-key' }),
  )
})

// Requires a disposable CLI project with the migration applied and email confirmation off.
test(
  'local Supabase sessions, bearer verification and profile ownership',
  { skip: process.env.WM_LOCAL_AUTH !== '1' },
  async (t) => {
    const settings = config(process.env)
    const project = settings.project
    assert.ok(project && new URL(project.url).hostname === '127.0.0.1')
    const server = await start({ ...settings, NODE_ENV: 'test', PORT: 0 })
    t.after(server.close)
    const endpoint = 'http://127.0.0.1:' + server.port + '/api/account'
    const request = (token: string) =>
      fetch(endpoint, { headers: { Authorization: 'Bearer ' + token } })
    const create = () =>
      createClient(project.url, project.key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    const a = create(),
      b = create(),
      guest = create()
    const credentials = () => ({
      email: randomUUID() + '@example.com',
      password: randomUUID() + '!9aA',
    })
    const first = credentials()
    const signed = await a.auth.signUp(first)
    assert.ifError(signed.error)
    const other = await b.auth.signUp(credentials())
    assert.ifError(other.error)
    const session = signed.data.session
    assert.ok(session && other.data.session)
    const token = session.access_token
    const response = await request(token)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { accountId: session.user.id })
    const verified = await a.auth.getClaims(token)
    assert.ok(verified.data)
    const policy = accountClaims(project.url)
    for (const unauthorized of [
      { role: 'service_role' },
      { role: 'anon' },
      { aud: 'other' },
      { iss: 'https://example.org/auth/v1' },
      { is_anonymous: true },
      { session_id: null },
      { sub: 'invalid' },
    ])
      assert.equal(policy.safeParse({ ...verified.data.claims, ...unauthorized }).success, false)
    const verify = verifier(project)
    const join = roomAuth(verify)
    assert.equal(await join(null, { token }, {}), false)
    assert.deepEqual(await join(null, { accountId: other.data.user?.id }, { token }), {
      accountId: session.user.id,
    })
    assert.equal((await fetch(endpoint)).status, 401)
    assert.equal((await request('invalid')).status, 401)
    const [header, payload, sig] = token.split('.')
    assert.equal(
      (await request([header, payload, (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)].join('.')))
        .status,
      401,
    )
    const now = Date.now
    try {
      Date.now = () => (session.expires_at! + 120) * 1000
      assert.equal(await verify(token), null)
    } finally {
      Date.now = now
    }
    const read = async (c: typeof a) => {
      const result = await c.from('profiles').select('*').single()
      assert.ifError(result.error)
      return result.data!
    }
    const one = await read(a),
      two = await read(b)
    assert.equal(one.account_id, session.user.id)
    assert.notEqual(one.player_id, two.player_id)
    assert.ok((await guest.from('profiles').select('*')).error)
    const name = 'Ranger_' + randomUUID().slice(0, 8)
    assert.ifError(
      (
        await a
          .from('profiles')
          .update({ username: name, avatar: 'eagle' })
          .eq('account_id', one.account_id)
      ).error,
    )
    assert.ok((await b.from('profiles').delete().eq('account_id', two.account_id)).error)
    assert.ok((await a.from('profiles').insert({ account_id: randomUUID() })).error)
    const updated = await read(a)
    assert.equal(updated.avatar, 'eagle')
    assert.equal(updated.username, name)
    const blocked = await b
      .from('profiles')
      .update({ avatar: 'wolf' })
      .eq('account_id', one.account_id)
      .select()
    assert.deepEqual(blocked.data, [])
    assert.deepEqual(await read(a), updated)
    for (const change of [
      { player_id: randomUUID() },
      { account_id: randomUUID() },
      { username: name.toUpperCase() },
      { avatar: 'dragon' },
      { username: '!' },
    ]) {
      assert.ok((await b.from('profiles').update(change).eq('account_id', two.account_id)).error)
    }
    assert.deepEqual(await read(b), two)
    const renewed = await a.auth.refreshSession()
    assert.ifError(renewed.error)
    assert.equal((await request(renewed.data.session!.access_token)).status, 200)
    assert.ifError((await a.auth.signOut({ scope: 'local' })).error)
    assert.equal((await a.auth.getSession()).data.session, null)
    assert.ifError((await a.auth.signInWithPassword(first)).error)
    assert.deepEqual(await read(a), updated)
    const available = async (c: typeof a, candidate: string) => {
      const { data, error } = await c.rpc('username_available', { candidate })
      assert.ifError(error)
      return data
    }
    assert.ok((await guest.rpc('username_available', { candidate: name })).error)
    assert.equal(await available(a, name.toUpperCase()), true)
    assert.equal(await available(b, name.toLowerCase()), false)
    for (const invalid of ['xy', 'x'.repeat(21), 'bad name', 'bad!', 'ééé']) {
      assert.equal(await available(a, invalid), false)
    }
    const contested = 'Race_' + randomUUID().slice(0, 8)
    assert.equal(await available(a, contested), true)
    assert.equal(await available(b, contested), true)
    const claims = await Promise.all([
      a.from('profiles').update({ username: contested }).eq('account_id', one.account_id).select(),
      b
        .from('profiles')
        .update({ username: contested.toUpperCase() })
        .eq('account_id', two.account_id)
        .select(),
    ])
    assert.equal(claims.filter((c) => c.error?.code === '23505').length, 1)
    assert.equal(claims.filter((c) => c.data?.length === 1).length, 1)
    await Promise.all([a.auth.signOut(), b.auth.signOut()])
  },
)
