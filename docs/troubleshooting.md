# Troubleshooting

This document covers common issues when using the Notion → Apple Reminders sync script.

## The script says `Found 0 Notion task(s)`

This usually means the Notion API is working, but the filter found no matching tasks.

Check these:

### 1. Is the task really in the target status?

The default target status is:

```text
In development
```

The script uses:

```javascript
const STATUS_TO_SYNC = "In development";
```

The text must match exactly.

These are different:

```text
In development
In Development
In progress
Development
```

### 2. Is `Status` the correct property name?

The default config is:

```javascript
const PROP_STATUS = "Status";
```

If your Notion property has another name, update the script.

### 3. Is your `Status` property actually a Status property?

The default script assumes Notion's `Status` type:

```javascript
status: {
  equals: STATUS_TO_SYNC
}
```

If your property is a `Select` type, change it to:

```javascript
select: {
  equals: STATUS_TO_SYNC
}
```

### 4. Are you using the correct database ID?

Use the database ID, not the view ID.

Example URL:

```text
https://www.notion.so/df587356dcd383ac92ad81fbc895fe87?v=a6287356dcd38271878d08d0d1ae6b0e
```

Database ID:

```text
df587356dcd383ac92ad81fbc895fe87
```

View ID:

```text
a6287356dcd38271878d08d0d1ae6b0e
```

Only the database ID should be used.

### 5. Did you share the database with your Notion integration?

Open the Notion database.

Then:

```text
... → Connections → Add your integration
```

Without this, the integration may not be able to access the database.

### 6. Can the integration read and update content?

The script needs both capabilities:

- Read content to query the database
- Update content to write `Apple Reminder ID` back into synced pages

If the integration is missing update capability, the script may find tasks but fail later when saving the linked reminder ID.

## Notion API error 401

A `401` error usually means the token is wrong.

Check:

- Did you paste the correct Notion integration token?
- Did you accidentally include extra spaces?
- Did you regenerate the token but forget to update the script?
- Did you publish or expose the token and then revoke it?

Fix:

1. Go to Notion integration settings.
2. Regenerate or copy the integration secret.
3. Paste it into the script:

```javascript
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
```

## Notion API error 404

A `404` error usually means the database cannot be accessed.

Common causes:

### Wrong database ID

Make sure you are using the database ID, not the view ID.

### Database not shared with the integration

Open the Notion database and connect your integration:

```text
... → Connections → Add your integration
```

### Integration has access to a page, but not the database

If the database is nested inside another page, make sure the actual database is shared with the integration.

## Apple Reminders list not found

The script expects an Apple Reminders list named:

```text
Notion
```

If the list does not exist, create it in Apple Reminders.

Or change this config line:

```javascript
const REMINDERS_LIST_NAME = "Notion";
```

Example:

```javascript
const REMINDERS_LIST_NAME = "Tasks";
```

## Duplicate reminders appear

This usually means the script cannot store or read the linked reminder ID.

Check:

### 1. Does your Notion database have this property?

```text
Apple Reminder ID
```

It should be a text/rich-text property.

### 2. Does the script config match exactly?

```javascript
const PROP_REMINDER_ID = "Apple Reminder ID";
```

### 3. Can the integration update content?

The Notion integration needs content capabilities that can update content.

Make sure the database is shared with the integration and that the integration is not read-only.

### 4. Was the `Apple Reminder ID` property manually cleared?

If this property is cleared, the script may create a new reminder.

## Reminder title does not include `Team`

The expected title format is:

```text
Team: Task
```

Example:

```text
Research: Revise abstract
```

If the title only shows the task name, check:

### 1. Does your database have a `Team` property?

The default config is:

```javascript
const PROP_TEAM = "Team";
```

If your property has a different name, update the script.

### 2. Is the `Team` property empty?

If `Team` is empty, the script will use only the task title.

Example:

```text
Revise abstract
```

### 3. Is the property type supported?

Supported types:

- Select
- Multi-select
- Status
- Rich text

## Reminder deadline is not synced

Check:

### 1. Does your database have a `Deadline` property?

The default config is:

```javascript
const PROP_DEADLINE = "Deadline";
```

If your property is named differently, update the script.

Examples:

```javascript
const PROP_DEADLINE = "Due";
```

or:

```javascript
const PROP_DEADLINE = "Date";
```

### 2. Is `Deadline` a Date property?

The script expects a Notion date property.

### 3. Is the deadline empty?

If the Notion deadline is empty, the Apple Reminder will not have a due date.

## Reminder is removed after moving task to Done

This is expected.

The script mirrors only tasks where:

```text
Status = In development
```

If a task moves to:

```text
Done
Not started
Backlog
```

the matching Apple Reminder is considered stale and is removed.

If you prefer stale reminders to be completed instead of deleted, change:

```javascript
const DELETE_STALE_REMINDERS = true;
```

to:

```javascript
const DELETE_STALE_REMINDERS = false;
```

## Reminder is recreated after I delete it manually

This is expected if the Notion task is still in the target status.

The script treats Notion as the source of truth.

So if this is still true:

```text
Status = In development
```

then the script will recreate the Apple Reminder.

To remove it permanently, move the Notion task out of `In development`.

## Reminder is reopened after I complete it manually

This is expected.

The sync is one-way:

```text
Notion → Apple Reminders
```

If the Notion task is still in `In development`, the script assumes the reminder should still be active.

To complete the task, update it in Notion.

Recommended workflow:

```text
Complete task in Notion
→ Move status to Done
→ Run sync
→ Apple Reminder is removed
```

## Script works manually but not with Shortcuts automation

Check:

- Scriptable has permission to access Reminders.
- Shortcuts is actually running the correct Scriptable script.
- The device is unlocked if required.
- Low Power Mode is not interfering.
- The automation has permission to run without asking, if available.

For reliability, start with manual execution first.

Only automate after the script behaves correctly.

## Script is slow

Possible causes:

- Large Notion database
- Many Apple Reminders in the target list
- Slow network connection
- Notion API response delay

The script queries active tasks and reads reminders from the configured Apple Reminders list.

Recommended practice:

- Use a dedicated Reminders list for synced tasks.
- Do not sync your entire Notion task database.
- Keep the target status focused, for example `In development`.

## Quick debugging checklist

If something is not working, check these first:

```text
1. Is the Notion token correct?
2. Is the database ID correct?
3. Is the database shared with the integration?
4. Is the Apple Reminders list name correct?
5. Is the Status value exactly "In development"?
6. Is Status a Status property or Select property?
7. Is Apple Reminder ID a text/rich-text property?
8. Are the property names spelled exactly the same as in Notion?
```
