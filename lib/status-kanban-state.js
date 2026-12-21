"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.hideBoard = hideBoard;
exports.isBoardOpen = isBoardOpen;
exports.showBoard = showBoard;
exports.subscribe = subscribe;
exports.toggleBoard = toggleBoard;
let boardOpen = false;
const listeners = new Set();
let openedNavigationKey = null;
let storeUnsubscribe = null;
function isBoardOpen() {
  return boardOpen;
}
function showBoard() {
  if (boardOpen) return;
  if (!inkdrop.store) {
    inkdrop.notifications.addError('Status Kanban', {
      detail: 'Inkdrop is not ready yet. Try opening the board again.',
      dismissable: true
    });
    return;
  }
  openedNavigationKey = getNavigationKey();
  storeUnsubscribe = inkdrop.store.subscribe(() => {
    if (openedNavigationKey !== getNavigationKey()) hideBoard();
  });
  boardOpen = true;
  emit();
}
function hideBoard() {
  if (!boardOpen) return;
  boardOpen = false;
  openedNavigationKey = null;
  storeUnsubscribe();
  storeUnsubscribe = null;
  emit();
}
function toggleBoard() {
  if (boardOpen) {
    hideBoard();
  } else {
    showBoard();
  }
}
function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function emit() {
  for (const listener of listeners) {
    listener(boardOpen);
  }
}
function getNavigationKey() {
  const {
    queryContext
  } = inkdrop.store.getState();
  return JSON.stringify({
    mode: queryContext?.mode || null,
    bookId: queryContext?.bookId || null,
    tagId: queryContext?.tagId || null,
    status: queryContext?.status || null,
    searchKeyword: queryContext?.searchKeyword || null,
    includeChildren: !!queryContext?.includeChildren
  });
}