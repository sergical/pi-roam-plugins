# Session jump

Command+1 to 9 (Ctrl off a Mac) opens the first nine sessions of the coding app's sidebar, counted from the top in the
order it shows them. The number row and the number pad both work.

- **What counts:** every session the sidebar shows, once: Pinned, then sections other plugins add above the tree
  (Projects), then the tree. Folded projects, project names, things and the Archive don't count. A collapsed sidebar
  keeps its order, so the keys go on working.
- **The keycaps:** hold Command for 200 ms and each of the nine shows its key in place of its time or status mark. While
  they show, each stays on its session, also when the list moves. A quick Cmd+C or Cmd+K doesn't show them, nor does
  holding Command with a dialog open.
- **The keys** are under Keyboard shortcuts, "Go to session by number".

A browser keeps Command+1 to 9 for its own tabs, so in a browser tab the keys need changing.

## What it depends on

Pi Roam's contract has no list of the sessions the sidebar shows, and no place in a session's row for another plugin. So
`shown-sessions.ts` reads the rows' `data-coding-*` attributes and `keycap-rules.ts` draws with style rules on them. If an
update of Pi Roam renames those attributes, the keycaps and the keys stop, and nothing else changes.
