const { test } = require('node:test')
const assert = require('node:assert/strict')
const { act } = require('react')
const { host, models, statuses } = require('./host')

test('enable and disable refresh both menus and editors and release all subscriptions', async t => {
  const h = host(t)
  const before = { ...h.layouts }
  await h.activate()
  const enabled = { ...h.layouts }
  await h.command('toggle')
  assert.equal(h.columns().length, 4)
  await h.deactivate()
  assert.deepEqual(h.api.registry, h.api.originals)
  assert.equal(h.commands.size, 0)
  assert.equal(h.api.listeners.size, 0)
  assert.equal(document.querySelectorAll('button').length, 0)
  for (const name in before) {
    assert.notEqual(before[name], enabled[name])
    assert.notEqual(enabled[name], h.layouts[name])
    assert.deepEqual(h.layouts[name], before[name])
  }
})

test('duplicate activation does not wrap the editor twice or leak commands', async t => {
  const h = host(t)
  await h.activate()
  await h.activate()
  assert.equal(h.commands.size, 1)
  await h.deactivate()
  assert.deepEqual(h.api.registry, h.api.originals)
})

test('disabling does not remove wrappers registered later by another plugin', async t => {
  const h = host(t)
  await h.activate()
  const other = () => null
  h.api.registry.EditorLayout = other
  h.api.registry.SideBarMenuSectionStatus = other
  await h.deactivate()
  assert.equal(h.api.registry.EditorLayout, other)
  assert.equal(h.api.registry.SideBarMenuSectionStatus, other)
})

test('toggle watches navigation but ignores selection changes', async t => {
  const h = host(t)
  await h.activate()
  for (const [key, value] of Object.entries({ mode: 'search', bookId: 'book:2', tagId: 'tag:X', status: 'active', searchKeyword: 'abc', includeChildren: true })) {
    await h.command('toggle')
    h.api.state.noteListBar = { selectedNoteIds: ['B'] }
    await h.notify()
    assert.ok(h.card('B').classList.contains('is-active'))
    h.api.state.queryContext[key] = value
    await h.notify()
    assert.equal(h.columns().length, 0, key)
  }
})

test('a short page still follows the next cursor and resolves both ID formats', async t => {
  const h = host(t)
  let pages = 0
  const first = Array.from({ length: 99 }, (_, i) => ({ doc: { _id: String(i), title: String(i) } }))
  h.api.localDB.notes.findWithStatus = async (status, { skip }) => {
    if (status !== 'active') return { rows: [], cursor: null }
    if (++pages > 2) throw Error('query budget exceeded')
    if (!skip) return { rows: first, cursor: { skip: 100 } }
    assert.equal(skip, 100)
    return { rows: [{ id: 'A' }, { _id: 'B' }, ...first.slice(0, 3).map(({ doc }) => ({ doc: { _id: 'x'+doc._id } }))], cursor: null }
  }
  await h.activate()
  await h.command('show')
  assert.equal(h.board()[0].length, 104)
  assert.ok(h.card('A') && h.card('B'))
})

test('an empty page can continue, but a full terminal page stops immediately', async t => {
  const h = host(t)
  const skips = []
  h.api.localDB.notes.findWithStatus = async (status, { skip }) => {
    if (status !== 'active') return { rows: [], cursor: null }
    skips.push(skip)
    if (skips.length > 2) throw Error('query budget exceeded')
    if (!skip) return { rows: [], cursor: { skip: 107 } }
    const rows = Array.from({ length: 100 }, (_, i) => ({ doc: { _id: `id${i}` } }))
    return { rows, cursor: null }
  }
  await h.activate()
  await h.command('show')
  assert.deepEqual(skips, [0, 107])
  assert.equal(h.board()[0].length, 100)
})

