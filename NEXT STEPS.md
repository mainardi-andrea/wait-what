# Next steps

The next features, in order. Boxes marked **Find out** are questions to settle before building.

## 1. Subtitle appearance

Let the viewer change how the clickable subtitles look, on every site.

- [ ] Text size: smaller or bigger than the site's own size, as a percentage (100% = default)
- [ ] Background: none, or a colour with adjustable opacity
- [ ] Also: text colour, font, bold, outline or shadow, space between lines, height on the screen
- [ ] A live preview, and a button to go back to the defaults
- [ ] Remember the settings, the same on all sites

Notes:

- The subtitles are already drawn by us (`renderLines` in `content.js`), so this is mostly styling and
  settings. No new permissions.
- Bigger text must not overlap: rows are placed one by one where the site had them, so they will need
  to be spaced by their new size.
- Store the settings per subtitle line (first, second), so that dual subtitles can reuse them.

## 2. Dual subtitles

Show a second language together with the first.

- [ ] Choose the second language, and turn it on or off quickly
- [ ] Position: at the top of the screen, or line under line with the first
- [ ] Its own appearance settings, with all the options from step 1
- [ ] Defaults that keep a clear visual hierarchy: the first language stands out, and the second is
      smaller and quieter but still easy to read
- [ ] Decide whether words in the second language are clickable too

**Find out:** where the second text comes from. Sites normally show one track at a time, so either:

- [ ] Load the site's own second track. Best quality, but each site needs its own way to get it, and the
      title must have that language. Try YouTube first, then Netflix.
- [ ] Or translate the first line (step 4). Works for any title, but the quality is lower and the text
      appears slightly late.

Matching the two is the hard part: tracks in different languages often split sentences differently.

## 3. Lookup on any other web page

Look up words outside the video sites, with the same panel, dictionary and saved words.

- [ ] Double-click or select a word on a page to look it up
- [ ] Keep the sentence around the word when saving it
- [ ] Ask for access only when this is turned on, instead of for every site at install
- [ ] Turn it on or off per site. Off by default where it could get in the way, such as text editors
- [ ] Take the language from the page, or detect it as we do for subtitles

**Find out:** which sites it can be used on.

- [ ] List where it can't work. Known so far: browser pages such as `about:addons`, Firefox's PDF viewer
      and reader view, and some Mozilla sites including addons.mozilla.org
      ([MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/content_scripts)).
      Check Chrome's own list too.
- [ ] Test on different kinds of page: news, Wikipedia, social media, web apps, pages with frames
- [ ] Search for other video sites with readable subtitles. Each needs a small file in `sites/` and
      someone with an account to test it.

## 4. Whole-sentence translation, if free

Translate the full subtitle, not just a word. Only if it costs nothing and needs no account.

- [ ] A button in the panel that translates the current subtitle
- [ ] Save the translation with the word, and add it to the CSV and Anki files
- [ ] Choose the language to translate into

**Find out:** which free option works in both browsers.

| Option | For | Against |
|---|---|---|
| [Bergamot](https://browser.mt/), the engine behind Firefox's own translation | Free, runs on the computer, so subtitles stay private. The [Quick Translate](https://addons.mozilla.org/firefox/addon/quick-translate-offline/) add-on already uses it | About 35 MB to download per language; more work to build in |
| [Chrome's built-in Translator](https://developer.chrome.com/docs/ai/translator-api) | Runs on the computer; little to build | Not in Firefox. Check that extensions can use it |
| Online services | Little to build | Free limits, usually an account, and subtitles leave the computer |

Start with Bergamot, since Firefox is the main browser. Check its licence, its languages, and that it is
fast enough for live subtitles: if so, it can also supply the second line in step 2.

## Suggested order

Step 1 comes first because step 2 builds on it. Settle the question in step 4 before starting step 2:
if free translation works well, dual subtitles become possible on every site at once.

## Still open from earlier

- [ ] Try Prime Video and MUBI on the real sites. They have only been tested on mock pages.
