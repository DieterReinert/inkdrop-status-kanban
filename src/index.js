import createStatusKanbanEditorLayout from './status-kanban-mde-layout'
import createStatusKanbanStatusSection from './status-kanban-status-section'
import { hideBoard, showBoard, toggleBoard } from './status-kanban-state'

// Inkdrop v6 does not redraw a layout when a component class is re-registered,
// so set each layout that holds the editor again to pick up the new class.
function refreshEditorLayouts() {
  for (const name of ['main:full', 'main:slim', 'main:distraction-free']) {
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

    refreshEditorLayouts()

    this.sub = inkdrop.commands.add(document.body, {
      'status-kanban:show': showBoard,
      'status-kanban:hide': hideBoard,
      'status-kanban:toggle': toggleBoard
    })
  }

  deactivate() {
    hideBoard()

    if (this.sub) {
      this.sub.dispose()
      this.sub = null
    }

    if (this.originalStatusSection) {
      inkdrop.components.registerClass(
        this.originalStatusSection,
        'SideBarMenuSectionStatus'
      )
    }

    if (this.originalEditorLayout) {
      inkdrop.components.registerClass(this.originalEditorLayout, 'EditorLayout')
      refreshEditorLayouts()
    }
  }
}

module.exports = new Plugin()
