// App 2: N-Queens Solver — bitmask-based constraint pruning
// Classic backtracking but with bitwise constraint propagation.
// Three bitmasks track which columns and diagonals are attacked.
// Available positions = ~(cols | diag1 | diag2) — one AND + NOT.
// Demonstrates: set operations for constraint propagation, ctz for iteration.

export function nqueensBitmask(n: u32): u32 {
  // Bitmask approach: each row, compute available columns as a bitmask.
  // cols: columns already occupied
  // ld: left diagonals attacked (shifted left each row)
  // rd: right diagonals attacked (shifted right each row)
  const allOnes: u32 = (1 << n) - 1;
  let solutions: u32 = 0;

  // Stack-based iterative backtracking (avoids recursion overhead)
  // Each stack frame: [cols, ld, rd, available]
  const stackCols = new StaticArray<u32>(n);
  const stackLd = new StaticArray<u32>(n);
  const stackRd = new StaticArray<u32>(n);
  const stackAvail = new StaticArray<u32>(n);

  let depth: u32 = 0;
  let cols: u32 = 0;
  let ld: u32 = 0;
  let rd: u32 = 0;
  let avail: u32 = allOnes & ~(cols | ld | rd);

  while (true) {
    if (avail != 0) {
      // Pick the lowest available column (ctz gives us the bit index)
      const bit: u32 = avail & (~avail + 1); // lowest set bit
      avail &= avail - 1; // clear that bit from available

      if (depth == n - 1) {
        // Placed all queens
        solutions++;
      } else {
        // Push current state
        unchecked(stackCols[depth] = cols);
        unchecked(stackLd[depth] = ld);
        unchecked(stackRd[depth] = rd);
        unchecked(stackAvail[depth] = avail);

        // Recurse: place queen at `bit`, propagate constraints
        cols |= bit;
        ld = (ld | bit) << 1;
        rd = (rd | bit) >> 1;
        avail = allOnes & ~(cols | ld | rd);
        depth++;
      }
    } else {
      // Backtrack
      if (depth == 0) break;
      depth--;
      cols = unchecked(stackCols[depth]);
      ld = unchecked(stackLd[depth]);
      rd = unchecked(stackRd[depth]);
      avail = unchecked(stackAvail[depth]);
    }
  }

  return solutions;
}

// Naive array-based solver for benchmark comparison
// Iterative to avoid AS closure limitation — uses explicit stack
export function nqueensNaive(n: u32): u32 {
  const queens = new StaticArray<i32>(n);
  for (let i: u32 = 0; i < n; i++) unchecked(queens[i] = -1);
  let solutions: u32 = 0;
  let row: u32 = 0;

  while (true) {
    if (row == n) {
      solutions++;
      // backtrack
      if (row == 0) break;
      row--;
      continue;
    }

    // Try next column for this row (start from queens[row]+1)
    let startCol: i32 = unchecked(queens[row]) + 1;
    unchecked(queens[row] = -1);
    let placed = false;

    for (let col: i32 = startCol; col < <i32>n; col++) {
      // isSafe inline
      let safe = true;
      for (let r: u32 = 0; r < row; r++) {
        const c = unchecked(queens[r]);
        if (c == col) { safe = false; break; }
        const diff = c - col;
        if ((diff < 0 ? -diff : diff) == <i32>(row - r)) { safe = false; break; }
      }
      if (safe) {
        unchecked(queens[row] = col);
        row++;
        placed = true;
        break;
      }
    }

    if (!placed) {
      // backtrack
      unchecked(queens[row] = -1);
      if (row == 0) break;
      row--;
    }
  }

  return solutions;
}
