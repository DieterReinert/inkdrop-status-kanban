import createStatusKanbanEditorLayout from './status-kanban-mde-layout'
import createStatusKanbanStatusSection from './status-kanban-status-section'
import { hideBoard, showBoard, toggleBoard } from './status-kanban-state'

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
    }
  }
}

module.exports = new Plugin()
