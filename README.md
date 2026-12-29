<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
    <img src="docs/images/hero-light.webp" width="100%" alt="A study desk in 3D: a laptop showing the StudyHub dashboard, a phone showing a chemistry class, books with a graduation cap, a flask, a molecule and a pencil.">
  </picture>
</p>

<h1 align="center">StudyHub</h1>

<p align="center">
  <strong>See what to do first, hand it in, get your marks.</strong><br>
  One calm place where high school students, their teachers and the school run the whole school day.
</p>

<p align="center">
  <a href="https://studyhub-iota-seven.vercel.app"><strong>Open the live site</strong></a> ·
  <a href="#take-the-tour">Take the tour</a> ·
  <a href="#how-it-is-built">How it is built</a> ·
  <a href="#run-it-yourself">Run it yourself</a>
</p>

<p align="center">
  <a href="https://github.com/iliasadeghi/studyhub/actions/workflows/ci.yml"><img src="https://github.com/iliasadeghi/studyhub/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/React-18-23479b?logo=react&logoColor=white" alt="React 18">
  <img src="https://img.shields.io/badge/TypeScript-6-23479b?logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-23479b?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Supabase-Postgres-23479b?logo=supabase&logoColor=white" alt="Supabase and Postgres">
  <img src="https://img.shields.io/badge/Vercel-hosting-23479b?logo=vercel&logoColor=white" alt="Hosted on Vercel">
</p>

## Why StudyHub

A due date on the whiteboard. A file in an email. A mark on paper. A question lost in a chat.

When school work lives in ten places, it is easy to miss something, even for students who work hard. StudyHub brings it into one place and answers the question every student has at 4 PM: **what should I do first?**

Teachers get the other half: set the work once, see who handed it in, and give marks without chasing files.

## Take the tour

### For students

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/student-dashboard-dark.webp">
  <img src="docs/images/student-dashboard-light.webp" alt="The student dashboard. The most important task is at the top, with the reason why, and the rest of the week is below.">
</picture>

**The dashboard picks the first task and says why.** The rest of the week waits below it, next to your progress and the work left in each class.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hand-in-dark.webp">
  <img src="docs/images/hand-in-light.webp" alt="The hand-in page: a written answer, two attached files, a link field and the Hand in button, with the class contents on the left.">
</picture>

**Write an answer, drop in files or add a link.** Drafts save while you work and only you can see them. On the left, each class keeps its assignments, tests, projects, quizzes, readings and notes in their own sections.

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
        <img src="docs/images/board-light.webp" alt="Tasks on a board with To do, In progress and Done columns.">
      </picture>
      <br><strong>Plan your way.</strong> See tasks as a list, a board or an urgent/important matrix, and drag them around.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/calendar-dark.webp">
        <img src="docs/images/calendar-light.webp" alt="The calendar in month view, with tasks and suggested study blocks.">
      </picture>
      <br><strong>Start early.</strong> The calendar suggests short study blocks for tests and projects, spread over the days before they are due.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/messages-dark.webp">
        <img src="docs/images/messages-light.webp" alt="A conversation between a student and a teacher, with the teacher's office hours beside it.">
      </picture>
      <br><strong>Ask your teacher.</strong> Messages arrive live, and you can book a time in office hours from the same page.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/class-dark.webp">
        <img src="docs/images/class-light.webp" alt="A chemistry class with tabs across the top and its contents in a list on the left.">
      </picture>
      <br><strong>Find everything.</strong> Each class has tabs across the top and a folding list of all its work and notes.
    </td>
  </tr>
</table>

### For teachers

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/teacher-dashboard-dark.webp">
        <img src="docs/images/teacher-dashboard-light.webp" alt="The teacher dashboard, starting with the work that needs marks.">
      </picture>
      <br><strong>Start with what needs a mark.</strong> Work to mark, booked office hours, messages and class join codes on one page.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/marks-dark.webp">
        <img src="docs/images/marks-light.webp" alt="The marks window, with each student's answer, files, mark and feedback.">
      </picture>
      <br><strong>Mark a whole class in one window.</strong> Read the answer, open the files, and give a mark in the range you chose.
    </td>
  </tr>
</table>

### For the school

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/admin-dark.webp">
  <img src="docs/images/admin-light.webp" alt="The school admin overview, with numbers for the week and teachers waiting for approval.">
