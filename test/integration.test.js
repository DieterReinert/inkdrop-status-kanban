const { test } = require('node:test')
const assert = require('node:assert/strict')
const { act, createElement } = require('react')
const { host } = require('./host')

test('cancelled drags clear feedback; a click opens exactly one note', async t => {
  const h = host(t)
  await h.activate()
  await h.event(document.querySelector('[aria-label="Open status kanban"]'), 'click')
  const header = h.columns()[2].firstChild
  await h.event(header, 'dragover')
  await h.event(header, 'drop')
  assert.equal(h.api.writes.length, 0)
  await h.event(h.card('A'), 'dragstart')
  await h.event(header, 'dragover')
  await h.event(header, 'dragover')
  assert.ok(document.querySelector('.is-drop-target'))
  await h.event(header, 'dragleave')
  assert.equal(document.querySelectorAll('.is-drop-target').length, 0)
  await h.event(h.card('A'), 'click')
  assert.deepEqual(h.api.opened, [])
  await h.event(h.card('A'), 'dragend')
  assert.equal(document.querySelectorAll('.is-dragging, .is-drop-target').length, 0)
  await h.event(h.card('B'), 'click')
  assert.deepEqual(h.api.opened, [['core:open-note', { noteId: 'B', selectInNoteListBar: true, pushState: true }]])
  assert.equal(h.columns().length, 0)
})

test('releasing over the highlighted column header moves the card, pinned first', async t => {
  const h = host(t, [
    { _id: 'A', title: 'A', status: 'active' },
    { _id: 'B', title: 'B', status: 'completed', updatedAt: 5 },
    { _id: 'C', title: 'C', status: 'completed', pinned: true, updatedAt: 1 },
    { _id: 'D', title: 'D', status: 'completed', updatedAt: 8 }
  ])
  await h.activate()
  await h.command('show')
  assert.deepEqual(h.board()[2], ['C', 'D', 'B'])
  await h.event(h.card('A'), 'dragstart')
  await h.event(h.columns()[2].lastChild, 'dragover')
  await h.event(h.columns()[2].firstChild, 'drop')
  assert.deepEqual(h.board()[2], ['C', 'A', 'D', 'B'])
  assert.equal(h.api.notes.get('A').status, 'completed')
  assert.equal(h.api.state.editingNote.status, 'completed')
})

test('show and hide are idempotent; Close and toggle clean up', async t => {
  const h = host(t)
  await h.activate()
  await h.command('hide')
  await h.command('show')
  const board = h.columns()[0]
  await h.command('show')
  assert.equal(h.api.listeners.size, 2)
  assert.equal(h.columns()[0], board)
  await h.command('toggle')
  assert.equal(h.api.listeners.size, 0)
  await h.command('toggle')
  await h.event(document.querySelector('.status-kanban-editor-view__header button'), 'click')
  assert.equal(h.api.listeners.size, 0)
  assert.equal(document.querySelector('article').textContent, 'Editor')
})

test('when other plugins wrap both components, disabling removes only our behavior', async t => {
  const h = host(t)
  const { registry } = h.api
  registry.EditorLayout = ({ mode }) => createElement('article', null, mode)
  registry.SideBarMenuSectionStatus = ({ menu }) => createElement('span', null, menu)
  await h.activate()
  assert.equal(document.querySelector('article').textContent, 'slim')
  for (const name in registry) {
    const inner = registry[name]
    registry[name] = props => createElement('aside', null, createElement(inner, props))
  }
  await h.render()
  await h.command('show')
  await h.deactivate()
  assert.equal(document.querySelectorAll('aside').length, 2)
  assert.equal(document.querySelector('span').textContent, 'workspace')
  assert.equal(document.querySelectorAll('button').length, 0)
  await h.activate()
  assert.equal(document.querySelectorAll('button').length, 1)
})

test('optional components and missing layouts do not block other layouts', async t => {
  const h = host(t)
  const { registry } = h.api
  delete registry.SideBarMenuSectionStatus
  delete h.layouts['sidebar-workspace-menu']
  const original = ['Before', 'EditorLayout', 'After']
  h.layouts['main:full'] = original
  await h.activate()
  assert.deepEqual(h.layouts['main:full'], original)
  assert.notEqual(h.layouts['main:full'], original)
  await h.command('show')
  assert.equal(h.columns().length, 4)
  await h.deactivate()
  delete registry.EditorLayout
  registry.SideBarMenuSectionStatus = h.api.originals.SideBarMenuSectionStatus
  await h.activate()
  assert.ok(document.querySelector('button'))
})

