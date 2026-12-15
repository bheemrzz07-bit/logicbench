# Logic Bench

**[Open the simulator](https://bheemrzz07-bit.github.io/logicbench/)** · [Install](#install-as-an-app) · [First circuit](#wire-a-nand-gate) · [Run locally](#run-locally) · [Tests](#tests)

Logic Bench is a digital logic trainer that runs in the browser. Insert a 74-series IC into a fixed socket, connect the numbered pins, then flip switches or pulse the clock to see how your circuit responds.

![Full adder wired with three 7400 packages. Two high inputs produce a low sum and a high carry.](assets/full-adder.png)

*The nine-NAND full adder with A = 1, B = 1 and Cin = 0. L0 shows Sum = 0 and L1 shows Carry = 1.*

## Install as an app

1. Open [Logic Bench](https://bheemrzz07-bit.github.io/logicbench/) in Chrome or Edge using the profile where you saved your bench.
2. Select **Install app** and confirm the browser prompt. On iPhone or iPad, open the link in Safari and use **Share → Add to Home Screen**.
3. On Windows, right-click the running app icon and choose **Pin to taskbar** for one-click access.

After the first online load finishes caching, the bench and all 74 experiments work offline. Your circuits stay in local browser storage. Use **Project → Save project** to back them up before clearing site data or changing devices.

## Wire a NAND gate

1. Open **My bench**, select **Add IC**, and choose **7400**. The first socket is U1.
2. Tap the two endpoints of each connection below. The +5 V and GND terminals sit beside the IC.
3. Select **Start simulation** and toggle I0 and I1. L0 should turn off only when both switches are high.
4. Open **Check wiring**, choose **NAND gate** and run the four input combinations.

| From | To | Purpose |
| --- | --- | --- |
| U1 +5 V | U1 pin 14 | Supply |
| U1 GND | U1 pin 7 | Ground |
| I0 | U1 pin 1 | Input A |
| I1 | U1 pin 2 | Input B |
| U1 pin 3 | L0 | Output Y |

To see how fault reporting works, remove the ground wire, run the check again, then undo the change.

## Wire an 8-to-1 multiplexer

Insert a **74151**. Connect I0–I7 to pins 4, 3, 2, 1, 15, 14, 13 and 12 in order. Connect I8, I9 and I10 to select inputs A, B and C on pins 11, 10 and 9. Use pin 16 for +5 V and pin 8 for ground. Connect pin 5 to L0 and pin 6 to L1.

Ground pin 7 for continuous operation, or wire it to I11 for manual control. Set I11 low to enable the chip. With I10, I9 and I8 set to 1, 0 and 1, L0 follows I5 and L1 shows its inverse. Search **74151** in **Check wiring** and select the matching experiment.

## Customize the bench

Use **+** and **−** on the input and LED panels to add or remove one port. Choose **Customize** to set exact counts, add labels, choose 1–3 ICs per row and adjust the clock from 0.1 to 10 Hz. The bench protects connected ports and occupied sockets when shrinking. **Fit** shows the entire width of a large board.

Select wire width and spacing, a plain or dotted background, and a moving, steady or click-only trace. Hovering highlights just one wire, leaving every other connection at full brightness. Click a wire to change its color. Project files include these settings.

## Working with larger circuits

- **Remove one wire.** Double-click the wire or choose **Remove wire** and tap it. If a wire is already selected, **Remove wire** deletes it immediately. **Undo** restores the connection.

- **Trace a connection.** Hover over a wire to highlight its path and both endpoints. Click or tap to keep it highlighted. Open **Connections** to select a lead by pin number at a crowded crossing.
- **Inspect an IC.** Select its body to see the pinout and live logic levels. A numbered badge counts wires sharing a terminal.
- **Explore a reference.** The **Experiments** tab runs an independent circuit. It pauses your bench clock while you inspect a truth table or step through a sequence.
- **Check a design.** Map your switches and LEDs to the named signals. The checker tests a copy, reports the first failing case and suggests connections to inspect when the chip layouts match. Equivalent implementations can pass with different wiring.
- **Save and compare.** The current bench stays in browser storage. Use **Project → Save project** for a portable JSON copy. Use **Check wiring → Compare with JSON file** to compare two combinational designs.

## Circuit library

The trainer supports 1–18 sockets, 1–32 switches, 1–32 LED indicators and a manual or continuous clock. Search the 74 experiments by name, function or IC number.

| Family | Examples |
| --- | --- |
| Gates | NAND and NOR implementations, XOR, XNOR, De Morgan’s laws |
| Arithmetic | Half and full adders, subtractors, 4-bit parallel addition |
| Comparison and codes | Magnitude comparators, Gray code, excess-3, parity |
| Data routing | Multiplexers, demultiplexers, encoders and decoders |
| Sequential logic | SR latch, D, JK and T flip-flops, ring and Johnson counters |
| Counting and storage | Synchronous and ripple counters, SISO, SIPO, PISO and PIPO registers |

**IC models** — 7400, 7402, 7404, 7408, 7432, 7474, 7476, 7483, 7485, 7486, 7490, 7495, 74138 and 74151.

## Run locally

Open [docs/index.html](docs/index.html) directly after downloading the repository, or serve the app with Python 3.

```sh
git clone https://github.com/bheemrzz07-bit/logicbench.git
cd logicbench
python -m http.server 8080 --directory docs
```

Visit [localhost:8080](http://localhost:8080). The app uses plain JavaScript, CSS and SVG. It requires no package installation, build step or application server. GitHub Pages serves the `docs/` directory on `main`.

## Tests

Run the regression suite from the repository root with Node.js 20 or newer.

```sh
node tests/test.cjs
```

The suite checks 7,573 input combinations and sequence steps across 74 reference circuits. It also covers equivalent implementations, terminal remapping, disconnected outputs, supply shorts, saved-project comparisons and migration of older wiring.

## How it works

| Module | Responsibility |
| --- | --- |
| [engine.js](docs/engine.js) | Groups connected pins into nets, propagates signals until stable and samples clocked components |
| [customize.js](docs/customize.js) | Edits port counts, labels, layout and visual settings |
| [board.js](docs/board.js) | Draws the SVG panel, allocates wire lanes and animates traces |
| [examples.js](docs/examples.js) | Builds each reference from pin connections and defines expected outputs independently |
| [verify.js](docs/verify.js) | Runs test vectors on a copy of the bench and locates mismatches |
| [app.js](docs/app.js) | Handles editing, undo, project storage and the separate experiment view |
| [install.js](docs/install.js) and [manifest.webmanifest](docs/manifest.webmanifest) | Provide the install prompt, app identity, icons and standalone window |
| [sw.js](docs/sw.js) | Caches the simulator and experiment library for offline use |

When releasing changes to the offline files, update the cache version in `docs/sw.js` and include any new runtime files in its asset list. Once the offline files finish updating, reopen or reload Logic Bench to use the new version. Open benches stay on their current version until then.

To add an experiment, define its pin connections in `examples.js` and supply an independent output function or clock sequence. Run the suite before submitting changes.

## Simulation limits

Logic Bench models ideal binary signals. Open inputs default to zero. Connect every IC to both power rails and tie unused control inputs to their intended levels. Supply conflicts, competing drivers, undriven wires and unstable feedback produce warnings.

Combinational checks cover every combination of up to 12 mapped inputs. Saved projects with more than 12 active inputs use 2,048 sample patterns. A passing sample does not prove equivalence. Sequential checks cover the listed sequence from the initial state. The simulator omits analogue voltages, propagation delay, fan-out limits and metastability. The moving trace identifies a wire and does not represent current direction.