</picture>

**One admin keeps the school in order:** approve teachers, manage accounts and classes, decide who can sign up, and switch features on or off. Important admin actions go into a log that can't be edited from the app.

### On a phone, day or night

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/phones-dark.webp">
  <img src="docs/images/phones-light.webp" alt="Three phones in 3D showing the dashboard, the contents of a class, and a conversation.">
</picture>

Every page is laid out again for small screens. There is a light and a dark theme, and five accent colours to pick from.

<sub>The people, classes and messages in these pictures are made up.</sub>

## Everything it does

| Area             | What you get                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Classes**      | 6-character join codes, student lists, artwork for each subject, and a folding list of all work and notes                        |
| **Tasks**        | Assignments, tests, projects, quizzes, readings and personal tasks, with steps, links, search, several filters at once and pages |
| **Hand-in**      | Text, up to 10 files (10 MB each) or a link. Drafts save on their own. Work can be changed until it is marked                    |
| **Marks**        | The teacher chooses the range for each task and can add feedback. Marked work is locked                                          |
| **Notes**        | Class notes from teachers and private notes for everyone, in Markdown with a live preview, bookmarks and a print layout          |
| **Messages**     | Live chat between a student and a teacher, with typing, online, delivered and seen signs, and ready-made templates               |
| **Calendar**     | Month and week views, dragging to a new day, and suggested study blocks                                                          |
| **Office hours** | Teachers set weekly times, students book 15-minute slots, and nobody can book the same slot twice                                |
| **School admin** | Teacher approval, accounts, classes, sign-up rules, announcements, feature switches, an archive and an action log                |
| **Everywhere**   | Command palette (`Ctrl/⌘ K`), keyboard shortcuts (`?`), light and dark themes, and full keyboard use                             |

## How it picks what comes first

There is no black box. Every open task gets points out of 100, and the dashboard shows the reasons in plain words.

| What counts      | Points   | Most points go to                                           |
| ---------------- | -------- | ----------------------------------------------------------- |
| **Due date**     | up to 45 | Overdue work, then anything due within 24 hours             |
| **Importance**   | up to 25 | Tasks marked as high importance                             |
| **Kind of work** | up to 20 | Tests, then projects, quizzes, assignments and readings     |
| **Time needed**  | up to 10 | Long tasks, with a little extra when they are due in 3 days |

The lab report in the first screenshot is due in under 24 hours (40), is of high importance (25), is an assignment (10) and takes an hour (7). That makes **82 out of 100**, so it goes first. The rules are in [`priority.ts`](src/utils/priority.ts), with [tests](src/utils/priority.test.ts) next to them.

## How it is built

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.webp">
  <img src="docs/images/architecture-light.webp" alt="A 3D model of the system. Vercel sends the app to the browser. The browser talks to Supabase, where Auth, the Data API, Realtime and Storage sit on top of row level security and a Postgres database with 14 tables.">
</picture>

- **Vercel** serves the built app, and that is almost all it does. There is no server of our own to look after.
- **The browser** runs the React app and talks to Supabase directly. Changes show at once, and if saving fails they are undone and the app says so.
- **Supabase** handles sign-in, data, live updates and files. The rules about who may see what are in the database, so they hold even if someone skips the app and calls the API.

### From assignment to mark

```mermaid
sequenceDiagram
    actor T as Teacher
    participant DB as Database
    participant F as Private files
    actor S as Student
    T->>DB: Set a lab report, marks 0 to 20
    DB-->>S: Each student in the class gets a copy
    S->>F: Upload files
    S->>DB: Save drafts, then hand in
    Note over DB: Still in the class? Not marked yet?
    DB-->>T: Ready to mark
    T->>F: Open a file with a link that lasts 60 seconds
    T->>DB: Save the mark and feedback
    DB-->>S: 18 out of 20, and the work is locked
```

### Built with

| Part        | Tools                                                                        |
| ----------- | ---------------------------------------------------------------------------- |
| **App**     | React 18, TypeScript, Vite, React Router, Zustand                            |
| **Design**  | Tailwind CSS 4, Framer Motion, dnd kit, Lucide icons                         |
| **Data**    | Supabase: Postgres, Auth, Row Level Security, Realtime and Storage           |
| **Quality** | Vitest, ESLint with accessibility rules, Prettier, database tests, GitHub CI |
| **Hosting** | Vercel, with a daily check that keeps the free database awake                |

