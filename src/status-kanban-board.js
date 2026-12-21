import React, { useCallback, useEffect, useRef, useState } from 'react'

const STATUSES = [
  {
    value: 'active',
    label: 'Active'
  },
  {
    value: 'onHold',
    label: 'On Hold'
  },
  {
    value: 'completed',
    label: 'Completed'
  },
  {
    value: 'dropped',
    label: 'Dropped'
  }
]
const PAGE_LIMIT = 100

export default function StatusKanbanBoard({ onOpenNote }) {
  const [columns, setColumns] = useState(createEmptyColumns)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [draggedNoteId, setDraggedNoteId] = useState(null)
  const [dropTargetStatus, setDropTargetStatus] = useState(null)
  const [selectedNoteIds, setSelectedNoteIds] = useState(() =>
    getSelectedNoteIds()
  )
  const [tagsHash, setTagsHash] = useState(() => getTagsHash())
  const loadIdRef = useRef(0)
  const dragNoteRef = useRef(null)
  const snippetLength = inkdrop.config.get('status-kanban.snippetLength') || 160

  useEffect(() => {
    let cancelled = false
    const currentLoadId = ++loadIdRef.current

    setIsLoading(true)
    setError(null)

    loadColumns()
      .then(nextColumns => {
        if (cancelled || loadIdRef.current !== currentLoadId) return
        setColumns(nextColumns)
      })
      .catch(error => {
        if (cancelled || loadIdRef.current !== currentLoadId) return
        setError(error.message)
      })
      .finally(() => {
        if (cancelled || loadIdRef.current !== currentLoadId) return
        setIsLoading(false)
      })

    const unsubscribe = inkdrop.store.subscribe(() => {
      setSelectedNoteIds(getSelectedNoteIds())
      setTagsHash(getTagsHash())
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const handleOpenNote = useCallback(
    noteId => {
      if (dragNoteRef.current) return

      inkdrop.commands.dispatch(document.body, 'core:open-note', {
        noteId,
        selectInNoteListBar: true,
        pushState: true
      })
      onOpenNote && onOpenNote(noteId)
    },
    [onOpenNote]
  )

  const handleDragStart = useCallback((event, noteId, fromStatus) => {
    dragNoteRef.current = {
      noteId,
      fromStatus
    }
    setDraggedNoteId(noteId)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', noteId)
  }, [])

  const handleDragEnd = useCallback(() => {
    dragNoteRef.current = null
    setDraggedNoteId(null)
    setDropTargetStatus(null)
  }, [])

  const handleDragOverColumn = useCallback((event, status) => {
    if (!dragNoteRef.current) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (dropTargetStatus !== status) {
      setDropTargetStatus(status)
    }
  }, [dropTargetStatus])

  const handleDropOnColumn = useCallback(
    async (event, nextStatus) => {
      event.preventDefault()

      const draggedNote = dragNoteRef.current
      dragNoteRef.current = null
      setDraggedNoteId(null)
      setDropTargetStatus(null)

      if (!draggedNote || draggedNote.fromStatus === nextStatus) {
        return
      }

      const previousColumns = columns
      setColumns(moveNoteToStatus(columns, draggedNote.noteId, nextStatus))

      try {
        await updateNoteStatus(draggedNote.noteId, nextStatus)
      } catch (error) {
        setColumns(previousColumns)
        inkdrop.notifications.addError('Status Kanban', {
          detail: error.message,
          dismissable: true
        })
      }
    },
    [columns]
  )

  if (isLoading) {
    return (
      <div className="status-kanban-note-list-bar-container__empty-state">
        Loading notes...
      </div>
    )
  }

  if (error) {
    return (
      <div className="ui error message">
        <div className="header">Failed to load status board</div>
        <p>{error}</p>
      </div>
    )
  }

  return (
    <div className="status-kanban-board">
      {columns.map(column => (
        <section
          key={column.status}
          className={`status-kanban-board__column ${
            dropTargetStatus === column.status ? 'is-drop-target' : ''
          }`}
        >
          <div className="status-kanban-board__column-header">
            <span className="status-kanban-board__column-title">
              {column.label}
            </span>
            <span className="status-kanban-board__column-count">
              {column.notes.length}
            </span>
          </div>

          <div
            className="status-kanban-board__cards"
            onDragOver={event => handleDragOverColumn(event, column.status)}
            onDrop={event => handleDropOnColumn(event, column.status)}
          >
            {column.notes.length === 0 ? (
              <div className="status-kanban-board__empty-column">No notes</div>
            ) : (
              column.notes.map(note => {
                const preview = getNotePreview(note.body, snippetLength)
                const tagNames = getTagNames(note.tags, tagsHash)
                const active = selectedNoteIds.includes(note._id)

                return (
                  <button
                    key={note._id}
                    type="button"
                    className={`status-kanban-card ${
                      active ? 'is-active' : ''
                    } ${draggedNoteId === note._id ? 'is-dragging' : ''}`}
                    draggable
                    onClick={() => handleOpenNote(note._id)}
                    onDragStart={event =>
                      handleDragStart(event, note._id, column.status)
                    }
                    onDragEnd={handleDragEnd}
                  >
                    <div className="status-kanban-card__title">
                      {note.title || 'Untitled'}
                    </div>
                    {preview && (
                      <div className="status-kanban-card__snippet">{preview}</div>
                    )}
                    {tagNames.length > 0 && (
                      <div className="status-kanban-card__tags">
                        {tagNames.map(tagName => (
                          <span
                            key={`${note._id}-${tagName}`}
                            className="status-kanban-card__tag"
                          >
                            {tagName}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </section>
      ))}
    </div>
  )
}

function createEmptyColumns() {
  return STATUSES.map(status => ({
    status: status.value,
    label: status.label,
    notes: []
  }))
}

async function loadColumns() {
  const db = getLocalDB()
  const columns = await Promise.all(
    STATUSES.map(async status => ({
      status: status.value,
      label: status.label,
      notes: await findAllNotesWithStatus(db, status.value)
    }))
  )

  return columns
}

async function findAllNotesWithStatus(db, status) {
  const docs = []
  let skip = 0

  while (true) {
    const result = await db.notes.findWithStatus(status, {
      limit: PAGE_LIMIT,
      skip,
      sort: [{ updatedAt: 'desc' }],
      includeDocs: true
    })
    const currentDocs = result.docs ?? await Promise.all(
      (result.rows ?? []).map(row => {
        if (row.doc) return row.doc
        const id = row.id ?? row._id
        return id && db.notes.get(id)
      })
    )

    docs.push(...currentDocs.filter(Boolean))

    // Inkdrop 6.2+ advances the cursor before dropping deleted notes from rows.
    if (result.cursor === null) break
    if (result.cursor?.skip > skip) {
      skip = result.cursor.skip
    } else {
      if (currentDocs.length < PAGE_LIMIT) break
      skip += currentDocs.length
    }
  }

  return docs.sort(sortNotes)
}

function sortNotes(a, b) {
  if (!!a.pinned !== !!b.pinned) {
    return a.pinned ? -1 : 1
  }

  return (b.updatedAt || 0) - (a.updatedAt || 0)
}

function getSelectedNoteIds() {
  const { noteListBar } = inkdrop.store.getState()
  return noteListBar?.selectedNoteIds || []
}

function getTagsHash() {
  const { tags } = inkdrop.store.getState()
  return tags?.hash || {}
}

function getTagNames(tagIds = [], tagsHash = {}) {
  return tagIds.map(tagId => tagsHash?.[tagId]?.name || tagId).filter(Boolean)
}

function moveNoteToStatus(columns, noteId, nextStatus) {
  let movedNote = null

  const nextColumns = columns.map(column => {
    if (!movedNote) {
      const note = column.notes.find(note => note._id === noteId)
      if (note) {
        movedNote = {
          ...note,
          status: nextStatus,
          updatedAt: Date.now()
        }
      }
    }

    return {
      ...column,
      notes: column.notes.filter(note => note._id !== noteId)
    }
  })

  if (!movedNote) {
    return columns
  }

  return nextColumns.map(column =>
    column.status === nextStatus
      ? {
          ...column,
          notes: [...column.notes, movedNote].sort(sortNotes)
        }
      : column
  )
}

function getNotePreview(body, maxLength) {
  const text = String(body || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1')
    .replace(/\[\[([^[\]]+)]]/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/[>*_~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!text) return ''
  if (text.length <= maxLength) return text

  return `${text.slice(0, maxLength).trim()}...`
}

async function updateNoteStatus(noteId, status) {
  const currentNoteId = inkdrop.store.getState().editingNote?._id
  const timestamp = Date.now()
  const { Note } = require('inkdrop').models
  const note = await Note.loadWithId(noteId)

  if (!note) {
    throw new Error('Note not found.')
  }

  if (note.status === status) {
    return
  }

  note.status = status
  note.updatedAt = timestamp
  await note.save()

  if (currentNoteId === noteId) {
    const { actions } = require('inkdrop')

    inkdrop.store.dispatch(
      actions.editingNote.update({
        status,
        updatedAt: timestamp
      })
    )
  }
}

function getLocalDB() {
  if (inkdrop.localDB) {
    return inkdrop.localDB
  }

  const legacyDB = inkdrop.main?.dataStore?.getLocalDB?.()

  if (legacyDB) {
    return legacyDB
  }

  throw new Error('Local database is not available.')
}
