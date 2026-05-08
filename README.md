# Notion to Apple Reminders Sync

A lightweight Scriptable script that mirrors selected Notion tasks into Apple Reminders.

Notion stays the source of truth. Apple Reminders becomes the execution layer for widgets, notifications, and daily task review.

## What it does

- Syncs Notion tasks where `Status = In development`
- Creates and updates reminders in a dedicated Apple Reminders list
- Removes or completes stale reminders when tasks leave the target status
- Stores the linked Apple Reminder ID back in Notion to avoid duplicates

Reminder title format:

```text
Team: Task
```

Example:

```text
Research: Revise abstract
Personal: Buy groceries
```

## Requirements

- iPhone, iPad, or Mac with Apple Reminders
- Scriptable
- Notion account
- Notion internal integration with content capabilities that can read and update content in the task database
- A Notion database that matches the expected schema

## Quick Start

1. Create a Notion internal integration with content capabilities for both read and update access.
2. Share your task database with that integration.
3. Create an Apple Reminders list named `Notion`.
4. Copy `scriptable/notion-to-reminders.js` into Scriptable.
5. Update the config values in the script:

```javascript
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
const DATABASE_ID = "PASTE_YOUR_DATABASE_ID_HERE";
const REMINDERS_LIST_NAME = "Notion";
```

Keep your Notion token only in your local Scriptable copy. Do not commit it.

## Required Notion Properties

This setup is based on a modified version of Notion's official [Kanban board template](https://www.notion.com/templates/kanban-board).

Your task database should include:

- `Task` as the title property
- `Status` as the sync status property
- `Apple Reminder ID` as a writable text or rich-text property
- Optional `Deadline` date property
- Optional `Team` property for the `Team: Task` title prefix

The script writes each linked Apple Reminder ID back into `Apple Reminder ID`, so that property must already exist and be editable by the integration.

## Docs

- Setup guide: `docs/setup.md`
- Notion database schema: `docs/notion-database-schema.md`
- Troubleshooting: `docs/troubleshooting.md`

## Behavior

- One-way sync only: `Notion -> Apple Reminders`
- Completing or editing a reminder in Apple Reminders does not update Notion
- If a reminder is deleted manually while the Notion task is still active, the script recreates it on the next sync

## Limitations

- Not real-time sync
- Designed around a configurable but specific Notion task database schema
- Requires Scriptable and a Notion integration token

## License

MIT
