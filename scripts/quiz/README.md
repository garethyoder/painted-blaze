# Quiz questions

The questions of the trail quiz, also for use in social media posts. One JSON file for each subject.

    python scripts/build_quiz.py

checks them all and writes `data/quiz.js` for the map and `social.csv` for posts, which opens in a spreadsheet.

## A question

    {"level": "easy", "topic": "history", "trail": "pinhoti-al", "q": "...?", "right": "...",
     "wrong": ["...", "...", "..."], "fact": "...", "source": "https://...", "at": [-85.8, 33.5]}

- `level` is easy, medium or hard. `topic` is history, people, geography, route, nature, culture, safety or records.
- `trail` is the id of the trail that the map goes to, or null. `at` is optional: longitude and latitude of the place.
- `q` at most 160 characters, each answer 70, `fact` 260. The fact has to make sense on its own in a post.
- `source` is a page that states the answer. Never write a question from memory, and never guess.
- Write in your own words. No crimes or deaths, and no private people.

## Photos

`photos/quiz/` has photos from Wikimedia Commons, under 300 KB each. `media.json` says for each who took it, its license and
its page. Only CC0, public domain, CC BY and CC BY-SA. **A post with one of them has to name the photographer and the license,
and for CC BY-SA a changed picture has to be shared under the same license.** `social.csv` has these for each question.

## Before posting

The questions were written by AI agents from web pages, often from summaries of them, and no one has checked them all against
their sources. Open the `source` of a question before you post it, above all for records, rules and "first" claims, which
change or are disputed.
