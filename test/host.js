const { registerHooks } = require('node:module')
const { pathToFileURL } = require('node:url')
const { JSDOM } = require('jsdom')
const { act, createElement, StrictMode } = require('react')
const { createRoot } = require('react-dom/client')

// The desktop app supplies this module. Keep real React and the packaged plugin.
registerHooks({
  resolve(name, context, next) {
    if (name === 'inkdrop') return { url: pathToFileURL(__filename).href, shortCircuit: true }
    return next(name, context)
  }
})

const plugin = require('..')
const models = {
  Note: {
    async loadWithId(id) {
      const doc = inkdrop.notes.get(id)
      if (!doc) return null
      return { ...doc, save() { return inkdrop.save(this) } }
    }
  }
}

const actions = { editingNote: { update: patch => patch } }
const statuses = ['active', 'onHold', 'completed', 'dropped']

function host(t, docs = ['A', 'B'].map(_id => ({ _id, title: _id, status: 'active' }))) {
  const { window } = new JSDOM('<main></main>')
  Object.assign(global, { window, document: window.document, MutationObserver: window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true })
  const root = createRoot(document.querySelector('main'))
  const listeners = new Set()
  const state = { queryContext: { bookId: 'book:1' }, editingNote: { ...docs[0] } }
  const originals = {
    EditorLayout: () => createElement('article', null, 'Editor'),
    SideBarMenuSectionStatus: () => createElement('span', null, 'Status')
  }
  const registry = { ...originals }
  const layouts = {
    'main:full': ['EditorLayout'],
    'main:slim': ['EditorLayout'],
    'main:distraction-free': ['EditorLayout'],
    'sidebar-menu': ['SideBarMenuSectionStatus'],
    'sidebar-workspace-menu': ['SideBarMenuSectionStatus']
  }
  const notes = new Map(docs.map(note => [note._id, Object.freeze(note)]))
  const errors = [], writes = [], opened = [], commands = new Set()
  const api = global.inkdrop = {
    notes, state, listeners, errors, writes, opened, registry, originals,
    config: { get: () => undefined },
    notifications: { addError: (_, { detail }) => errors.push(detail) },
    components: {
      getComponentClass: name => registry[name],
      registerClass: (component, name) => { registry[name] = component }
    },
    commands: {
      add(_, handlers) {
        commands.add(handlers)
        return { dispose: () => commands.delete(handlers) }
      },
      dispatch: (_, name, args) => opened.push([name, args])
    },
    layouts: {
      getLayout: name => layouts[name],
      setLayout: (name, list) => { layouts[name] = list }
    },
    store: {
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
      getState: () => state,
      dispatch: patch => Object.assign(state.editingNote, patch)
    },
    localDB: { notes: {
      async findWithStatus(status, { skip, limit }) {
        const page = [...notes.values()].filter(n => n.status === status).slice(skip, skip + limit)
        return { rows: page.map(doc => ({ doc })), cursor: page.length < limit ? null : { skip: skip + limit } }
      },
      async get(id) { return notes.get(id) }
    } },
    async save(note) {
      const doc = { ...note }
      delete doc.save
      writes.push(doc)
      await api.beforeWrite?.(doc)
      notes.set(doc._id, Object.freeze(doc))
    }
  }
  const render = () => root.render(createElement(api.strict ? StrictMode : 'div', null,
    registry.SideBarMenuSectionStatus && createElement(registry.SideBarMenuSectionStatus, { menu: 'workspace' }),
    registry.EditorLayout && createElement(registry.EditorLayout, { mode: 'slim' })))
  const command = name => act(async () => {
    for (const handlers of commands) handlers['status-kanban:' + name]()
  })
  const columns = () => [...document.querySelectorAll('section')]
  const titles = column => [...column.querySelectorAll('.status-kanban-card__title')].map(el => el.textContent)
  const card = title => [...document.querySelectorAll('.status-kanban-card')].find(el => el.firstChild.textContent === title)
  const event = (target, type) => act(async () => {
    const e = new window.Event(type, { bubbles: true, cancelable: true })
    e.dataTransfer = { setData() {} }
    target.dispatchEvent(e)
  })
  const drag = async (title, status) => {
    const source = card(title)
    const destination = columns()[statuses.indexOf(status)].lastChild
    await event(source, 'dragstart')
    await event(destination, 'dragover')
    await event(destination, 'drop')
  }
  t.after(async () => {
    await act(async () => { plugin.deactivate(); root.unmount() })
    window.close()
    for (const name of ['window', 'document', 'MutationObserver', 'IS_REACT_ACT_ENVIRONMENT', 'inkdrop']) delete global[name]
  })
  return {
    api, command, commands, layouts, card, columns, drag, event,
    board: () => columns().map(titles),
    render: () => act(async () => render()),
    activate: () => act(async () => { plugin.activate(); render() }),
    deactivate: () => act(async () => { plugin.deactivate(); render() }),
    notify: () => act(async () => { for (const fn of [...listeners]) fn() })
  }
}

module.exports = { host, models, actions, statuses }
