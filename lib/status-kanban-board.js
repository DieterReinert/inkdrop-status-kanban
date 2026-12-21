"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = StatusKanbanBoard;
var _react = _interopRequireWildcard(require("react"));
var cache;
function _interopRequireWildcard(e, t) { if (!t && e && e.__esModule) return e; var r, c, a = Object.defineProperty, n = { __proto__: null, default: e }; if (Object(e) !== e) return n; if (cache || "function" != typeof WeakMap || (cache = new WeakMap()), cache) { if (cache.has(e)) return cache.get(e); cache.set(e, n); } for (c in e) "default" !== c && {}.hasOwnProperty.call(e, c) && ((r = a && Object.getOwnPropertyDescriptor(e, c)) && (r.get || r.set) ? a(n, c, r) : n[c] = e[c]); return n; }
const STATUSES = [{
  value: 'active',
  label: 'Active'
}, {
  value: 'onHold',
  label: 'On Hold'
}, {
  value: 'completed',
  label: 'Completed'
}, {
  value: 'dropped',
  label: 'Dropped'
}];
const PAGE_LIMIT = 100;
// Reopening the board must wait for moves started by the previous mount.
const pendingSaves = new Map();
function StatusKanbanBoard({
  onOpenNote
}) {
  const [columns, setColumns] = (0, _react.useState)(createEmptyColumns);
  const [isLoading, setIsLoading] = (0, _react.useState)(true);
  const [error, setError] = (0, _react.useState)(null);
  const [draggedNoteId, setDraggedNoteId] = (0, _react.useState)(null);
  const [dropTargetStatus, setDropTargetStatus] = (0, _react.useState)(null);
  const [selectedNoteIds, setSelectedNoteIds] = (0, _react.useState)(() => getSelectedNoteIds());
  const [tagsHash, setTagsHash] = (0, _react.useState)(() => getTagsHash());
  const loadIdRef = (0, _react.useRef)(0);
  const dragNoteRef = (0, _react.useRef)(null);
  const snippetLength = inkdrop.config.get('status-kanban.snippetLength') || 160;
  (0, _react.useEffect)(() => {
    const currentLoadId = ++loadIdRef.current;
    setIsLoading(true);
    setError(null);
    loadColumns().then(nextColumns => {
      if (loadIdRef.current !== currentLoadId) return;
      setColumns(nextColumns);
    }).catch(error => {
      if (loadIdRef.current !== currentLoadId) return;
      setError(error.message);
    }).finally(() => {
      if (loadIdRef.current !== currentLoadId) return;
      setIsLoading(false);
    });
    const unsubscribe = inkdrop.store.subscribe(() => {
      setSelectedNoteIds(getSelectedNoteIds());
      setTagsHash(getTagsHash());
    });
    return () => {
      loadIdRef.current++;
      unsubscribe();
    };
  }, []);
  const handleOpenNote = (0, _react.useCallback)(noteId => {
    if (dragNoteRef.current) return;
    inkdrop.commands.dispatch(document.body, 'core:open-note', {
      noteId,
      selectInNoteListBar: true,
      pushState: true
    });
    onOpenNote && onOpenNote(noteId);
  }, [onOpenNote]);
  const handleDragStart = (0, _react.useCallback)((event, note, fromStatus) => {
    dragNoteRef.current = {
      note,
      fromStatus
    };
    setDraggedNoteId(note._id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', note._id);
  }, []);
  const handleDragEnd = (0, _react.useCallback)(() => {
    dragNoteRef.current = null;
    setDraggedNoteId(null);
    setDropTargetStatus(null);
  }, []);
  const handleDragOverColumn = (0, _react.useCallback)((event, status) => {
    if (!dragNoteRef.current) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dropTargetStatus !== status) {
      setDropTargetStatus(status);
    }
  }, [dropTargetStatus]);
  const handleDropOnColumn = (0, _react.useCallback)(async (event, nextStatus) => {
    event.preventDefault();
    const draggedNote = dragNoteRef.current;
    dragNoteRef.current = null;
    setDraggedNoteId(null);
    setDropTargetStatus(null);
    if (!draggedNote || draggedNote.fromStatus === nextStatus) {
      return;
    }
    const {
      note,
      fromStatus
    } = draggedNote;
    const id = note._id;
    const timestamp = Date.now();
    const loadId = loadIdRef.current;
    setColumns(current => moveNoteToStatus(current, id, nextStatus, timestamp));

    // Serialize only moves of this note. Each save carries its last committed
    // position forward, even when several consecutive attempts fail.
    const previous = pendingSaves.get(id) ?? Promise.resolve({
      status: fromStatus,
      updatedAt: note.updatedAt
    });
    const save = previous.then(position => updateNoteStatus(id, nextStatus, timestamp, position));
    pendingSaves.set(id, save);
    const committed = await save;
    if (pendingSaves.get(id) !== save) return;
    pendingSaves.delete(id);
    if (loadIdRef.current === loadId && (committed.status !== nextStatus || committed.updatedAt !== timestamp)) {
      setColumns(current => moveNoteToStatus(current, id, committed.status, committed.updatedAt ?? 0));
    }
  }, []);
  if (isLoading) {
    return /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-note-list-bar-container__empty-state"
    }, "Loading notes...");
  }
  if (error) {
    return /*#__PURE__*/_react.default.createElement("div", {
      className: "ui error message"
    }, /*#__PURE__*/_react.default.createElement("div", {
      className: "header"
    }, "Failed to load status board"), /*#__PURE__*/_react.default.createElement("p", null, error));
  }
  return /*#__PURE__*/_react.default.createElement("div", {
    className: "status-kanban-board"
  }, columns.map(column => /*#__PURE__*/_react.default.createElement("section", {
    key: column.status,
    className: `status-kanban-board__column ${dropTargetStatus === column.status ? 'is-drop-target' : ''}`,
    onDragOver: event => handleDragOverColumn(event, column.status),
    onDragLeave: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setDropTargetStatus(current => current === column.status ? null : current);
      }
    },
    onDrop: event => handleDropOnColumn(event, column.status)
  }, /*#__PURE__*/_react.default.createElement("div", {
    className: "status-kanban-board__column-header"
  }, /*#__PURE__*/_react.default.createElement("span", {
    className: "status-kanban-board__column-title"
  }, column.label), /*#__PURE__*/_react.default.createElement("span", {
    className: "status-kanban-board__column-count"
  }, column.notes.length)), /*#__PURE__*/_react.default.createElement("div", {
    className: "status-kanban-board__cards"
  }, column.notes.length === 0 ? /*#__PURE__*/_react.default.createElement("div", {
    className: "status-kanban-board__empty-column"
  }, "No notes") : column.notes.map(note => {
    const preview = getNotePreview(note.body, snippetLength);
    const tagNames = getTagNames(note.tags, tagsHash);
    const active = selectedNoteIds.includes(note._id);
    return /*#__PURE__*/_react.default.createElement("button", {
      key: note._id,
      type: "button",
      className: `status-kanban-card ${active ? 'is-active' : ''} ${draggedNoteId === note._id ? 'is-dragging' : ''}`,
      draggable: true,
      onClick: () => handleOpenNote(note._id),
      onDragStart: event => handleDragStart(event, note, column.status),
      onDragEnd: handleDragEnd
    }, /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-card__title"
    }, note.title || 'Untitled'), preview && /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-card__snippet"
    }, preview), tagNames.length > 0 && /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-card__tags"
    }, tagNames.map((tagName, index) => /*#__PURE__*/_react.default.createElement("span", {
      key: index,
      className: "status-kanban-card__tag"
    }, tagName))));
  })))));
}
function createEmptyColumns() {
  return STATUSES.map(status => ({
    status: status.value,
    label: status.label,
    notes: []
  }));
}
async function loadColumns() {
  if (pendingSaves.size) await Promise.all(pendingSaves.values());
  const db = getLocalDB();
  const columns = await Promise.all(STATUSES.map(async status => ({
    status: status.value,
    label: status.label,
    notes: await findAllNotesWithStatus(db, status.value)
  })));
  return columns;
}
async function findAllNotesWithStatus(db, status) {
  const docs = new Map();
  let skip = 0;
  let previousIds;
  while (true) {
    const result = await db.notes.findWithStatus(status, {
      limit: PAGE_LIMIT,
      skip,
      sort: [{
        updatedAt: 'desc'
      }],
      includeDocs: true
    });
    const page = result.docs ?? result.rows ?? [];
    const currentDocs = result.docs ?? (await Promise.all(page.map(async row => {
      if (!row || row.value?.deleted) return;
      if (row.doc) return row.doc;
      const id = row.id ?? row._id;
      if (!id) return;
      try {
        return await db.notes.get(id);
      } catch (error) {
        if (!isMissingNote(error)) throw error;
      }
    })));
    for (const doc of currentDocs) {
      if (doc && !doc._deleted) docs.set(doc._id, doc);
    }

    // Inkdrop 6.2+ advances the cursor before dropping deleted notes from rows.
    if (result.cursor === null) break;
    if (result.cursor !== undefined) {
      if (!(result.cursor.skip > skip)) throw new Error('Invalid status query cursor.');
      skip = result.cursor.skip;
    } else {
      if (page.length < PAGE_LIMIT) break;
      const ids = page.map(row => row?.id ?? row?._id ?? row?.doc?._id);
      if (previousIds && ids.every((id, i) => id && id === previousIds[i])) {
        throw new Error('Repeated status query page.');
      }
      previousIds = ids;
      skip += page.length;
    }
  }
  return [...docs.values()].sort(sortNotes);
}
function sortNotes(a, b) {
  if (!!a.pinned !== !!b.pinned) {
    return a.pinned ? -1 : 1;
  }
  return (b.updatedAt || 0) - (a.updatedAt || 0);
}
function getSelectedNoteIds() {
  const {
    noteListBar
  } = inkdrop.store.getState();
  return noteListBar?.selectedNoteIds || [];
}
function getTagsHash() {
  const {
    tags
  } = inkdrop.store.getState();
  return tags?.hash || {};
}
function getTagNames(tagIds = [], tagsHash = {}) {
  return tagIds.map(tagId => tagsHash?.[tagId]?.name || tagId).filter(Boolean);
}
function moveNoteToStatus(columns, noteId, nextStatus, updatedAt = Date.now()) {
  let movedNote = null;
  const nextColumns = columns.map(column => {
    if (!movedNote) {
      const note = column.notes.find(note => note._id === noteId);
      if (note) {
        movedNote = {
          ...note,
          status: nextStatus,
          updatedAt
        };
      }
    }
    return {
      ...column,
      notes: column.notes.filter(note => note._id !== noteId)
    };
  });
  if (!movedNote) {
    return columns;
  }
  return nextColumns.map(column => column.status === nextStatus ? {
    ...column,
    notes: [...column.notes, movedNote].sort(sortNotes)
  } : column);
}
function getNotePreview(body, maxLength) {
  const text = String(body || '').replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*]\([^)]+\)/g, ' ').replace(/\[([^\]]+)]\([^)]+\)/g, '$1').replace(/\[\[([^[\]]+)]]/g, '$1').replace(/^#+\s+/gm, '').replace(/[>*_~-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  const end = /[\uD800-\uDBFF]/.test(text[maxLength - 1]) ? maxLength - 1 : maxLength;
  return `${text.slice(0, end).trim()}...`;
}
function isMissingNote(error) {
  return error.name === 'not_found' || error.status === 404 || error.statusCode === 404;
}
async function updateNoteStatus(noteId, status, timestamp, committed) {
  try {
    const {
      models,
      actions
    } = require('inkdrop');
    const note = await models.Note.loadWithId(noteId).catch(error => {
      if (!isMissingNote(error)) throw error;
    });
    if (!note) {
      // No column owns a deleted note.
      committed = {
        status: null
      };
      throw new Error('Note not found.');
    }
    if (note.status !== status) {
      note.status = status;
      note.updatedAt = timestamp;
      await note.save();
    }

    // An editor failure after save must not undo a committed move.
    committed = {
      status,
      updatedAt: note.updatedAt
    };
    const editor = inkdrop.store.getState().editingNote;
    if (editor?._id === noteId) {
      const patch = editor.updatedAt > note.updatedAt ? {
        status
      } : committed;
      inkdrop.store.dispatch(actions.editingNote.update(patch));
    }
  } catch (error) {
    inkdrop.notifications.addError('Status Kanban', {
      detail: error.message,
      dismissable: true
    });
  }
  return committed;
}
function getLocalDB() {
  if (inkdrop.localDB) {
    return inkdrop.localDB;
  }
  const legacyDB = inkdrop.main?.dataStore?.getLocalDB?.();
  if (legacyDB) {
    return legacyDB;
  }
  throw new Error('Local database is not available.');
}