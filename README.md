# Row Contact

Serve the source directory over HTTP and open `index.html`. Operate the six named bus keys to flip the actual lamps wired to each bus. Each new board begins with only I lit. Tern has three contacts on each bus. Sable has an open contact from R3 to lamp I, while C3 still reaches I. The service wedge opens the same branch and permanently breaks the original seal for the rest of that shift.

The reachability panel enumerates the physical switch subsets from the current state. On the intact board, the four-corner parity cannot change. On the lifted board, applying all six keys once darkens the starting state. An export captures the real current lamp states and the most recent pulse contacts. A native 9×3 PNG has lamp A to I from left to right, with lamp state in row 0, most recent contacts in row 1, and the original seal marker at row 2, column 8. Save a shift to reopen at the same operation. Archived witnesses retain their original contacts, lights and seal.

Run `node --test` to check the wiring, reachability, original pixel verification, and shift replay.
