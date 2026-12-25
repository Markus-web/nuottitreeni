# 0013: Practice first on every screen, and a daily plan

- Status: accepted
- Date: 2026-12-25

## Context

Two things stood in a beginner's way in 1.3.0:
- On a phone, the exercise started below the header, the introduction and the help box. The staff and the keys did not fit on the screen together, and a piece showed the whole score while only one bar was being played.
- After the first lesson, the home page did not say what to do next. The app knew which notes were weak, but only free practice and the note order inside a round used that.

What research and teachers say:
- Practising sight-reading helps, but no single method stands out. A [meta-analysis from 2014](https://journals.sagepub.com/doi/10.1177/0305735612463770) found a small average effect. Ear training, controlled reading, creative activities and singing helped most.
- [Hardy's review of piano sight-reading research](http://sightreadingmastery.com/dianne-hardy-teaching-sight-reading-at-the-piano/research.htm) favours reading patterns and distances between notes over naming every note.
- Mixing several kinds of tasks in one session often helps later recall, also in some music studies ([review](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8476370/)). Results vary between studies.
- Many piano teachers teach a few landmark notes and read the rest from them ([example](https://colourfulkeys.ie/note-identification-methods-one/)). This is teaching practice, not a proven result.

## Decision

- **Practice first.** On practice and piece pages the exercise, its buttons and the keys come first. Help, options, printing and history come after them. While a piece runs, small screens show only the line being played and the next one.
- **Today's practice.** The home page of a returning player shows a short list: a review of weak notes, the next lesson, a phrase round and a piece. The list is worked out in the browser from the progress that is already stored (`src/core/plan.js`). It has no streaks, no reminders and no penalties, and every other exercise stays open.
- **Review** is a normal drill with its own lesson id, `review`. Its pool is the notes that the player has already practised, weakest first.
- **New lessons** follow the reading order above: landmark notes before the grand staff, then intervals and triads as shapes after key signatures.
- **Calm pieces of our own.** Learners ask for the quiet music of games and films. That music is under copyright, so the app has three original pieces in a similar mood, and it reads the MIDI and MusicXML files that the user has.

## Consequences

- New ids: lessons `landmarks`, `intervals`, `triads` and `review`, and five pieces. The progress format does not change, but an instance must run 1.4.0 before it accepts progress with these ids.
- The plan is a suggestion built from simple rules, not a tested teaching method. The app does not claim more.
- Page order on practice pages is a layout rule now. A new option goes below the keys, not above them.
