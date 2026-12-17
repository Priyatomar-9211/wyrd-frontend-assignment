# All work: design note

## Three questions at 10 am
1. What is late or blocked?
2. What is due today?
3. Who needs chasing, and what is waiting on the client?

## What changed and why
- **Added:** four counts (late, blocked, due today, client review). Click one to filter.
- **Grouped:** Needs attention, Due today, Next 3 days, Later, Done. Each job appears once.
- **Hidden behind a click:** Later, Done, and rows after the first 15 in a group.
- **Merged:** client, brand, type and ID sit under the title instead of in separate columns.
- **Changed:** due dates show "3 days late" or "Today"; initials became first names.
- **Kept:** all job fields. No data fields were added.

## Decisions
- A job past its due date counts as late in any unfinished status, including client review.
- "Today" comes from the data file, not the device clock.
- The overloaded state repeats the real 50 jobs five times.
- Sidebar links other than clients were placeholders in the original and still are.

## Use of AI
I used Claude to analyse the data, plan the design, write the code and draft this note.
