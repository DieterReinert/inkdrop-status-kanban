"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createStatusKanbanStatusSection;
var _react = _interopRequireWildcard(require("react"));
var _statusKanbanState = require("./status-kanban-state");
var cache;
function _interopRequireWildcard(e, t) { if (!t && e && e.__esModule) return e; var r, c, a = Object.defineProperty, n = { __proto__: null, default: e }; if (Object(e) !== e) return n; if (cache || "function" != typeof WeakMap || (cache = new WeakMap()), cache) { if (cache.has(e)) return cache.get(e); cache.set(e, n); } for (c in e) "default" !== c && {}.hasOwnProperty.call(e, c) && ((r = a && Object.getOwnPropertyDescriptor(e, c)) && (r.get || r.set) ? a(n, c, r) : n[c] = e[c]); return n; }
function createStatusKanbanStatusSection(OriginalStatusSection) {
  const StatusKanbanStatusSection = props => {
    const rootRef = (0, _react.useRef)(null);
    const {
      disabled
    } = StatusKanbanStatusSection;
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
    }, [disabled]);
    if (disabled) return /*#__PURE__*/_react.default.createElement(OriginalStatusSection, props);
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