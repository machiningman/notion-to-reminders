# Troubleshooting

This document covers common issues when using the Notion -> Apple Reminders sync script.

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

### 5. Did you share the database with your Notion integration?

Open the Notion database, then:

```text
... -> Connections -> Add your integration
```

### 6. Can the integration read content?

The script only needs read access, but it still needs that capability enabled.

## Notion API error 401

A `401` error usually means the token is wrong.

Check:

- Did you paste the correct Notion integration token?
- Did you accidentally include extra spaces?
- Did you regenerate the token but forget to update the script?

## Notion API error 404

A `404` error usually means the database cannot be accessed.

Common causes:

- Wrong database ID
- Database not shared with the integration
- Integration has access to a page, but not the actual database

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

## Manual reminders disappeared

This is expected if you placed them in the same list used by the script.

The sync fully refreshes the configured Apple Reminders list on each run.

Use a dedicated list for this script only.

If a sync fails after clearing the list, run the script again to rebuild it.

## Reminder title does not include `Team`

The expected title format is:

```text
Team: Task
```

If the title only shows the task name, check:

- Does your database have a `Team` property?
- Is the `Team` property empty?
- Is the property type supported?

Supported types:

- Select
- Multi-select
- Status
- Rich text

## Reminder deadline is not synced

Check:

- Does your database have a `Deadline` property?
- Is `Deadline` a Date property?
- Is the deadline empty?

## Reminder disappears after moving task to Done

This is expected.

The script mirrors only tasks where:

```text
Status = In development
```

If a task moves out of that status, it will not be recreated in Apple Reminders during the next refresh.

## Reminder changes I made in Apple Reminders are gone

This is expected.

The sync is one-way:

```text
Notion -> Apple Reminders
```

The configured Apple Reminders list is treated as generated output from Notion.

Completing, editing, or reorganizing reminders there is temporary. Make lasting changes in Notion instead.

## Script works manually but not with Shortcuts automation

Check:

- Scriptable has permission to access Reminders.
- Shortcuts is actually running the correct Scriptable script.
- The device is unlocked if required.
- Low Power Mode is not interfering.

## Script is slow

Possible causes:

- Large Notion database
- Many Apple Reminders in the target list
- Slow network connection

Recommended practice:

- Use a dedicated Reminders list for synced tasks.
- Do not sync your entire Notion task database.
- Keep the target status focused.

## Quick debugging checklist

```text
1. Is the Notion token correct?
2. Is the database ID correct?
3. Is the database shared with the integration?
4. Is the Apple Reminders list name correct?
5. Is the Status value exactly "In development"?
6. Is Status a Status property or Select property?
7. Are the property names spelled exactly the same as in Notion?
```
