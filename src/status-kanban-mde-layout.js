import React, { useEffect, useState } from 'react'
import StatusKanbanBoard from './status-kanban-board'
import { hideBoard, isBoardOpen, subscribe } from './status-kanban-state'

export default function createStatusKanbanEditorLayout(OriginalEditorLayout) {
  const StatusKanbanEditorLayout = props => {
    const [boardOpen, setBoardOpen] = useState(isBoardOpen())
    const { disabled } = StatusKanbanEditorLayout

    useEffect(() => {
      if (!disabled) return subscribe(setBoardOpen)
    }, [disabled])

    if (disabled || !boardOpen) {
      return <OriginalEditorLayout {...props} />
    }

    return (
      <div className="status-kanban-editor-view">
        <div className="status-kanban-editor-view__header">
          <div className="status-kanban-editor-view__title">Status</div>
          <button className="ui button" onClick={hideBoard}>
            Close
          </button>
        </div>

        <div className="status-kanban-editor-view__body">
          <StatusKanbanBoard onOpenNote={hideBoard} />
        </div>
      </div>
    )
  }

  return StatusKanbanEditorLayout
}
