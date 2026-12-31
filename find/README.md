# Find in conversation

Press **Command+F** (Ctrl+F off a Mac) in a chat or subagent pane and type a word or phrase. Find highlights the first
match and counts each occurrence, even when a message contains several. It ignores case and treats punctuation literally.

- **Enter** goes to the next match. **Shift+Enter** goes back. The arrows do the same. Both directions wrap.
- Press **Command+F** again to select the query. **Escape** or the close button returns focus and leaves your draft alone.
- To change the shortcut, look for "Find in conversation" under Keyboard shortcuts. You can also run it from the command menu.

## What it searches

Find reads sent messages and assistant text in the focused conversation, including code and older messages Pi hasn't
drawn yet. It doesn't search drafts, answers still streaming, thinking, tool output or other panes. It needs a chat with
a composer, so it isn't available in read-only views.

The first search loads older entries from Pi in pages. A long conversation can take a moment. Matching runs in the
browser. Closing the bar discards the query and the text Find loaded. There is no search history or separate service.

## What it depends on

The command, composer and conversation reader use Pi Roam's plugin APIs. Pi Roam 1.12 has no plugin API for scrolling
to a word in the current pane. `web.tsx` locates the transcript beside the composer. `reveal-match.ts` asks the list
for a `data-scroll-anchor` through `data-scroll-wanted` and `data-restoring`, then uses the CSS Custom Highlight API
on the matching text. Changes to Pi's markup can break this part.

A message Pi groups under a step, or text rendered as a chip, can count without a matching line to highlight.
If Find can't show a match it says "Match not visible". You can still move to the next one.
