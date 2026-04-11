"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createStatusKanbanStatusSection;
var _react = _interopRequireWildcard(require("react"));
var _statusKanbanState = require("./status-kanban-state");
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function createStatusKanbanStatusSection(OriginalStatusSection) {
  const StatusKanbanStatusSection = props => {
    const rootRef = (0, _react.useRef)(null);
    const handleClick = (0, _react.useCallback)(() => {
      (0, _statusKanbanState.showBoard)();
    }, []);
    (0, _react.useEffect)(() => {
      const root = rootRef.current;
      if (!root) return;
      markStatusLabel(root);
      const observer = new MutationObserver(() => {
        markStatusLabel(root);
      });
      observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true
      });
      return () => observer.disconnect();
    }, []);
    return /*#__PURE__*/_react.default.createElement("div", {
      className: "status-kanban-status-section",
      ref: rootRef
    }, /*#__PURE__*/_react.default.createElement(OriginalStatusSection, props), /*#__PURE__*/_react.default.createElement("button", {
      type: "button",
      className: "status-kanban-status-section__button",
      "aria-label": "Open status kanban",
      onClick: handleClick
    }));
  };
  return StatusKanbanStatusSection;
}
function markStatusLabel(root) {
  const elements = root.querySelectorAll('*');
  for (const element of elements) {
    if (element.children.length === 0 && normalizeText(element.textContent || '') === 'status') {
      element.setAttribute('data-status-kanban-header-label', 'true');
    } else if (element.hasAttribute('data-status-kanban-header-label')) {
      element.removeAttribute('data-status-kanban-header-label');
    }
  }
}
function normalizeText(value) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}