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

## 5. Publish in the extension stores

Checked against Mozilla's and Google's instructions on 30 December 2026. The accounts, the fee, the
agreements and the final submit are yours to do.

### Before the first upload

- [ ] Draw an icon. There is none yet. Chrome requires a 128×128 PNG inside the extension, with the
      drawing itself about 96×96. Add it to `manifest.json` under `icons`, with 16, 32 and 48 as well.
- [ ] Choose the final Firefox ID in `manifest.json` (now `subtitle-dictionary@local.extension`). It
      identifies the add-on for good, so don't change it after publishing. Changing it now also starts
      your own copy with an empty word list.
- [ ] Raise the minimum Firefox version from 128 to 140. The extension sends looked-up words to
      Wiktionary, and older versions can't show Firefox's built-in notice about that; without it we would
      have to build our own. For Firefox on Android it would be 142, but it has never been tested there.
- [ ] Check the data declared in `manifest.json` (now `websiteContent`). Words typed in the search box are
      sent too, so see whether `searchTerms` belongs there.
- [ ] Write a privacy policy and put it online, for example on GitHub. It should say: looked-up words go
      to Wiktionary, dictionaries are downloaded from Hugging Face, saved words stay on the computer, and
      nothing goes to us.
- [ ] Credit the sources in the store description: Wiktionary, and the word lists in `data/README.md`.
- [ ] Take screenshots, 1280×800. One is required and five is the most Chrome shows. Use a video you have
      the right to show, not a Netflix film.
- [ ] Try it once from a clean install in both browsers.

### Make the package

Raise `version` in `manifest.json` for every upload, commit, then run this in the project folder. It packs
only what is committed, without the notes:

```bash
git archive --format=zip -o ../wait-what.zip HEAD ":(exclude)README.md" ":(exclude)NEXT STEPS.md" ":(exclude)PRODUCT.md" ":(exclude).gitignore"
```

The same file works for both stores. To run Mozilla's checks on it first:

```bash
npx web-ext lint --source-dir ../wait-what.zip
```

On 30 December 2026 this gave no errors and three warnings. Two go away with Firefox 140 and 142 as the
minimum; the third says Firefox ignores Chrome's `service_worker` key, which is harmless.

### Firefox Add-ons

[Mozilla's guide](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)

1. Sign in with a Mozilla account at the [Developer Hub](https://addons.mozilla.org/developers/) and
   choose **Submit a New Add-on**.
2. Choose **On this site** to be listed in the store. **On your own** only signs the file, which is enough
   to install it permanently on your own computer.
3. Upload the zip and wait for the checks. Select Firefox for desktop only.
4. Asked about source code, answer **No**: nothing here is minified or built.
5. Fill in the name, summary, description, category, support contact, licence (GPL 3.0) and privacy policy.
6. In the notes for reviewers, say which sites need a subscription, and that YouTube can be tested without
   one.
7. Submit. It can be listed right away and still be reviewed later.

### Chrome Web Store

[Google's guide](https://developer.chrome.com/docs/webstore/publish)

1. [Register as a developer](https://developer.chrome.com/docs/webstore/register) and pay the one-time fee.
   The account's email can't be changed later, so Google suggests a separate one.
2. In the [dashboard](https://chrome.google.com/webstore/devconsole), choose **Add new item** and upload
   the zip.
3. **Store listing:** description, icon, screenshots, and preferably a 440×280 promotional image.
4. **Privacy:** describe the single purpose (look up words from video subtitles), and justify each
   permission:
   - `storage` and `unlimitedStorage`: settings, saved words and downloaded dictionaries
   - `downloads`: keeps the saved words in files in the Downloads folder
   - Wiktionary: the definitions
   - the video sites: reading the subtitles and showing the panel
5. Still under **Privacy**, declare the data used and link the privacy policy. Both must say the same.
6. **Test instructions:** a YouTube video with subtitles, and which word to click.
7. **Submit for review.** Untick automatic publishing to choose the day yourself, within 30 days.

### Later versions

Upload the new zip to the **existing** item in each store, not as a new one, or people won't get the update.

## Still open from earlier

- [ ] Try Prime Video and MUBI on the real sites. They have only been tested on mock pages.
