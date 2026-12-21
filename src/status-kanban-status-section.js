import React, { useCallback, useEffect, useRef } from 'react'
import { showBoard } from './status-kanban-state'

export default function createStatusKanbanStatusSection(OriginalStatusSection) {
  const StatusKanbanStatusSection = props => {
    const rootRef = useRef(null)
    const { disabled } = StatusKanbanStatusSection
    const handleClick = useCallback(() => {
      showBoard()
    }, [])

    useEffect(() => {
      const root = rootRef.current
      if (!root) return

      markStatusLabel(root)

      const observer = new MutationObserver(() => {
        markStatusLabel(root)
      })
      observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true
      })

      return () => observer.disconnect()
    }, [disabled])

    if (disabled) return <OriginalStatusSection {...props} />

    return (
      <div className="status-kanban-status-section" ref={rootRef}>
        <OriginalStatusSection {...props} />
        <button
          type="button"
          className="status-kanban-status-section__button"
          aria-label="Open status kanban"
          onClick={handleClick}
        />
      </div>
    )
  }

  return StatusKanbanStatusSection
}

function markStatusLabel(root) {
  const elements = root.querySelectorAll('*')

  for (const element of elements) {
    if (
      element.children.length === 0 &&
      normalizeText(element.textContent || '') === 'status'
    ) {
      element.setAttribute('data-status-kanban-header-label', 'true')
    } else if (element.hasAttribute('data-status-kanban-header-label')) {
      element.removeAttribute('data-status-kanban-header-label')
    }
  }
}

function normalizeText(value) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}