test('repeated sidebar mutations are marked and the observer disconnects', async t => {
  const h = host(t)
  const disconnect = t.mock.method(MutationObserver.prototype, 'disconnect')
  await h.activate()
  const label = document.querySelector('span')
  for (const [text, marked] of [['Estado', false], ['  StAtus ', true], ['', false]]) {
    label.textContent = text
    await Promise.resolve()
    assert.equal(label.hasAttribute('data-status-kanban-header-label'), marked)
  }
  await h.deactivate()
  assert.equal(disconnect.mock.callCount(), 1)
})

test('opening before the store is ready reports the problem and allows retry', async t => {
  const h = host(t)
  const store = h.api.store
  delete h.api.store
  await h.activate()
  await h.command('show')
  assert.equal(h.api.errors.length, 1)
  assert.equal(h.columns().length, 0)
  h.api.store = store
  await h.command('show')
  assert.equal(h.columns().length, 4)
})

test('a failed editor dispatch cannot roll back an already persisted status', async t => {
  const h = host(t)
  h.api.store.dispatch = () => { throw Error('editor closed') }
  await h.activate()
  await h.command('show')
  await h.drag('A', 'onHold')
  assert.equal(h.api.notes.get('A').status, 'onHold')
  assert.deepEqual(h.api.errors, ['editor closed'])
  assert.deepEqual(h.board(), [['B'], ['A'], [], []])
})

test('a stale load cannot dismiss the loading indicator for a pending query', async t => {
  const h = host(t)
  h.api.strict = true
  const current = Promise.withResolvers()
  let activeQueries = 0
  h.api.localDB.notes.findWithStatus = async status => {
    if (status === 'active' && ++activeQueries === 2) return current.promise
    return { docs: [] }
  }
  await h.activate()
  await h.command('show')
  assert.match(document.body.textContent, /Loading/)
  await act(async () => current.resolve({ docs: [h.api.notes.get('A')] }))
  assert.deepEqual(h.board()[0], ['A'])
})

test('old results and errors cannot replace a newer Strict Mode load', async t => {
  const h = host(t)
  h.api.strict = true
  await h.activate()
  const db = h.api.localDB.notes
  const find = db.findWithStatus
  for (const reject of [false, true]) {
    const old = Promise.withResolvers()
    let first = true
    db.findWithStatus = (status, opts) => {
      if (first) {
        first = false
        return old.promise
      }
      return find(status, opts)
    }
    await h.command('show')
    assert.deepEqual(h.board(), [['A', 'B'], [], [], []])
    await act(async () => reject ? old.reject(Error('stale')) : old.resolve({ docs: [] }))
    assert.deepEqual(h.board(), [['A', 'B'], [], [], []])
    await h.command('hide')
  }
})

test('a failed query or unavailable database recovers on reopening', async t => {
  const h = host(t)
  const db = h.api.localDB
  delete h.api.localDB
  await h.activate()
  await h.command('show')
  assert.match(document.body.textContent, /database is not available/)
  await h.command('hide')
  h.api.localDB = db
  const find = db.notes.findWithStatus
  db.notes.findWithStatus = async (status, opts) => {
    if (status === 'onHold') throw Error('index unavailable')
    return find(status, opts)
  }
  await h.command('show')
  assert.match(document.body.textContent, /index unavailable/)
  await h.command('hide')
  db.notes.findWithStatus = find
  await h.command('show')
  assert.equal(h.columns().length, 4)
})

test('a repeated full legacy page cannot loop forever', async t => {
  const h = host(t)
  let calls = 0
  h.api.localDB.notes.findWithStatus = async status => {
    if (status !== 'active') return { docs: [] }
    if (++calls > 2) throw Error('query budget exceeded')
    return { docs: Array.from({ length: 100 }, (_, i) => ({ _id: `id${i}` })) }
  }
  await h.activate()
  await h.command('show')
  assert.equal(calls, 2)
  assert.match(document.body.textContent, /repeated/i)
})

test('a retired board discards an outstanding query failure', async t => {
  const h = host(t)
  const pending = Promise.withResolvers()
  h.api.localDB.notes.findWithStatus = () => pending.promise
  await h.activate()
  await h.command('show')
  await h.deactivate()
  let handled = false
  await act(async () => pending.reject({ get message() { handled = true; return 'offline' } }))
  assert.equal(handled, false)
  assert.equal(h.api.listeners.size, 0)
  assert.equal(h.columns().length, 0)
})

test('a failed first move cannot undo a queued second move while it saves', async t => {
  const h = host(t)
  const first = Promise.withResolvers()
  const second = Promise.withResolvers()
  h.api.beforeWrite = doc => doc.status === 'completed' ? first.promise : second.promise
  await h.activate()
  await h.command('show')
  await h.drag('A', 'completed')
  await h.drag('A', 'dropped')
  await act(async () => first.reject(Error('conflict')))
  assert.deepEqual(h.board()[3], ['A'])
  await act(async () => second.resolve())
  assert.equal(h.api.notes.get('A').status, 'dropped')
  assert.deepEqual(h.api.errors, ['conflict'])
})
