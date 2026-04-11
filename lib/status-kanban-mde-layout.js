"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createStatusKanbanEditorLayout;
var _react = _interopRequireWildcard(require("react"));
var _statusKanbanBoard = _interopRequireDefault(require("./status-kanban-board"));
var _statusKanbanState = require("./status-kanban-state");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function createStatusKanbanEditorLayout(OriginalEditorLayout) {
  const StatusKanbanEditorLayout = props => {
    const [boardOpen, setBoardOpen] = (0, _react.useState)((0, _statusKanbanState.isBoardOpen)());
    (0, _react.useEffect)(() => (0, _statusKanbanState.subscribe)(setBoardOpen), []);
    if (!boardOpen) {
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