# Pi Roam plugins

Plugins for [Pi Roam](https://pi.dev/roam). One folder each.

| Plugin | What it does |
| --- | --- |
| [session-jump](session-jump) | Command+1 to 9 opens the first nine sessions in the sidebar. Hold Command to see the numbers. |
| [find](find) | Command+F finds text in the current conversation, including earlier messages. Enter and Shift+Enter move between matches. |

## Install

On the Plugins page, press **Add plugin** and enter:

```text
git:github.com/sergical/pi-roam-plugins
```

That adds every plugin here. Turn off the ones you don't want on the same page. Needs Pi Roam 1.12 or newer.

## Develop

```sh
npm install --ignore-scripts
npm run check
npm test
```

The tests open a real Pi in Chrome or Chromium. `CHROMIUM_BIN` names one it doesn't find by itself.

[MIT](LICENSE)
