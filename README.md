<img src="store/icon.svg" alt="Wait, What? logo" width="96" height="96">

# Wait, What?

Click a word in the subtitles to pause the video and see its definition in a side panel. A browser
extension for Firefox and Chrome, for learning a language from what you watch.

- Definitions with examples, how common the word is, and its level from A1 to C2
- Saved words, kept with the subtitle they came from, as files for spreadsheets and Anki
- Subtitles in two languages at once, on Netflix and YouTube
- Dictionaries you can download, to look words up offline
- Free and open source, with no account, adverts or tracking

Works on:

- **Netflix**
- **YouTube**, including auto-generated captions (`www.youtube.com`, not videos embedded in other sites)
- **Prime Video** on primevideo.com, and on the `/gp/video/` pages of amazon.com, amazon.co.uk,
  amazon.de and amazon.co.jp
- **MUBI**

Prime Video and MUBI have only been tested on mock pages, not on the real sites. If you have a
subscription and something is wrong there, please open an issue.

It understands subtitles in 25 languages: Arabic, Chinese, Czech, Danish, Dutch, English, Finnish, French,
German, Greek, Hebrew, Hindi, Hungarian, Italian, Japanese, Korean, Norwegian Bokmål, Polish, Portuguese,
Romanian, Russian, Spanish, Swedish, Turkish and Ukrainian. Definitions are always in English.

## Install

It isn't in the browser stores yet. Until then, [download the code](https://github.com/mainardi-andrea/wait-what/archive/refs/heads/main.zip),
unzip it, and load the folder yourself:

**Chrome / Edge / Brave** (124+)
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.

Chrome may show a warning about `background.scripts`. That key is for Firefox and is harmless.

**Firefox** (140+)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and choose `manifest.json`.
3. If nothing happens on a site, open `about:addons`, select the extension, and allow that site
   and wiktionary.org under **Permissions**.

Firefox removes temporary add-ons when it restarts, **along with your saved words and downloaded
dictionaries**. The files in `Downloads/Wait What/` stay, but can't be loaded back into the list. To
keep everything, open `about:config` and set both `extensions.webextensions.keepStorageOnUninstall`
and `extensions.webextensions.keepUuidOnUninstall` to `true`. A permanent install needs signing by
Mozilla.

Reload any video tab that was already open.

## Use

- Turn on subtitles and click a word. Close the panel (✕) to resume.
- **Alt+D** (Option+D on Mac) opens or closes the panel.
- **Alt+S** (Option+S on Mac) turns the second subtitles on or off, once you have chosen a language.
- To look up any word, type it in the box at the top and press Enter or click **Search**. If a subtitle
  has a typo, click the word, correct it there and search again.
- The subtitle language is detected from the subtitles. If it's wrong, choose the language at the
  bottom of the panel; choose **Auto-detect** to go back.
- Click **☆ Save** next to a word to keep it with its meaning and the subtitle it came from. The **★**
  button at the top lists your saved words. **CSV** and **Anki** there save them all as one
  file.
- Saved words are also kept in two files per language, updated whenever you save or remove a word:
  `Downloads/Wait What/Spanish.csv` for a spreadsheet, and `Spanish (Anki).txt` with flashcards. Both
  have the definitions and example sentences from the dictionary, and the subtitle the word came from.
  Browsers don't let extensions write outside the Downloads folder.
- The files are rewritten each time, so make a copy if you want to edit one. If the
  extension's own list is lost, it starts new files (`Spanish(1).csv`) and leaves the old ones alone.
  In Chrome, turn off "Ask where to save each file before downloading", or it will ask on every change.

### Flashcards in Anki

In Anki, choose **File > Import** and pick the `(Anki).txt` file. The front has the word and its
subtitle, the back the definitions and examples. Cards go into a deck per language under "Wait What".

Import the file again whenever you have new words: existing cards are updated and keep their progress.
Words you remove from the list stay in Anki until you delete them there. If Anki isn't in English, check
that the note type in the import window is your language's version of "Basic".

