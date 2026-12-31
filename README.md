# Acting Tools

A mobile-first, Hebrew-first (English switchable) set of tools for actors. After signing in
there are two tools:

- **לימוד טקסט (Learn a script)** — upload a scene, choose who you are, and the app speaks every
  other character with a fitting voice, stops on your lines and continues when you tap.
- **טבלה בשיטת צ׳בק (Chubbuck worksheet)** — upload a scene, confirm the text, and download a
  Word file: a framed box of general questions (overall objective, substitution, scene objective,
  obstacles, moment before, given circumstances, place and fourth wall) and a table with one row
  per speech and the columns (right to left) obstacles / text / actions / doings / inner dialogue,
  with no horizontal lines between speeches. Worksheets are saved per user and can be downloaded
  again, edited or deleted. **No AI is used for this tool**: the file (PDF, Word, ODT, RTF, HTML or
  text) is read in the browser and the speakers are found by code from the layout (bold or styled
  names on their own line, `NAME: text`, bold name prefix, `NAME - text`, capitals). The text is
  kept exactly as written, and the check screen can fix anything the code got wrong (rename or add
  characters, change a speaker, merge, split at the cursor, add or delete a speech). The reading
  code is `lib/script/`, shared in spirit with the standalone Chubbuck Table project.
- **יומן חזרות (Rehearsal diary)** — a shared calendar of the studio: everyone sees every booking, books
  free hours for themselves (once or every week) and can change only their own. Overlapping bookings are
  refused. The studio rules open from a button above the calendar.
- **מאגר סצינות (Scene library)** — the scenes of the studio's Google Drive folder, shown in the app: by category (the
  folders), with a search, each scene opening as text with a download button. The server reads the folder
  (`lib/scene-library.ts`), so users never see Drive; files added, renamed or removed there
  change in the app by themselves within about two minutes, also on a screen that is already open. Also a formatter
  that turns an uploaded scene into a Word file in the Chubbuck Israel layout, ready to add to the folder.

## How script learning works

1. **Upload** a PDF, Word, ODT, RTF, HTML or text file. The file is read in the browser. A language
   model (Gemini, the same key as the character arc) then labels every line: a speaker's name, something
   said, a stage direction, or not part of the scene. The speeches are built from the original lines, so
   the text stays exactly as in the file; the model never rewrites it. Stage directions, narration and
   scene headings are put in `(parentheses)`; whatever is in brackets is shown, never spoken. The model
   also fills in each character's gender. If the model is not configured, fails, or the user passed the
   monthly limit (80 scripts), the same job is done by code from the layout alone, as before.
2. **Confirm** the characters (name, gender, voice with preview), choose **who you are**, then confirm
   the lines. Without the model, gender is only filled in when the name says so ("הוא", "אמא").
3. **Choose how the other characters are recorded**: AI voices (the default, **Inworld TTS**) or the
   user's own voice. With own voice, a recorder goes through the other characters' lines one by one
   (record, listen, record again, save). Recordings are stored in the database and are created once;
   Play never re-creates them.
4. **Play**: the scene is shown as a printed script page (bold names, indented speeches, stage directions
   across the page) that scrolls with the scene. Your own lines are marked in yellow, like a highlighter;
   the speech being said has a bar beside it and its words turn from grey to black as they are spoken.
   How the scene goes on after your line depends on the play mode:
   - **At my own pace** (default): the app waits for a tap on the screen / Enter / Space.
   - **The app listens to me**: say your line out loud and the scene goes on by itself. The microphone is
     open only on your lines; at every pause what you said is sent to `/api/listen`, Gemini (Flash-Lite by
     default, `GEMINI_LISTEN_MODEL` to change it) turns it into text, and it is compared with the line
     (`lib/listen.ts`). Without Gemini the scene goes on at your first pause. A tap still works.
   - **Non-stop – the other speaker only / both speakers**: the scene plays straight through once,
     without stopping; your lines are a silence of their length, or are played too.

Extras: start from any line, continue where you stopped, memorize mode (hides your lines; peek at the current one),
speech speed, replay last cue, pause, change who you are, switch between AI and own recordings,
edit lines, re-record a line or all lines, open the original file.

**No AI language model is used anywhere in the app.** The only paid service is Inworld (voices).
Hebrew pronunciation of a line can be fixed by hand in Settings: write a phonetic spelling or
`/IPA/` in the line's pronunciation field and re-record.

## Saving on AI requests, and pronunciation

- **One split per script, for everyone.** The labels the language model gives a script are stored under a
  one-way fingerprint (SHA-256) of the script's lines; the script itself is not stored. The same script
  uploaded again, by anyone, in script learning or in the worksheet tool, is split from the stored labels
  without a new request. A version in the fingerprint is raised whenever the instructions change.
- **One AI recording per line, for everyone.** An AI recording is identified by its exact text, voice and
  model. Before calling Inworld the server looks for an AI recording with the same identity and copies it.
  Recordings users make in their own voice are never shared; "record again" always makes a new one.
- **Vowel marks (ניקוד) for the voices.** Before Hebrew lines get AI recordings, the language model marks
  the ambiguous words (who is spoken to: "אותך", "לך", "שלך"; meaning: "ספר") with vowels, knowing every
  character's gender. Only vowels can be added: a marked word must be the same word once its marks are
  removed. The marks are kept in their own column, used only by the voice and never shown; they drop by
  themselves when the line is edited, and a pronunciation the user types always wins. The answer is stored
  and shared like the labels. The admin panel has a switch to turn this off.

