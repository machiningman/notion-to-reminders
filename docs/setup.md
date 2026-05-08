# Setup Guide

This guide explains how to set up the Notion → Apple Reminders sync script.

The sync flow is:

```text
Notion task database
        ↓
Scriptable
        ↓
Apple Reminders
```

Notion is treated as the source of truth. Apple Reminders is used as the iOS-friendly execution layer.

## 1. Install Scriptable

Install Scriptable on your iPhone, iPad, or Mac.

The script is designed to run inside Scriptable because Scriptable can access Apple Reminders and make HTTP requests to the Notion API.

## 2. Create a Notion integration

1. Open Notion.
2. Go to **Settings → Connections**.
3. Select **Develop or manage integrations**.
4. Create a new internal integration.
5. Make sure the integration has content capabilities that can both read content and update content.
6. Copy the integration secret.

The integration secret is your Notion API token.

This script uses the integration to:

- Read tasks from your Notion database
- Write the linked Apple Reminder ID back into each synced page

If the integration cannot update content, syncing may partially work but the script will fail to store `Apple Reminder ID`.

It usually looks like this:

```text
ntn_xxxxxxxxxxxxxxxxxxxxxxxxx
```

Do not commit this token to GitHub.

## 3. Share your Notion database with the integration

Creating the integration is not enough. You must also give it access to your task database.

1. Open your Notion task database.
2. Click the `...` menu in the top-right corner.
3. Open **Connections**.
4. Add your integration.

If this step is skipped, the script will usually return a Notion API `404` error.

## 4. Get your Notion database ID

Open your Notion database in a browser.

The URL may look like this:

```text
https://www.notion.so/df587356dcd383ac92ad81fbc895fe87?v=a6287356dcd38271878d08d0d1ae6b0e
```

The database ID is:

```text
df587356dcd383ac92ad81fbc895fe87
```

The view ID is:

```text
a6287356dcd38271878d08d0d1ae6b0e
```

Use the database ID, not the view ID.

## 5. Create an Apple Reminders list

Open Apple Reminders and create a list named:

```text
Notion
```

The script will create and update reminders inside this list.

You can use a different list name, but then you must update this line in the script:

```javascript
const REMINDERS_LIST_NAME = "Notion";
```

## 6. Configure the script

Open the Scriptable script and update the config section.

Example:

```javascript
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
const DATABASE_ID = "PASTE_YOUR_DATABASE_ID_HERE";

const NOTION_VERSION = "2022-06-28";
const REMINDERS_LIST_NAME = "Notion";

const PROP_TITLE = "Task";
const PROP_STATUS = "Status";
const PROP_DEADLINE = "Deadline";
const PROP_REMINDER_ID = "Apple Reminder ID";
const PROP_TEAM = "Team";

const STATUS_TO_SYNC = "In development";
const DELETE_STALE_REMINDERS = true;
```

Make sure the Notion property names match your database exactly.

Capitalization and spacing matter.

For example:

```text
Apple Reminder ID
```

is different from:

```text
Apple reminder id
Apple Reminders ID
Reminder ID
```

The `Apple Reminder ID` property must already exist and must be editable by the integration because the script writes the linked reminder identifier back into Notion.

## 7. Run a small test

Before using the script on real tasks, create a few test tasks.

On the first run, Scriptable may ask for permission to access Apple Reminders. Allow it, or the script will not be able to create or update reminders.

Example:

| Task | Status | Team | Deadline |
|---|---|---|---|
| Test task A | In development | Research | Tomorrow |
| Test task B | In development | Personal | None |
| Test task C | Done | Research | None |

Run the script manually in Scriptable.

Expected behavior:

- `Test task A` appears in Apple Reminders.
- `Test task B` appears in Apple Reminders.
- `Test task C` does not appear.

The reminder titles should look like:

```text
Research: Test task A
Personal: Test task B
```

## 8. Test stale reminder removal

Move one synced Notion task out of `In development`, for example to `Done`.

Run the script again.

Expected behavior:

- The matching Apple Reminder is removed.

If you prefer stale reminders to be completed instead of deleted, change this line:

```javascript
const DELETE_STALE_REMINDERS = true;
```

to:

```javascript
const DELETE_STALE_REMINDERS = false;
```

## 9. Optional: automate with Apple Shortcuts

After manual testing works reliably, you can automate the script using Apple Shortcuts.

Suggested schedule:

```text
Morning
Evening
```

For example:

```text
Shortcuts → Automation → Time of Day → Run Scriptable Script
```

Real-time sync is usually unnecessary. Periodic sync is simpler and more reliable.

## 10. Recommended workflow

Use Notion for planning.

Use Apple Reminders for the iOS widget and execution layer.

```text
Notion = source of truth
Apple Reminders = active task display
```

Move tasks into `In development` when you want them to appear in Apple Reminders.

Move tasks out of `In development` when they should disappear from Apple Reminders.
