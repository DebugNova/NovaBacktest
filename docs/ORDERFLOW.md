# Order flow view

A second face of the app at `#/flow`. `app.route()` loads `flow/view.js` only when it is needed and calls `close()` when it is left, so neither view runs behind the other.

## Frame

- `switch.js`: the "Candles | Order flow" switch and Alt+O. The last choice is stored as `face` in the order flow settings.
- `view.js`: top bar, tool bar, side panel, replay bar, keys. `listen()` and `every()` register things that `close()` must undo.
- `layout.js`: the arrangement as a tree of panels, without the page. `workspace.js` draws it, with borders, swapping, enlarging and hiding.
- `panels.js`: every panel. `build(flow, panel)` fills it and returns `{ destroy, menu }`.
- `store.js`: default settings, `V`, `upgrade()`. File: `userdata/flow/settings.json`.

Server: `server.js` hands `/api/flow/` to `flow/index.js`.