## Chubbuck worksheet: who says what

The worksheet tool splits the uploaded script into speeches the same way script learning does: the
language model labels each line, the speeches are built from the original text, and stage directions
and narration are put in `(parentheses)`. Without the model (no key, a failure, or the monthly limit)
the code-only parser is used, as before.

## Character arc (ניתוח מהלך של דמות)

The actor adds one or more script files (a film, a play, or the episodes of a series) and writes the
name of their character. The files are read in the browser; the text of each file is sent to Gemini,
which returns a summary of every scene the character is in or is talked about in (first person, up to
four lines, facts only). The app adds the four questions after each scene (מטרת הסצינה, ביטים מרכזיים,
איך אני נכנס/ת, איך אני יוצא/ת). Each analysis is saved per user (up to 100): the tool opens on the list
of saved analyses, and on an analysis's page the actor can write the answers under each scene; they
are saved automatically and included in the Word file and the copied text. An analysis can be deleted.
Limit: 60 analysed files per user per month, 12 files at a time.

## Admin panel

`/admin` is open only to the accounts listed in `EXTENDED_LIMIT_EMAILS` (the email must be verified).
It has a switch for **AI voices (Inworld)**. When it is off no request is sent to Inworld: new scenes
can only be recorded in the user's own voice, voice pickers are hidden, and AI recordings that already
exist keep playing.

It also shows **Inworld usage this month** — characters sent, recordings, voice previews, new scenes
and an estimated cost, in total (counted from the moment this feature was deployed).
The estimate uses $10 per million characters.

A **Users** section lists the registered accounts from Clerk, newest first: the first ten, "show more"
for the next ten, and a search by name or email. Each row shows when the account joined and how many worksheets
it saved, and has a **Delete** button (after a confirmation) that removes the Clerk account together with
its scenes, recordings and worksheets. Admin accounts cannot be deleted from the panel.

## Fault reports and suggestions

The foot of every page has two links, **דיווח על תקלה** and **הצעה לשיפור**. Each opens a short form;
what the user writes is saved with their account and the page they were on (up to 20 messages per
account per day). Only admins see the messages, in the admin panel under **פניות משתמשים**: filter by
kind, mark as handled, or delete.

## Stack

Next.js (App Router) — frontend and API routes in one project, deployable to Vercel as is.
Postgres (Supabase) stores scripts, the original file and the recordings. Tables are created
automatically on first request.

## Accounts and limits

Users register and sign in with [Clerk](https://clerk.com). Every scene belongs to the user who
created it; nobody else can read, change or play it.

| Limit | Value |
| --- | --- |
| New scenes per user | 20 per calendar month (UTC). Deleting a scene does not give one back. |
| Upload size | 4MB |
| Script length | 10 pages (PDF) and 4,000 words (any file, however few pages). Accounts listed in `EXTENDED_LIMIT_EMAILS` get 30 pages and 12,000 words. Longer scripts are rejected before any analysis; the word limit also applies to edited text when it is saved. |
| Saved worksheets | 100 per user |

## Environment variables

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk Dashboard → API keys. |
| `CLERK_SECRET_KEY` | Clerk Dashboard → API keys. |
| `DB_URL` | Supabase **Transaction pooler** connection string (port 6543). The direct `db.<ref>.supabase.co:5432` string is IPv6-only and does not work on Vercel. |
| `INWORLD_API_KEY` | The Base64 "Basic" key from the Inworld portal. |
| `GEMINI_API_KEY` | Needed for **ניתוח מהלך של דמות** (character arc). A Gemini API key from Google AI Studio. Without it that tool shows "not set up"; the rest of the app works. |
| `GEMINI_MODEL` | Optional. A fixed Gemini model. By default the app asks Google for the models the key can use and takes the newest stable `flash` one. |
| `EXTENDED_LIMIT_EMAILS` | Optional. Comma-separated emails whose accounts get the 30-page limit and the admin panel. The email must be verified in Clerk. |
| `INWORLD_MODEL` | Optional, default `inworld-tts-2`. Recordings made earlier with the 1.5 models stay valid. |
| `ADAM_API_KEY` + `ADAM_API_KEY_EMAIL` | Optional. A personal Inworld key and the (verified) email of the account it belongs to: that account's AI recordings are made with this key instead of `INWORLD_API_KEY`, also when AI voices are switched off in the admin panel. |
| `GOOGLE_SERVICE_ACCOUNT` | For the scene library: the JSON key of a Google service account (Drive API enabled) that the folder is shared with as a viewer. The folder itself can then be private. |
| `GOOGLE_DRIVE_API_KEY` | Instead of the service account: an API key with the Drive API enabled. Works only while the folder is open to anyone with the link. |
| `SCENES_FOLDER_ID` | Optional. Another Drive folder for the scene library. |
| `CLERK_JWT_KEY` | Optional. Clerk's JWKS public key, to verify sessions without a network request. |

## Deploy on Vercel

1. vercel.com → **Add New → Project** → import this repository (framework is detected as Next.js; no settings to change).
2. Add the environment variables above and press **Deploy**.
3. Open the site, register, and upload a scene.

Clerk development keys (`pk_test_…`) work on a `*.vercel.app` address but are for testing only.
A Clerk production instance needs a domain you own.

## Local development

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
npm test
```
