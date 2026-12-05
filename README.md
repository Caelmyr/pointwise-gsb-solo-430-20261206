# Row Contact

Serve the source directory over HTTP and open `index.html`. Operate the six named bus keys to flip the actual lamps wired to each bus. Each new board begins with only I lit. Tern has three contacts on each bus. Sable has an open contact from R3 to lamp I, while C3 still reaches I. The service wedge opens the same branch and permanently breaks the original seal for the rest of that shift.

The reachability panel enumerates the physical switch subsets from the current state. On the intact board, the four-corner parity cannot change. On the lifted board, applying all six keys once darkens the starting state. An export captures the real current lamp states and the most recent pulse contacts. A native 9×3 PNG has lamp A to I from left to right, with lamp state in row 0, most recent contacts in row 1, and the original seal marker at row 2, column 8. Save a shift to reopen at the same operation. Archived witnesses retain their original contacts, lights and seal.

Run `node --test` to check the wiring, reachability, original pixel verification, shift replay, Pareto planning and two-photo handoff signing.

## Ticket planner and successor handoff

`src/planner.mjs` enumerates every real pulse sequence up to a press cap on the sealed Tern sheet, replays each one, and marks a named `(bus, lamp)` contact fully verified only when that exact bus flipped that exact lamp both dark→lit and lit→dark within the shift. `paretoFrontier` discards any plan dominated on the same source sheet and cap (another legal plan with no more presses and more checks, or the same checks with fewer presses). The bench Ticket planner panel drafts the admissible plan for a 4- or 2-beat cap; the successor handoff panel reopens an original shift and independently judges two original 9×3 PNGs for one named bus and lamp:

- two originals covering both flip directions of the same contact sign it as full;
- authentic photos from another bus's beat, two same-direction originals, wrong-beat pixels or an out-of-range beat are rejected with the archived shift retained for review;
- a missing original leaves the request pending until the native PNG is supplied.

Node tooling mirrors the bench exactly:

- `node tools/order.mjs 4` and `node tools/order.mjs 2` execute one adopted ticket for a cap, writing `orders/cap-N/shift.json`, `pulses.csv`, `report.md` and one original `witnesses/row-intact-n-witness.png` for the state before each real beat plus the terminal state;
- `node tools/handoff.mjs orders/cap-4/shift.json C1 A 1 witnesses/row-intact-0-witness.png 2 witnesses/row-intact-1-witness.png` replays the shift and signs the two originals against the contact grid, lamp grid and the real state before each named beat;
- `node tools/smoke-app.mjs` exercises the browser wiring without a browser.
