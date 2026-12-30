# How it works

## Replay

`market.now` is the replay time in UTC seconds. `market.setNow(T)` counts the minutes that have closed by `T` and rebuilds the last candle of every loaded timeframe from those minutes.

- `app.step()` moves one candle of the chosen step size.
- `app.advance(T)` goes forward and passes every minute to the engine, so stops and orders fill in order.
- `app.rewind(T)` goes back. The engine keeps a snapshot after every account change, restores the last one before `T`, then replays the minutes up to `T`.
- `app.liveTime()` finds the next session open at which the market is really trading. It passes over weekends and holidays.
- A jump always refits the price scale (`afterMove(true)`).

## Trading rules (`engine.js`)

- Data prices are bid. Ask is bid plus the session's spread.
- Stop and target in the same minute: the stop counts.
- A gap through a stop fills at the open of the next minute.
- A target in the same minute as a limit fill counts only if the minute closes beyond it.
- Profit is in US dollars and is right only for pairs quoted in dollars.

## Chart (`chart.js`)

Two canvases: one for the chart, one for the crosshair. `draw()` asks for a full redraw and `drawCross()` for the top layer only. Both run once per screen refresh in `frame()`, which also moves the glide after a drag (`kin`), the eased zoom (`zoomA`) and the settling price scale. `still()` stops all of these.

Input goes through `down`, `move` and `up`, with the current action in `this.drag.k`. Order of priority when pressing: pane borders, axes, plus button, active drawing tool, higher timeframe labels (`hotspots`), order lines (`zones`), drawings, panning.

When drawing, a press that slides less than 16 px (32 px if it lasted under 250 ms) is treated as a click and the line waits for its second point. This matters: without it, a shaky click left a tiny line.

`memo()` caches results until the candles change. `place()` keeps right-hand labels from overlapping.

## Drawings (`drawings.js`)

A drawing is `{id, type, pts: [{t, p}], style, text, preset, locked, hidden}`. Points are time and price, so they hold on every timeframe. To add a tool:

1. Add it to `TOOLS` with its number of points (`-1` means until finished).
2. Add its lines to `segs()` for hit-testing and, if needed, a case in `paint()`.
3. Add it to a group in `buildLeft()` in `app.js` and give it an icon in `ui.js`.

Presets are entries in `PRESETS`. `snap` names what a single click fits to; `smartFit()` does the fitting.

## Indicators

Add an entry to `DEFS` and a case in `drawMain()` (on the price chart) or `subData()` (own pane). The settings dialog is built from `params`. Calculate only for the visible bars plus a warm-up.

## Higher timeframe candles (`htf.js`)

An indicator of type `htf` with `p.groups`: up to four `{tf, count, w, on}`. `tf: 'auto'` follows the chart (1m gives 15m and 1h, 5m gives 1h and 4h, 15m gives 4h and D, 1h gives D and W). `htfRange()` lets the price scale make room. Clicking a timeframe name opens `app.htfMenu()`; the HTF button opens `app.htfEditor()`, which previews live.

## Saved files

- `userdata/settings.json`: colors, sessions, key opens, favorites, own presets, risk settings
- `userdata/sessions/<id>.json`: account, trades, snapshots, drawings, chart layout

The server writes to a temporary file first and keeps the previous version as `.bak`.
