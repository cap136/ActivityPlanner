# Activity Planner

Your Craft & Activity Planner as a website: a year timeline of crafts and activities (from Timeline Builder) plus a library you can browse and filter (styled like the Lesson Planner).

Site: https://cap136.github.io/ActivityPlanner/

## Pages

- **My plans / New plan.** Answer a few questions (ages, what the lanes follow, supplies, supervision level, dates, how long each activity runs). You get a draft timeline with one lane per activity section, SEL competency or executive function skill. Drag activities to move them, drag the edges to change how long they run, tap a name to rename it, tap the dots for supplies, steps, adaptations, safety and linked lessons, and park what you don't need. Undo, redo, history, templates, print and Shared rooms work the same as Timeline Builder.
- **Library.** All activities, with filters for section, SEL, EF, age, supervision and "I have everything". Lessons & resources (your Lessons & Resources tab) with "Activities that go with it". Find by skill.
- **Supplies & safety.** What can I make (fewest missing supplies first, plus Buy next), My supplies (tap to mark on hand), Safety lookup, Supervision levels.
- **Parent survey.** The form link to send families, counts by item (no names), and a printable paper copy.

Activities link out to **Activity Recipes** (open or make a visual recipe) and **Lesson Planner** (Send to Lesson Planner fills in the name, date, supplies, steps, SEL standards and linked lessons).

## Where the data comes from

`connect/planner-connect.gs` reads the Craft & Activity Planner sheet live: Activities, Supplies Key, Lessons & Resources, SEL & EF Skills, Safety Lookup and Participation by Item. It never sends Survey Responses, Participation Summary or the "Kids to check" column, so no child or family information reaches the site. The same script saves plans, templates and your supply list to a separate **Activity Planner - Plans** sheet, so phone and computer match.

Without the script connected, the site still works with the starter activity and supply list from Activity Recipes, and plans save in the browser.

### Connect it (once, about 5 minutes)

1. Make a Google Sheet named **Activity Planner - Plans**.
2. Go to script.new, paste [`connect/planner-connect.gs`](connect/planner-connect.gs) as Code.gs, and put the Plans sheet's ID in `SHEET_ID`.
3. Run **setup** once and allow it.
4. Deploy → New deployment → Web app. Execute as **Me**, Who has access **Anyone**. Copy the Web app URL.
5. Put the URL in `config.js` (`api: '...'`), or paste it in **Settings** on the site.

## Files

- `index.html`, `style.css`, `app.js`: the site
- `config.js`: this copy's settings
- `data/standards.json`: Ohio SEL standards for the standard chips
- `connect/planner-connect.gs`: the Apps Script backend
