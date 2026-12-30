# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Language learners who watch series and films in the language they are learning. They meet a word they
don't know in the subtitles, want its meaning without losing the scene, and want to study it later.

## Product Purpose

A browser extension that makes subtitles clickable. Clicking a word pauses the video and shows its
dictionary definition in a side panel. Words can be saved with the subtitle they came from and studied
as flashcards. Success means learning words from what you watch, without leaving the video.

## Positioning

Definitions come from Wiktionary, optionally from a dictionary downloaded to the computer. There is no
account and no server of its own.

## Operating Context

- Runs on top of Netflix, YouTube, Prime Video and MUBI, beside a playing video.
- Saved words go to CSV files for spreadsheets and to flashcard files for Anki.
- Works in Firefox (the main browser) and Chrome.

## Capabilities and Constraints

- Lookup by click or by typing, with automatic detection of the subtitle language.
- How common a word is, and its language level from A1 to C2, some of it estimated.
- A second language shown together with the first, on Netflix and YouTube.
- Adjustable subtitle appearance, separately for each language.
- Definitions are in English only.
- Prime Video and MUBI have only been tested on mock pages.
- Plain JavaScript and CSS, with no build step.

## Brand Commitments

- The name is "Wait, What?".

## Product Principles

1. When a choice is a trade-off, help the person learn: levels, examples, saved words and flashcards
   deserve the space.
2. It is meant for the Firefox and Chrome stores, so it must make sense to newcomers.
3. Saved words belong to the user: they are kept in files that other programs can open.
