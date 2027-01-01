# Pi Roam plugins

Three plugins for [Pi Roam](https://pi.dev/roam). Use Ctrl instead of Command on Windows and Linux.

| Plugin | What it does |
| --- | --- |
| [Session jump](session-jump) | Command+1 to 9 opens the first nine sessions in the sidebar. Hold Command to see the numbers. |
| [Find in conversation](find) | Command+F finds text in the current chat or subagent, including earlier messages. Enter and Shift+Enter move between matches. |
| [Model picker](model-picker) | Search connected provider accounts and star your favorite models for each account. |

## Install

In Pi Roam 1.12 or newer, open **Plugins**, press **Add plugin** and enter:

```text
git:github.com/sergical/pi-roam-plugins
```

This adds all three plugins. You can turn off any of them on the same page.

Model picker replaces Pi’s built-in picker. If you use another picker replacement, turn it off before adding this bundle.

## Develop

Use Node.js 26.15.1 or newer and Chrome or Chromium. Set `CHROMIUM_BIN` if the tests can’t find your browser.

```sh
npm install --ignore-scripts
npm run check
npm test
```

[MIT](LICENSE)
