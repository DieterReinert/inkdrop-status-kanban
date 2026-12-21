"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createStatusKanbanEditorLayout;
var _react = _interopRequireWildcard(require("react"));
var _statusKanbanBoard = _interopRequireDefault(require("./status-kanban-board"));
var _statusKanbanState = require("./status-kanban-state");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
var cache;
function _interopRequireWildcard(e, t) { if (!t && e && e.__esModule) return e; var r, c, a = Object.defineProperty, n = { __proto__: null, default: e }; if (Object(e) !== e) return n; if (cache || "function" != typeof WeakMap || (cache = new WeakMap()), cache) { if (cache.has(e)) return cache.get(e); cache.set(e, n); } for (c in e) "default" !== c && {}.hasOwnProperty.call(e, c) && ((r = a && Object.getOwnPropertyDescriptor(e, c)) && (r.get || r.set) ? a(n, c, r) : n[c] = e[c]); return n; }
function createStatusKanbanEditorLayout(OriginalEditorLayout) {
  const StatusKanbanEditorLayout = props => {
    const [boardOpen, setBoardOpen] = (0, _react.useState)((0, _statusKanbanState.isBoardOpen)());
    const {
      disabled
    } = StatusKanbanEditorLayout;
    (0, _react.useEffect)(() => {
      if (!disabled) return (0, _statusKanbanState.subscribe)(setBoardOpen);
    }, [disabled]);
    if (disabled || !boardOpen) {
      return /*#__PURE__*/_react.default.createElement(OriginalEditorLayout, props);
    }
    return /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-editor-view"
    }, /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-editor-view__header"
    }, /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-editor-view__title"
    }, "Status"), /*#__PURE__*/_react.default.createElement("button", {
      className: "ui button",
      onClick: _statusKanbanState.hideBoard
    }, "Close")), /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-editor-view__body"
    }, /*#__PURE__*/_react.default.createElement(_statusKanbanBoard.default, {
      onOpenNote: _statusKanbanState.hideBoard
    })));
  };
  return StatusKanbanEditorLayout;
}