test('deleted IDs are skipped but an unexpected lookup error reaches the board', async t => {
  const h = host(t)
  const db = h.api.localDB.notes
  db.findWithStatus = async status => ({ rows: status === 'active' ? [{ id: 'gone' }, { id: 'B' }] : [] })
  let reason = { name: 'not_found', status: 404, message: 'deleted' }
  db.get = async id => {
    if (id === 'gone') throw reason
    return h.api.notes.get(id)
  }
  await h.activate()
  await h.command('show')
  assert.deepEqual(h.board(), [['B'], [], [], []])
  await h.command('hide')
  reason = new Error('offline')
  await h.command('show')
  assert.match(document.body.textContent, /offline/)
})

test('a repeated cursor cannot keep loading the same page', async t => {
  const h = host(t)
  let calls = 0
  h.api.localDB.notes.findWithStatus = async status => {
    if (status !== 'active') return { rows: [] }
    if (++calls > 2) throw Error('query budget exceeded')
    return { rows: Array.from({ length: 100 }, (_, i) => ({ doc: { _id: String(i) } })), cursor: { skip: 100 } }
  }
  await h.activate()
  await h.command('show')
  assert.equal(calls, 2)
  assert.match(document.body.textContent, /cursor/i)
})

test('legacy docs paginate by offset without a cursor', async t => {
  const docs = Array.from({ length: 101 }, (_, i) => ({ _id: String(i), status: 'active' }))
  const h = host(t, docs)
  delete h.api.localDB
  h.api.main = { dataStore: { getLocalDB: () => ({ notes: {
    findWithStatus: async (status, { skip, limit }) => ({ docs: status === 'active' ? docs.slice(skip, skip+limit) : [] })
  } }) } }
  await h.activate()
  await h.command('show')
  assert.equal(h.board()[0].length, 101)
})

test('each status pair updates membership, counts and persistence without opening the card', async t => {
  const h = host(t, [{ _id: 'A', title: 'A', status: 'active' }])
  const load = t.mock.method(models.Note, 'loadWithId')
  await h.activate()
  for (const from of statuses) for (const to of statuses) {
    h.api.notes.set('A', Object.freeze({ _id: 'A', title: 'A', status: from }))
    await h.command('show')
    const before = h.api.writes.length
    await h.drag('A', to)
    assert.equal(h.api.writes.length - before, Number(from !== to))
    assert.equal(load.mock.callCount(), h.api.writes.length)
    assert.equal(h.api.notes.get('A').status, to)
    assert.deepEqual(h.board(), statuses.map(status => status === to ? ['A'] : []))
    assert.deepEqual(h.columns().map(el => Number(el.firstChild.lastChild.textContent)), statuses.map(s => Number(s === to)))
    assert.deepEqual(h.api.opened, [])
    await h.command('hide')
  }
})

test('rejecting A after B succeeds rolls back A alone', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = note => note._id === 'A' && pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  await h.drag('B', 'onHold')
  assert.deepEqual(h.board(), [[], ['B'], ['A'], []])
  assert.equal(h.api.notes.get('B').status, 'onHold')
  await act(async () => pending.reject(Error('conflict')))
  assert.deepEqual(h.api.errors, ['conflict'])
  assert.deepEqual(h.board(), [['A'], ['B'], [], []])
})

test('two rapid moves of A persist in user order', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = note => note.status === 'onHold' && pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'onHold')
  await h.drag('A', 'completed')
  await act(async () => pending.resolve())
  assert.deepEqual(h.board(), [['B'], [], ['A'], []])
  assert.equal(h.api.notes.get('A').status, 'completed')
})

test('reopening during a pending save shows the committed result', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = () => pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  await h.command('hide')
  await h.command('show')
  await act(async () => pending.resolve())
  assert.deepEqual(h.board(), [['B'], [], ['A'], []])
})

test('a delayed save cannot update a different editor note', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = () => pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  const next = { _id: 'B', body: 'draft', updatedAt: 7, status: 'onHold' }
  h.api.state.editingNote = { ...next }
  await act(async () => pending.resolve())
  assert.deepEqual(h.api.state.editingNote, next)
  assert.equal(h.api.notes.get('A').status, 'completed')
})

test('snippet truncation does not split a surrogate pair', async t => {
  const text = 'x'.repeat(39)
  const h = host(t, [{ _id: 'A', title: 'A', status: 'active', body: text + '😀y' }])
  h.api.config.get = () => 40
  await h.activate()
  await h.command('show')
  const snippet = h.card('A').lastChild.textContent
  assert.ok(snippet.isWellFormed() && snippet.endsWith('...'))
})

