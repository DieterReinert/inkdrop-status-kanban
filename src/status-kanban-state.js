let boardOpen = false
const listeners = new Set()
let openedNavigationKey = null
let storeUnsubscribe = null

export function isBoardOpen() {
  return boardOpen
}

export function showBoard() {
  if (boardOpen) return
  if (!inkdrop.store) {
    inkdrop.notifications.addError('Status Kanban', {
      detail: 'Inkdrop is not ready yet. Try opening the board again.',
      dismissable: true
    })
    return
  }
  openedNavigationKey = getNavigationKey()
  storeUnsubscribe = inkdrop.store.subscribe(() => {
    if (openedNavigationKey !== getNavigationKey()) hideBoard()
  })
  boardOpen = true
  emit()
}

export function hideBoard() {
  if (!boardOpen) return
  boardOpen = false
  openedNavigationKey = null
  storeUnsubscribe()
  storeUnsubscribe = null
  emit()
}

export function toggleBoard() {
  if (boardOpen) {
    hideBoard()
  } else {
    showBoard()
  }
}

export function subscribe(listener) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

function emit() {
  for (const listener of listeners) {
    listener(boardOpen)
  }
}

function getNavigationKey() {
  const { queryContext } = inkdrop.store.getState()

  return JSON.stringify({
    mode: queryContext?.mode || null,
    bookId: queryContext?.bookId || null,
    tagId: queryContext?.tagId || null,
    status: queryContext?.status || null,
    searchKeyword: queryContext?.searchKeyword || null,
    includeChildren: !!queryContext?.includeChildren
  })
}
