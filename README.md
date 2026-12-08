# MCE Votes (React)

Voting platform for district / regional awards. **React + Next.js** (pages and server routes in one project), Bootstrap 5, FR/EN, SQLite.

## Install (Node.js 20.9 or newer)
```bash
npm install
cp .env.example .env.local   # then set ADMIN_KEY and SESSION_SECRET
npm run dev                  # http://localhost:3000
```
Production: `npm run build && npm start`, served over **HTTPS** (required for location). On a server, [docs/DEPLOY.md](docs/DEPLOY.md) runs that build with Docker Compose and a DuckDNS name. The app itself is not built into an image.

- `ADMIN_KEY`: at least 8 characters.
- `SESSION_SECRET`: at least 32 random characters. Changing it invalidates all jury and representative codes.
- Database: the file `data/votes.db` is created automatically. On a host without a permanent disk (for example Vercel), set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` to a hosted SQLite (Turso) database.
- Back up the database before and during voting.

## Tests
```bash
npm run build && npm test    # API tests on a throwaway database
```

## Structure
- `app/`: pages (`/`, `/vote/[id]`, `/access`, `/admin/...`) and server routes (`app/api/`)
- `components/`: shared React components
- `lib/`: database, sessions, voting rules, location helper, `lang/fr.json` and `lang/en.json`

## Roles
- **Voter**: picks a category (plus its code if private), chooses or rates, gives name, phone and group, then validates. Location is asked only when that category requires it. One vote per phone per category. Each nominee belongs to a parish or a district, whichever level the event uses, and that name is shown with the nominee.
- **Jury**: 6-character code at `/access`. Sees voters of all groups and what they chose.
- **Representative**: 6-character code at `/access`. Sees voters of all groups, never what they voted for.
- **Admin**: `/admin` with `ADMIN_KEY`. Event, categories, criteria, groups, nominees and photos, representatives, jury, codes, results. Each of those screens is read-only until Edit; Save and Cancel then apply or drop the changes. On the results screen, each vote shows when it was cast, and More lists every vote. Votes stay read-only until Edit; a delete is kept until Save, and Cancel puts a wrongly removed vote back. After it is saved, the vote stays in a history and can be restored until that number votes again in the category. A group name can be corrected too. Criterion points can change while the total stays within 100 and no vote already exceeds the new maximum.

## Voting modes
The event sets a default; each category can override it: one nominee, one or more, or rating.
Rating criteria belong to the category and must total exactly 100 before it can be voted on.
In Admin > Categories > Criteria, use **Edit** and the up/down arrows to set their order on the ballot. Reordering leaves points and existing scores unchanged.
A rating category can require every nominee, or let voters rate only the ones they choose. A nominee they start must still be scored on every criterion.
Location works the same way: the event default applies to every category, and a category can require it or turn it off. A category that already has votes cannot change mode or location.

## Differences from the Laravel version
- The database starts empty. Laravel data is not imported.
- SQLite / Turso only (no MySQL or PostgreSQL).
- Resetting a code now also ends access already granted with the old one.
- A category with votes can no longer change voting mode.
- A rating average counts only the voters who rated that nominee.
- Photos are cropped square, shrunk, and stored in the database.

## Public pages
- `/` welcome: title, message, date and place, countdown, categories, nominees, how to vote
- `/nominees`: filter by category, search, vote from a nominee card. A nominee can also show years of service, responsibilities (one per line, shown as a list) and a short note.
- `/ranking`: podium and list, only when published. A private category keeps its ranking private, and hides its nominees, unless that category publishes them. Voting still requires the code.

Set the optional opening and closing times under Admin > Event. Times use the administrator’s local time zone. Leave the opening time blank to start as soon as voting is enabled, or set a date to start automatically and show a countdown. The voting switch can pause voting regardless of the schedule.
Under Welcome page, set the message, date and place, banner picture, and **Publish the ranking**.
The ranking is off by default. It shows positions and percentages (never vote counts) from the first vote in a category.

## Not included
Phone OTP check, jury scoring grid (70% jury / 30% public). Phone numbers and GPS positions are not verified and can be faked.
