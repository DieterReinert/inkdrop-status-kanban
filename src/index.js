import createStatusKanbanEditorLayout from './status-kanban-mde-layout'
import createStatusKanbanStatusSection from './status-kanban-status-section'
import { hideBoard, showBoard, toggleBoard } from './status-kanban-state'

// Inkdrop v6 caches the editor and sidebar menus independently of the registry.
function refreshKanbanLayouts() {
  for (const name of [
    'main:full',
    'main:slim',
    'main:distraction-free',
    'sidebar-menu',
    'sidebar-workspace-menu'
  ]) {
    const components = inkdrop.layouts.getLayout(name)
    if (components) {
      inkdrop.layouts.setLayout(name, [...components])
    }
  }
}

class Plugin {
  originalEditorLayout = null
  originalStatusSection = null
  statusKanbanEditorLayout = null
  statusKanbanStatusSection = null

  config = {
    snippetLength: {
      title: 'Snippet length',
      type: 'integer',
      description: 'Show this many body characters on each kanban card.',
      default: 160,
      minimum: 40
    }
  }

  activate() {
    if (this.sub) return

    this.originalEditorLayout = inkdrop.components.getComponentClass('EditorLayout')
    this.originalStatusSection = inkdrop.components.getComponentClass(
      'SideBarMenuSectionStatus'
    )

    if (this.originalEditorLayout) {
      this.statusKanbanEditorLayout = createStatusKanbanEditorLayout(
        this.originalEditorLayout
      )
      inkdrop.components.registerClass(
        this.statusKanbanEditorLayout,
        'EditorLayout'
      )
    }

    if (this.originalStatusSection) {
      this.statusKanbanStatusSection = createStatusKanbanStatusSection(
        this.originalStatusSection
      )
      inkdrop.components.registerClass(
        this.statusKanbanStatusSection,
        'SideBarMenuSectionStatus'
      )
    }

    refreshKanbanLayouts()

    this.sub = inkdrop.commands.add(document.body, {
      'status-kanban:show': showBoard,
      'status-kanban:hide': hideBoard,
      'status-kanban:toggle': toggleBoard
    })
  }

  deactivate() {
    if (!this.sub) return
    hideBoard()
    this.sub.dispose()
    this.sub = null

    // A later plugin may still render our wrapper inside its own component.
    for (const [name, wrapper, original] of [
      ['SideBarMenuSectionStatus', this.statusKanbanStatusSection, this.originalStatusSection],
      ['EditorLayout', this.statusKanbanEditorLayout, this.originalEditorLayout]
    ]) {
      if (!wrapper) continue
      wrapper.disabled = true
      if (inkdrop.components.getComponentClass(name) === wrapper) {
        inkdrop.components.registerClass(original, name)
      }
    }

    this.originalStatusSection = this.statusKanbanStatusSection = null
    this.originalEditorLayout = this.statusKanbanEditorLayout = null
    refreshKanbanLayouts()
  }
}

module.exports = new Plugin()
