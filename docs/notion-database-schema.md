# Notion Database Schema

This script expects a Notion task database with a specific set of properties.

This schema is based on a modified version of Notion's official [Kanban board template](https://www.notion.com/templates/kanban-board). The template must be adjusted to include the properties listed below before the script can sync correctly.

The default behavior is:

```text
Sync tasks where Status = In development
```

Those tasks are mirrored into Apple Reminders.

## Required properties

| Property | Type | Required | Purpose |
|---|---|---:|---|
| `Task` | Title | Yes | Main task title |
| `Status` | Status | Yes | Determines whether the task should sync |
| `Deadline` | Date | Optional | Used as the Apple Reminder due date |
| `Team` | Select / Multi-select / Text | Optional | Used as the prefix in Apple Reminders |

## Property details

### `Task`

This must be the Notion database title property.

It is used as the main reminder title.

Example:

```text
Revise manuscript
```

If the task has a team, the Apple Reminder will be shown as:

```text
Research: Revise manuscript
```

If your title property has a different name, update this line in the script:

```javascript
const PROP_TITLE = "Task";
```

### `Status`

This property controls which tasks are synced.

By default, the script syncs only:

```text
In development
```

The default config is:

```javascript
const PROP_STATUS = "Status";
const STATUS_TO_SYNC = "In development";
```

If you want to sync a different status, change:

```javascript
const STATUS_TO_SYNC = "In development";
```

Example:

```javascript
const STATUS_TO_SYNC = "Doing";
```

## Status property type

The script assumes that `Status` is a Notion `Status` property.

The Notion API filter looks like this:

```javascript
filter: {
  property: PROP_STATUS,
  status: {
    equals: STATUS_TO_SYNC
  }
}
```

If your database uses a `Select` property instead of a `Status` property, change the filter to:

```javascript
filter: {
  property: PROP_STATUS,
  select: {
    equals: STATUS_TO_SYNC
  }
}
```

### `Deadline`

This should be a Notion date property.

If a task has a deadline, the script sets the Apple Reminder due date.

If the deadline is empty, the Apple Reminder is created without a due date.

Date-only values such as `2026-05-09` are treated as local calendar dates so they stay on the expected day in Apple Reminders.

The default config is:

```javascript
const PROP_DEADLINE = "Deadline";
```

If your database uses a different name, update the script.

### `Team`

This property is optional.

It is used to format the Apple Reminder title as:

```text
Team: Task
```

Examples:

```text
Research: Write introduction
Personal: Buy groceries
```

Supported `Team` property types:

- Select
- Multi-select
- Status
- Rich text

If the task has no team, the reminder title will just use the task title.

The default config is:

```javascript
const PROP_TEAM = "Team";
```

## Example database

| Task | Status | Deadline | Team |
|---|---|---|---|
| Revise abstract | In development | Tomorrow | Research |
| Buy groceries | In development | Today | Personal |
| Submit final draft | Done | Friday | Research |
| Read paper | Not started | None | Research |

Only the tasks with:

```text
Status = In development
```

will appear in Apple Reminders.

## Apple Reminder title format

The script uses this format:

```text
Team: Task
```

Example:

| Team | Task | Apple Reminder title |
|---|---|---|
| Research | Revise abstract | Research: Revise abstract |
| Personal | Buy groceries | Personal: Buy groceries |
| Empty | Read paper | Read paper |

## Refresh behavior

The script fully refreshes the configured Apple Reminders list on each run.

That means:

- active Notion tasks are recreated in Apple Reminders
- tasks no longer in the target status disappear from Apple Reminders
- manual edits, completion, or reordering in that Reminders list may be lost on the next sync

Use a dedicated Reminders list for this script only.

If a sync fails after the list is cleared, run the script again to rebuild it from Notion.
