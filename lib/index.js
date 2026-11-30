"use strict";

var _statusKanbanMdeLayout = _interopRequireDefault(require("./status-kanban-mde-layout"));
var _statusKanbanStatusSection = _interopRequireDefault(require("./status-kanban-status-section"));
var _statusKanbanState = require("./status-kanban-state");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); }
// Inkdrop v6 does not redraw a layout when a component class is re-registered,
// so set each layout that holds the editor again to pick up the new class.
function refreshEditorLayouts() {
  for (const name of ['main:full', 'main:slim', 'main:distraction-free']) {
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
    refreshEditorLayouts();

    this.sub = inkdrop.commands.add(document.body, {
      'status-kanban:show': _statusKanbanState.showBoard,
      'status-kanban:hide': _statusKanbanState.hideBoard,
      'status-kanban:toggle': _statusKanbanState.toggleBoard
    });
  }
  deactivate() {
    (0, _statusKanbanState.hideBoard)();
    if (this.sub) {
      this.sub.dispose();
      this.sub = null;
    }
    if (this.originalStatusSection) {
      inkdrop.components.registerClass(this.originalStatusSection, 'SideBarMenuSectionStatus');
    }
    if (this.originalEditorLayout) {
      inkdrop.components.registerClass(this.originalEditorLayout, 'EditorLayout');
      refreshEditorLayouts();
    }
  }
}
module.exports = new Plugin();