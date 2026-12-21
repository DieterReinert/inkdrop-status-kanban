"use strict";

var _statusKanbanMdeLayout = _interopRequireDefault(require("./status-kanban-mde-layout"));
var _statusKanbanStatusSection = _interopRequireDefault(require("./status-kanban-status-section"));
var _statusKanbanState = require("./status-kanban-state");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, e) { if ("object" != typeof t && "function" != typeof t || !t) return t; for (var i, o, r = _toPrimitive.call, n = "undefined" != typeof Symbol && null != (i = t[Symbol.toPrimitive]), f = n ? 1 : 2; f--;) if ((n || "function" == typeof (i = "string" === e == !f ? t.valueOf : t.toString)) && ("object" != typeof (o = n ? r.call(i, t, e || "default") : r.call(i, t)) && "function" != typeof o || !o)) return o; throw new TypeError(n ? "@@toPrimitive must return a primitive value." : "Cannot convert object to primitive value"); }
// Inkdrop v6 caches the editor and sidebar menus independently of the registry.
function refreshKanbanLayouts() {
  for (const name of ['main:full', 'main:slim', 'main:distraction-free', 'sidebar-menu', 'sidebar-workspace-menu']) {
    const components = inkdrop.layouts.getLayout(name);
    if (components) {
      inkdrop.layouts.setLayout(name, [...components]);
    }
  }
}
class Plugin {
  constructor() {
    _defineProperty(this, "originalEditorLayout", null);
    _defineProperty(this, "originalStatusSection", null);
    _defineProperty(this, "statusKanbanEditorLayout", null);
    _defineProperty(this, "statusKanbanStatusSection", null);
    _defineProperty(this, "config", {
      snippetLength: {
        title: 'Snippet length',
        type: 'integer',
        description: 'Show this many body characters on each kanban card.',
        default: 160,
        minimum: 40
      }
    });
  }
  activate() {
    if (this.sub) return;
    this.originalEditorLayout = inkdrop.components.getComponentClass('EditorLayout');
    this.originalStatusSection = inkdrop.components.getComponentClass('SideBarMenuSectionStatus');
    if (this.originalEditorLayout) {
      this.statusKanbanEditorLayout = (0, _statusKanbanMdeLayout.default)(this.originalEditorLayout);
      inkdrop.components.registerClass(this.statusKanbanEditorLayout, 'EditorLayout');
    }
    if (this.originalStatusSection) {
      this.statusKanbanStatusSection = (0, _statusKanbanStatusSection.default)(this.originalStatusSection);
      inkdrop.components.registerClass(this.statusKanbanStatusSection, 'SideBarMenuSectionStatus');
    }
    refreshKanbanLayouts();
    this.sub = inkdrop.commands.add(document.body, {
      'status-kanban:show': _statusKanbanState.showBoard,
      'status-kanban:hide': _statusKanbanState.hideBoard,
      'status-kanban:toggle': _statusKanbanState.toggleBoard
    });
  }
  deactivate() {
    if (!this.sub) return;
    (0, _statusKanbanState.hideBoard)();
    this.sub.dispose();
    this.sub = null;

    // A later plugin may still render our wrapper inside its own component.
    for (const [name, wrapper, original] of [['SideBarMenuSectionStatus', this.statusKanbanStatusSection, this.originalStatusSection], ['EditorLayout', this.statusKanbanEditorLayout, this.originalEditorLayout]]) {
      if (!wrapper) continue;
      wrapper.disabled = true;
      if (inkdrop.components.getComponentClass(name) === wrapper) {
        inkdrop.components.registerClass(original, name);
      }
    }
    this.originalStatusSection = this.statusKanbanStatusSection = null;
    this.originalEditorLayout = this.statusKanbanEditorLayout = null;
    refreshKanbanLayouts();
  }
}
module.exports = new Plugin();