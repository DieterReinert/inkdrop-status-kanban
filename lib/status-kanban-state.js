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
  ensureStoreSubscription();
  boardOpen = true;
  openedNavigationKey = getNavigationKey();
  emit();
}
function hideBoard() {
  if (!boardOpen) return;
  boardOpen = false;
  openedNavigationKey = null;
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
function ensureStoreSubscription() {
  if (storeUnsubscribe) return;
  storeUnsubscribe = inkdrop.store.subscribe(() => {
    if (!boardOpen) return;
    if (openedNavigationKey !== getNavigationKey()) {
      hideBoard();
    }
  });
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