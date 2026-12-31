# Store listing text

Copy each block into the matching field. The stores don't format Markdown, so the blocks are plain text.

## Both stores

**Name:** Wait, What?

**Privacy policy:** https://github.com/mainardi-andrea/wait-what/blob/main/PRIVACY.md
(Chrome wants this link. Firefox wants the text of the policy itself.)

**Support:** https://github.com/mainardi-andrea/wait-what/issues

**Category:** Language Support on Firefox, Education on Chrome. If a name differs, take the closest.

**Summary** (Firefox; Chrome takes it from `manifest.json`)

```text
Click any word in Netflix, YouTube, Prime Video or MUBI subtitles to pause the video and see its definition. Save words with the line they came from and study them in Anki. Free, with no account.
```

**Description**

```text
Learn words from the films, series and videos you already watch. Click a word in the subtitles: the video pauses, and a side panel shows what it means.

LOOK UP
• Click any word in the subtitles, or type one in the search box
• Definitions in English, with example sentences where the dictionary has them
• See how common a word is and, for most languages, its level from A1 to C2 (for languages other than English and Swedish this is an estimate)
• The subtitle language is detected for you, or you can choose it

KEEP AND STUDY
• Save a word with its meaning and the subtitle it came from
• Your words are also saved as files in your Downloads folder: CSV for spreadsheets, and flashcards for Anki

WATCH
• Show subtitles in a second language together with the first, on Netflix and YouTube
• Change the size, shade, background, spacing and position of the subtitles
• Download a dictionary to look words up without a connection

LANGUAGES
Arabic, Chinese, Czech, Danish, Dutch, English, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Italian, Japanese, Korean, Norwegian Bokmål, Polish, Portuguese, Romanian, Russian, Spanish, Swedish, Turkish and Ukrainian.

GOOD TO KNOW
• Works on netflix.com, www.youtube.com, primevideo.com, mubi.com, and the video pages of amazon.com, amazon.co.uk, amazon.de and amazon.co.jp
• Netflix, Prime Video and MUBI need your own subscription
• Support for Prime Video and MUBI is new. If something is wrong there, please report it
• Subtitles that are pictures rather than text can't be clicked

PRIVACY
No account, no adverts, no tracking. Words you look up are sent to Wiktionary to get their definitions. Saved words stay on your computer.

CREDITS
Definitions: Wiktionary (CC BY-SA 4.0). Downloadable dictionaries: wiktionary-to-yomitan (CC BY-SA 4.0). Word frequency: FrequencyWords by Hermit Dave, from OpenSubtitles 2018 (CC BY-SA 4.0). English levels: CEFR-J Wordlist 1.5, compiled by Yukio Tono, Tokyo University of Foreign Studies, and Octanove Vocabulary Profile C1/C2 (CC BY-SA 4.0). Swedish levels: Swedish Kelly list, Språkbanken (CC BY 4.0).

Free and open source (GPL 3.0): https://github.com/mainardi-andrea/wait-what

Not affiliated with Netflix, YouTube, Amazon, MUBI, Wiktionary or Anki.
```

## Firefox only

**Works on:** Firefox for desktop. **Licence:** GNU General Public License v3.0. **Source code needed:** No.

**Notes for reviewers**

```text
No account is needed to test on YouTube. Netflix, Prime Video and MUBI need a subscription.

1. Open any www.youtube.com video that has subtitles, and turn on CC.
2. Click a word in the subtitles. The video pauses and a panel shows the definition from Wiktionary.
3. Click Save, then the star at the top, to see the saved words. This also writes two files to Downloads/Wait What/.
4. Optional: next to "Second" at the bottom, choose another language.

The code is plain JavaScript, with no build step, minification or third-party libraries.

Scripts in page/ run in the page's MAIN world on Netflix and YouTube, because only there can they read the player's list of subtitle tracks. They only list and load those tracks.

Data sent: the word looked up goes to en.wiktionary.org. If the user downloads a dictionary, a zip of JSON data is fetched from huggingface.co. It is parsed as data and never run as code.
```

## Chrome only

**Single purpose**

```text
Look up and learn words from video subtitles: clicking a word in the subtitles shows its definition, and words can be saved to study later.
```

**Permission reasons**

`storage`

```text
Keeps the user's settings and saved words on their computer.
```

`unlimitedStorage`

```text
Dictionaries the user chooses to download for offline use can be larger than the normal storage limit.
```

`downloads`

```text
Keeps the user's saved words in a CSV file and an Anki flashcard file in the Downloads folder, and updates them when a word is saved or removed. The extension only creates and checks its own files.
```

Host permissions (one field for all)

```text
en.wiktionary.org: gets the definition of the word the user looks up.
Netflix, YouTube, Prime Video, Amazon's video pages and MUBI: reads the subtitles on screen, makes their words clickable and shows the definition panel. On Netflix and YouTube it also loads a second subtitle track if the user chooses one.
```

**Remote code:** No, I am not using remote code. (Downloaded dictionaries are data.)

**Data used:** tick **Website content** only: the looked-up word comes from the subtitles. Then tick the three
statements: data is not sold, not used for unrelated purposes, and not used to judge creditworthiness.

**Test instructions**

```text
No account is needed. Open any www.youtube.com video that has subtitles, turn on CC, and click a word in the subtitles. The video pauses and a side panel shows the definition. Netflix, Prime Video and MUBI work the same way but need a subscription.
```
