# Notion to Apple Reminders Sync

A lightweight Scriptable script that mirrors selected Notion tasks into Apple Reminders.

Notion stays the source of truth. Apple Reminders becomes the execution layer for widgets, notifications, and daily task review.

## What it does

- Syncs Notion tasks where `Status = In development`
- Rebuilds a dedicated Apple Reminders list from the current Notion state on each run
- Uses the reminder title format `Team: Task`

Example:

```text
Research: Revise abstract
Personal: Buy groceries
```

## Preview

Notion task database:

![Notion screenshot](screenshot/notion-screenshot.jpg)

Apple Reminders output:

![Apple Reminders screenshot](screenshot/reminders-screenshot.jpg)

## Requirements

- iPhone, iPad, or Mac with Apple Reminders
- Scriptable
- Notion account
- Notion internal integration with content capabilities that can read content in the task database
- A Notion database that matches the expected schema

## Quick Start

1. Create a Notion internal integration with read content access.
2. Share your task database with that integration.
3. Create a dedicated Apple Reminders list named `Notion`.
4. Copy `scriptable/notion-to-reminders.js` into Scriptable.
5. Update the config values in the script:

```javascript
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
const DATABASE_ID = "PASTE_YOUR_DATABASE_ID_HERE";
const REMINDERS_LIST_NAME = "Notion";
```

Keep your Notion token only in your local Scriptable copy. Do not commit it.

## Telegram Reminders

A lightweight GitHub Actions workflow that sends a Telegram check-in message with your current "In development" tasks.

### What it does

- Queries the same Notion database every 2 hours from 11:00–20:00 Taiwan time, every day
- Groups tasks by Team and shows Deadline if available
- Sends a short message to your Telegram chat
- Supports manual trigger for testing

### Setup

1. Create a Telegram bot via [@BotFather](https://t.me/BotFather) and get the bot token.
2. Send a message to your bot, then get your chat ID from [@userinfobot](https://t.me/userinfobot).
3. Add these secrets to your GitHub repo (**Settings > Secrets and variables > Actions**):

| Secret | Value |
|---|---|
| `NOTION_TOKEN` | Your Notion internal integration token |
| `NOTION_DATABASE_ID` | Your Notion database ID |
| `TELEGRAM_BOT_TOKEN` | Token from @BotFather |
| `TELEGRAM_CHAT_ID` | Your numeric chat ID |

### Manual test

Go to the **Actions** tab → **Hourly Notion Telegram Reminder** → **Run workflow**.

## Required Notion Properties

This setup is based on a modified version of Notion's official [Kanban board template](https://www.notion.com/templates/kanban-board).

Your task database should include:

- `Task` as the title property
- `Status` as the sync status property
- Optional `Deadline` date property
- Optional `Team` property for the `Team: Task` title prefix

## Docs

- Setup guide: `docs/setup.md`
- Notion database schema: `docs/notion-database-schema.md`
- Troubleshooting: `docs/troubleshooting.md`

## Behavior

- One-way sync only: `Notion -> Apple Reminders`
- The configured Apple Reminders list is generated output and is fully refreshed on each run
- Completing, editing, or reorganizing reminders in that list is temporary and may be overwritten on the next sync
- Complete tasks in Notion, not in the synced Apple Reminders list
- Use a dedicated Reminders list for this script only
- If a sync fails after clearing the list, run it again to rebuild the list

## Limitations

- Not real-time sync
- Designed around a configurable but specific Notion task database schema
- Requires Scriptable and a Notion integration token

## License

MIT