test('tags with the same display name have separate React identities', async t => {
  const h = host(t, [{ _id: 'A', status: 'active', tags: ['1', '2', 'unknown'] }])
  h.api.state.tags = { hash: { 1: { name: 'same' }, 2: { name: 'same' } } }
  const errors = t.mock.method(console, 'error')
  await h.activate()
  await h.command('show')
  assert.equal(h.card('Untitled').lastChild.textContent, 'samesameunknown')
  assert.equal(errors.mock.callCount(), 0)
})

test('overlapping pages return each live note just once', async t => {
  const h = host(t)
  let calls = 0
  h.api.localDB.notes.findWithStatus = async (status, { skip }) => {
    if (status !== 'active') return { rows: [], cursor: null }
    if (++calls > 2) throw Error('query budget exceeded')
    if (!skip) return { rows: [{ id: 'A' }], cursor: { skip: 100 } }
    return { rows: [{ id: 'A' }, { id: 'B' }, { doc: { _id: 'deleted', _deleted: true } }], cursor: null }
  }
  await h.activate()
  await h.command('show')
  assert.deepEqual(h.board(), [['A', 'B'], [], [], []])
})

test('a note deleted before the drop is not resurrected on rollback', async t => {
  const h = host(t)
  await h.activate()
  await h.command('show')
  h.api.notes.delete('A')
  await h.drag('A', 'dropped')
  assert.deepEqual(h.api.errors, ['Note not found.'])
  assert.deepEqual(h.api.writes, [])
  assert.deepEqual(h.board(), [['B'], [], [], []])
})

test('an existing external move preserves the saved timestamp and sort order', async t => {
  const h = host(t, [
    { _id: 'A', title: 'A', status: 'active', updatedAt: 1 },
    { _id: 'B', title: 'B', status: 'onHold', updatedAt: 5 }
  ])
  await h.activate()
  await h.command('show')
  const moved = { ...h.api.notes.get('A'), status: 'onHold', updatedAt: 3 }
  h.api.notes.set('A', Object.freeze(moved))
  await h.drag('A', 'onHold')
  assert.deepEqual(h.api.writes, [])
  assert.deepEqual(h.api.state.editingNote, moved)
  assert.deepEqual(h.board()[1], ['B', 'A'])
})

test('multiple failed moves restore the last saved position, not an optimistic one', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = () => pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  await h.drag('A', 'onHold')
  assert.equal(h.api.writes.length, 1)
  await act(async () => pending.reject(Error('conflict')))
  assert.equal(h.api.writes.length, 2)
  assert.deepEqual(h.api.errors, ['conflict', 'conflict'])
  assert.deepEqual(h.board()[0].sort(), ['A', 'B'])
  assert.equal(h.api.notes.get('A').status, 'active')
})

test('a legacy page of missing rows must still advance by the source count', async t => {
  const h = host(t)
  const skips = []
  h.api.localDB.notes.findWithStatus = async (status, { skip }) => {
    if (status !== 'active') return { docs: [] }
    skips.push(skip)
    if (skips.length > 2) throw Error('query budget exceeded')
    if (skip === 100) return { rows: [{ id: 'B' }] }
    return { rows: Array.from({ length: 100 }, (_, i) => ({ id: `missing:${i}` })) }
  }
  await h.activate()
  await h.command('show')
  assert.deepEqual(skips, [0, 100])
  assert.deepEqual(h.board(), [['B'], [], [], []])
})

test('an in-progress editor draft keeps its own content and newer timestamp', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.beforeWrite = () => pending.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  const draft = { body: 'unsaved typing', title: 'renamed', tags: ['t'], pinned: true, updatedAt: h.api.writes[0].updatedAt + 100 }
  Object.assign(h.api.state.editingNote, draft)
  await act(async () => pending.resolve())
  assert.deepEqual(h.api.state.editingNote, { _id: 'A', ...draft, status: 'completed' })
})
