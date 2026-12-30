# Next steps

The next features, in order. Boxes marked **Find out** are questions to settle before building.

## 1. Subtitle appearance (done)

Let the viewer change how the clickable subtitles look, on every site.

- [x] Text size: smaller or bigger than the site's own size, as a percentage (100% = default)
- [x] Background: none, or a colour with adjustable opacity
- [x] Also: text colour, font, bold, outline or shadow, space between lines, height on the screen
- [x] A live preview, and a button to go back to the defaults
- [x] Remember the settings, the same on all sites

## 2. Dual subtitles (done)

Show a second language together with the first, from the site's own subtitle tracks.

- [x] Choose the second language, and turn it on or off quickly (Alt+S)
- [x] Position: at the top of the screen, or line by line with the first (or all under or above it)
- [x] Its own appearance settings, with all the options from step 1
- [x] Defaults that keep a clear visual hierarchy: the second is smaller and greyer
- [x] Words in the second language are not clickable: lookups follow the first language
- [x] Netflix and YouTube tracks
- [x] Tried on real Netflix and YouTube
- [ ] Netflix plans with adverts: check whether the second line stays in step after a break
- [ ] Prime Video and MUBI. Needs someone with a subscription to test it.
- [ ] For titles without the language: translate the first line, if step 4 works out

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
fast enough for live subtitles: if so, it can also supply the second line in step 2 on sites and titles
without a track in that language.

## Still open from earlier

- [ ] Try Prime Video and MUBI on the real sites. They have only been tested on mock pages.
