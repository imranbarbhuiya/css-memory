# CSS Memory

Write a number, change the input and read the old number back. The register lives in the layout of the open page. It works offline with page scripts disabled.

[Try the byte demo](https://imranbarbhuiya.github.io/css-memory/) · [Try the minimal counter](https://imranbarbhuiya.github.io/css-memory/counter.html) · [Reusable stylesheet](memory.css)

For offline use, [download the examples](https://github.com/imranbarbhuiya/css-memory/archive/refs/heads/main.zip), unzip them and open `index.html` in a recent desktop Chrome. No server, package install or build step is needed.

## Try it

1. Press **Write 42**. Memory changes from 0 to 42.
2. Flip the switch marked **1**. Input changes to 43. Memory stays at 42.
3. Select **Add** and write twice. Memory goes to 85, then 128. The same pair of checkbox states can now represent different stored numbers.
4. Press **Clear**. Memory returns to zero while the switches still represent 43.

The switches set an unsigned byte. Add wraps at 256. The underlying register also accepts signed numbers and fractions.

## Use a register

Copy `memory.css` into your project. This counter adds one on **each** toggle, including when you uncheck the box.

```html
<link rel="stylesheet" href="memory.css">
<style>
  .cm { --cm-next: calc(var(--cm-value) + 1); }
  output::after {
    counter-reset: saved var(--cm-value);
    content: counter(saved);
  }
</style>

<div class="cm">
  <label><input type="checkbox" class="cm-write" autocomplete="off"> Increment</label>
  <label><input type="checkbox" class="cm-reset" autocomplete="off"> Reset</label>
  <output></output>
  <div class="cm-store" aria-hidden="true"><div class="cm-track"></div></div>
</div>
```

| Name | Purpose |
| --- | --- |
| `--cm-value` | Read the saved number on the register or any descendant. |
| `--cm-next` | Supply a number or expression to evaluate on a write. Defaults to the saved value. |
| `--cm-initial` | Optional constant used at startup and on reset. Defaults to 0. |
| `.cm-write` | Toggle one initially unchecked checkbox per register to commit a value. |
| `.cm-reset` | Toggle this optional second checkbox to restore the initial number. |

Use sibling `.cm` elements for independent registers. Keep the `.cm-store` directly inside its register. Put visual animations on another element so the register's two timelines stay connected.

For a signed quarter-step counter, set `--cm-initial: -1.5` and `--cm-next: calc(var(--cm-value) + 0.25)`. CSS counters display integers. To show the fractional steps, multiply the value by 100 before displaying it or use it to position a marker.

## How it works

The register has two invisible markers on a 1,048,576px vertical track. Each one creates a named CSS view timeline. The parent can use them through [timeline-scope](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/timeline-scope). Nobody needs to scroll.

- **Read.** A value of zero puts the data marker halfway down the track. Each unit moves it up 1,024px. The parent maps the marker's progress back to a number with a linear animation.
- **Write.** A checkbox changes one bit of a request. A mismatch with the last receipt lets CSS move both the data and receipt markers in the same layout. The receipt closes the write so an expression like `value + 1` stops after one update.
- **Hold.** Two zero-duration transitions delay the return to the initial positions by 100,000,000 seconds. The next write cancels the delay and moves the markers immediately.

## Limits

This is an experiment for small interactive values. Reloading or removing the register clears its state. Values are clamped to −256 through 256 and layout can round fractions. Use one action at a time. Multiple changes before the browser renders can merge, and a simultaneous reset takes precedence. Global rules that disable transitions or animations can break storage.

The demo targets modern Chrome. It depends on typed custom properties, style queries, view timelines and CSS math. Browser behavior can differ.

## Verify

The optional [test runner](verify.cjs) needs Node.js, a resolvable `playwright` package and desktop Chrome. Run `node verify.cjs`. It opens the local examples offline, disables page JavaScript and checks writes, retention, resets, arithmetic, keyboard actions, viewport changes and independent registers. The examples never load the test runner.