## Private by design

School data is about young people, so privacy is checked in the database and not only on the screen.

- **Every table has row level security.** Students see their own tasks, their own private notes and the classes they joined. Visitors who are not signed in can read nothing except the school's name, colour and sign-up rules.
- **Work stays between student and teacher.** A draft is private. Once it is handed in, only the teacher of that class can open it. Classmates and other teachers can't.
- **Files are never public.** They are in a private store and open through links that stop working after 60 seconds.
- **Conversations belong to two people.** The admin can review one when it is needed, read-only, and each time is written to the log.
- **Roles can't be faked.** Nobody can sign up as an admin, and new teachers wait for approval.

These rules are tested. [`rls_checks.sql`](supabase/tests/rls_checks.sql) acts as students, teachers and strangers, tries more than 100 things, and must fail to break in. CI runs it on an empty database for every push to `main` and every pull request.

## Run it yourself

You need **Node 22 (22.12 or newer) or 24** and a free [Supabase](https://supabase.com) project.

1. **Get the code**

   ```bash
   git clone https://github.com/iliasadeghi/studyhub.git
   cd studyhub
   npm install
   ```

2. **Add your keys.** Copy `.env.example` to `.env.local` and fill in your Supabase project URL and the **publishable / anon** key. Never use the secret or `service_role` key here.

3. **Create the database.** Run the files in [`supabase/migrations`](supabase/migrations) in order, in the Supabase SQL Editor. Or use the command line:

   ```bash
   npx supabase login
   npx supabase link
   npx supabase db push
   ```

4. **Allow local sign-in.** In Supabase, open Authentication → URL Configuration and add `http://localhost:5173/**` as a redirect URL.

5. **Start it**

   ```bash
   npm run dev
   ```

<details>
<summary><strong>Make the school admin</strong></summary>

<br>

Sign up a normal account and confirm the email. Then run both lines together in the SQL Editor:

```sql
select set_config('app.admin_change', 'on', true);
update public.profiles set role = 'admin', status = 'active', onboarded = true where email = 'admin@your-school.org';
```

There can only be one admin, and roles can't be changed this way from the app.

</details>

<details>
<summary><strong>Put it online</strong></summary>

<br>

- **Vercel** builds every push to `main`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the project settings. [`vercel.json`](vercel.json) has the routes, caching, security headers and the daily check.
- **Supabase Auth → URL Configuration:** set the Site URL to your Vercel address, and add that address and localhost as redirect URLs.
- **Email:** sign-in emails go through [Brevo](https://www.brevo.com) (`smtp-relay.brevo.com:587`). The free plan sends up to 300 a day. They are more likely to reach the inbox if you verify your own domain.

</details>

### Before you push

```bash
npm run lint      # code rules and accessibility
npm test          # unit tests
npm run build     # type check and production build
npm run format    # tidy the code
```

To test the database rules, paste [`rls_checks.sql`](supabase/tests/rls_checks.sql) into the SQL Editor and run it. It should print `ALL RLS CHECKS PASSED`, and it undoes everything it creates.

### Find your way around

```
src/
  app/          routes, sign-in state and theme
  features/     one folder per part: tasks, classes, notes, calendar, messages, admin …
  components/   shared buttons, windows, forms and the command palette
  stores/       app state (Zustand)
  services/     everything that talks to Supabase
  utils/        priority score, dates, study plan, with tests
supabase/
  migrations/   tables, security rules and functions, in order
  tests/        rls_checks.sql
api/            the daily check
docs/           pictures and the 3D model
```

## Turn it around

<p align="center">
  <a href="docs/study-stack.stl">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/images/model-dark-still.webp">
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/model-light-still.webp">
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/model-dark.webp">
      <img src="docs/images/model-light.webp" width="560" alt="A 3D model of three books, a graduation cap and a pencil, slowly turning.">
    </picture>
  </a>
</p>

<p align="center">
  The study stack is a real 3D model. <a href="docs/study-stack.stl"><strong>Open it</strong></a> and drag to look at it from every side.
</p>

---

<p align="center">
  Found a bug or have an idea? <a href="https://github.com/iliasadeghi/studyhub/issues">Open an issue</a>.<br>
  Built for students who have better things to do than search for their homework.
</p>