## Second subtitles

On Netflix and YouTube you can show another language together with the first. Choose it next to **Second**
at the bottom of the panel, and its position next to it. The words to click are the ones in
the first language.

**Line by line** alternates the two: a row in the first language, the same row in the second, and so on.
If the second has fewer rows, its words are shared out between them, so a row may not translate exactly
the one above it. The other positions keep each language together: under the first, above it, or at the
top of the screen.

- The menu lists the subtitles the site has for that video, so it changes from title to title. Your
  choice is remembered, and comes back when a video has that language.
- **Netflix** may switch its own subtitles to the second language for a moment while it loads them.
  They are hidden meanwhile.
- **YouTube** only gives out its subtitles once its own (CC) are on. It can also translate them into
  other languages, listed under "Translated by the site", but often refuses to.
- Two languages can split a sentence differently, so the lines don't always match word for word.
- On Netflix plans with adverts, the second subtitles may be out of step after a break.

## Subtitle appearance

Click **Appearance** at the bottom of the panel to change the text size, the text colour (from white to
black), the background (none, black or white), the line spacing and the height on the screen. The first and
second subtitles have their own settings, one below the other; the second start out smaller and greyer, so
that the first stand out. Changes show straight away, and apply to all sites. **Reset** undoes the changes to
both.
Click **Appearance** again to go back to the word you were reading.

## How common a word is, and its level

Under each word you see its place among the most used words in film and TV subtitles, and its language
level from A1 (beginner) to C2.

- **English and Swedish** levels come from published word lists.
- **Other languages** have no list that may be freely shared, so the level is a rough range ("roughly
  B1–B2") worked out from how common the word is. Checked against the English and Swedish lists, that
  range is right a little over half the time, and rarely confuses beginner with advanced words.
- **Japanese and Hindi** show how common a word is but no level: their lists are too small.

The word lists are included, so this works offline. Their sources and licences are in
[data/README.md](data/README.md).

## Offline dictionaries

Click **Download** at the bottom of the panel to store the dictionary for the selected language.
Lookups are then instant and work without a connection; words missing from the download are still
looked up online. Keep the video tab open until it finishes. **Remove** deletes it again.

Downloads are Wiktionary data packaged by
[wiktionary-to-yomitan](https://github.com/yomidevs/wiktionary-to-yomitan) (CC BY-SA 4.0), hosted on
Hugging Face.

## Limits

- Language detection needs a line or two of subtitles, and can mix up very similar languages.
- Picture-based subtitles can't be read, so they stay as normal, unclickable subtitles.
- It relies on the names of each site's page elements. If a site renames them, update its file in
  `sites/` and the rule at the top of `content.css` that hides the original subtitles.

## Adding a site

Add a small file in `sites/` (the fields are described in `sites/netflix.js`), its subtitle element to
the first rule in `content.css`, and an entry under `content_scripts` in `manifest.json`.

For second subtitles it also needs a script in `page/` that lists the site's subtitle tracks and loads
one, like `page/netflix.js`, and `tracks: true` in its `sites/` file.

## Privacy

Without a downloaded dictionary, looked-up words are sent to Wiktionary, which supplies the
definitions. With one, only words it does not contain are sent. Saved words and settings stay on your
computer, and nothing is sent to the developer. The details are in the [privacy policy](PRIVACY.md).

## Problems and ideas

[Open an issue](https://github.com/mainardi-andrea/wait-what/issues). For a problem, say which site and
browser it was on. Planned features are in [NEXT STEPS.md](NEXT%20STEPS.md).

## Licence and credits

The code is under the [GNU General Public License 3.0](LICENSE). Definitions come from
[Wiktionary](https://en.wiktionary.org/) (CC BY-SA 4.0), and the word lists from the sources in
[data/README.md](data/README.md). The panel's colours are from
[Radix Colors](https://www.radix-ui.com/colors) (MIT).

Not affiliated with Netflix, YouTube, Amazon, MUBI, Wiktionary or Anki.
