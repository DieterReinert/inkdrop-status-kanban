# Status Kanban Plugin for Inkdrop

This plugin shows notes with statuses in a kanban board.

When you click on "Status" in the sidebar, the note editor is replaced with a kanban board with 4 columns:

- Active
- On Hold
- Completed
- Dropped

Each card shows the note title, a body snippet, and tags.

## Install

```sh
ipm install status-kanban
```

Then, reload the app.

## What's new in 0.1.4

- Open the board from the sidebar after startup or after enabling the plugin in Inkdrop 6.
- Load all status columns, including notes beyond the first 100 results.
- Drop cards anywhere in a column, including its header. If a save fails, other moves stay in place.
- Switch notes during a save without applying the status change to the newly opened note.

## Development

Use Node.js 22.15 or later on the 22.x line. The tests rebuild `lib/` and run against the plugin entry point.

```sh
npm ci
npm test
npm run lint
```

For releases, stage only `package.json`, `README.md`, `lib/` and `styles/` in a clean directory. Run `ipm publish --dry-run` from that directory. IPM does not use `.npmignore`.
