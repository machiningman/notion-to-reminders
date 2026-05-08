// Notion -> Apple Reminders sync
// Apple Reminders mirrors Notion tasks where Status = "In development".
// Reminder title format: "Team: Task"
// Tasks that leave "In development" are removed from Apple Reminders.

// ===== CONFIG =====
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
const DATABASE_ID = "PASTE_YOUR_DATABASE_ID_HERE";

const NOTION_VERSION = "2022-06-28";
const REMINDERS_LIST_NAME = "Notion";

// Your Notion property names
const PROP_TITLE = "Task";
const PROP_STATUS = "Status";
const PROP_DEADLINE = "Deadline";
const PROP_REMINDER_ID = "Apple Reminder ID";
const PROP_TEAM = "Team";

// Your target Kanban status
const STATUS_TO_SYNC = "In development";

// If true: stale reminders are deleted.
// If false: stale reminders are marked completed.
const DELETE_STALE_REMINDERS = true;

// ===== NOTION REQUEST =====
async function notionRequest(path, method = "GET", body = null) {
  const req = new Request(`https://api.notion.com/v1/${path}`);
  req.method = method;
  req.headers = {
    "Authorization": `Bearer ${NOTION_TOKEN}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json"
  };

  if (body) {
    req.body = JSON.stringify(body);
  }

  const result = await req.loadJSON();

  if (req.response.statusCode >= 400) {
    console.log(JSON.stringify(result, null, 2));
    throw new Error(`Notion API error: ${req.response.statusCode}`);
  }

  return result;
}

// ===== PROPERTY HELPERS =====
function getTitle(page) {
  const prop = page.properties[PROP_TITLE];

  if (!prop || !prop.title || prop.title.length === 0) {
    return "Untitled Notion task";
  }

  return prop.title.map(t => t.plain_text).join("");
}

function getTeam(page) {
  const prop = page.properties[PROP_TEAM];

  if (!prop) {
    return "";
  }

  // If Team is a Select property
  if (prop.select) {
    return prop.select.name || "";
  }

  // If Team is a Status property
  if (prop.status) {
    return prop.status.name || "";
  }

  // If Team is a Multi-select property
  if (prop.multi_select && prop.multi_select.length > 0) {
    return prop.multi_select.map(t => t.name).join(", ");
  }

  // If Team is a Rich text property
  if (prop.rich_text && prop.rich_text.length > 0) {
    return prop.rich_text.map(t => t.plain_text).join("");
  }

  return "";
}

function formatReminderTitle(team, taskTitle) {
  if (!team) {
    return taskTitle;
  }

  return `${team}: ${taskTitle}`;
}

function getDeadline(page) {
  const prop = page.properties[PROP_DEADLINE];

  if (!prop || !prop.date || !prop.date.start) {
    return null;
  }

  return new Date(prop.date.start);
}

function getReminderId(page) {
  const prop = page.properties[PROP_REMINDER_ID];

  if (!prop || !prop.rich_text || prop.rich_text.length === 0) {
    return "";
  }

  return prop.rich_text.map(t => t.plain_text).join("");
}

function sameDate(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;

  return a.getTime() === b.getTime();
}

function makeReminderNotes(task) {
  return (
    `Synced from Notion\n` +
    `Notion page ID: ${task.pageId}\n` +
    `Original task: ${task.rawTitle}\n` +
    `Team: ${task.team || "None"}`
  );
}

function extractNotionPageIdFromReminder(reminder) {
  if (!reminder.notes) return "";

  const match = reminder.notes.match(/Notion page ID:\s*([a-f0-9-]+)/i);
  return match ? match[1] : "";
}

function isSyncedNotionReminder(reminder) {
  return reminder.notes && reminder.notes.includes("Synced from Notion");
}

// ===== QUERY NOTION =====
async function queryInDevelopmentTasks() {
  let allResults = [];
  let hasMore = true;
  let startCursor = undefined;

  while (hasMore) {
    const body = {
      page_size: 100,
      filter: {
        property: PROP_STATUS,
        status: {
          equals: STATUS_TO_SYNC
        }
      }
    };

    if (startCursor) {
      body.start_cursor = startCursor;
    }

    const result = await notionRequest(
      `databases/${DATABASE_ID}/query`,
      "POST",
      body
    );

    allResults = allResults.concat(result.results);
    hasMore = result.has_more;
    startCursor = result.next_cursor;
  }

  return allResults;
}

// ===== UPDATE NOTION =====
async function updateNotionReminderId(pageId, reminderId) {
  const body = {
    properties: {
      [PROP_REMINDER_ID]: {
        rich_text: [
          {
            text: {
              content: reminderId
            }
          }
        ]
      }
    }
  };

  await notionRequest(`pages/${pageId}`, "PATCH", body);
}

// ===== APPLE REMINDERS =====
async function getReminderList() {
  const calendars = await Calendar.forReminders();
  const list = calendars.find(c => c.title === REMINDERS_LIST_NAME);

  if (!list) {
    throw new Error(`Apple Reminders list "${REMINDERS_LIST_NAME}" not found.`);
  }

  return list;
}

async function getAllRemindersInList(list) {
  return await Reminder.all([list]);
}

function findReminderById(reminders, reminderId) {
  return reminders.find(r => r.identifier === reminderId);
}

async function createAppleReminder(list, task) {
  const reminder = new Reminder();
  reminder.calendar = list;
  reminder.title = task.title;
  reminder.notes = makeReminderNotes(task);

  if (task.deadline) {
    reminder.dueDate = task.deadline;
  }

  reminder.isCompleted = false;

  await reminder.save();
  return reminder.identifier;
}

async function updateAppleReminder(reminder, task) {
  let changed = false;

  const newNotes = makeReminderNotes(task);

  if (reminder.title !== task.title) {
    reminder.title = task.title;
    changed = true;
  }

  if (reminder.notes !== newNotes) {
    reminder.notes = newNotes;
    changed = true;
  }

  if (!sameDate(reminder.dueDate, task.deadline)) {
    reminder.dueDate = task.deadline;
    changed = true;
  }

  // Notion is the master.
  // If task is still In development, keep Apple Reminder active.
  if (reminder.isCompleted) {
    reminder.isCompleted = false;
    changed = true;
  }

  if (changed) {
    await reminder.save();
  }

  return changed;
}

async function removeOrCompleteStaleReminder(reminder) {
  if (DELETE_STALE_REMINDERS) {
    await reminder.remove();
    return "removed";
  }

  if (!reminder.isCompleted) {
    reminder.isCompleted = true;
    await reminder.save();
    return "completed";
  }

  return "already completed";
}

// ===== MAIN =====
async function main() {
  const list = await getReminderList();

  const pages = await queryInDevelopmentTasks();
  const reminders = await getAllRemindersInList(list);

  console.log(`Found ${pages.length} Notion task(s) in "${STATUS_TO_SYNC}".`);

  const activePageIds = new Set(pages.map(page => page.id));

  let created = 0;
  let updated = 0;
  let recreated = 0;
  let unchanged = 0;
  let removed = 0;
  let completed = 0;

  // 1. Create or update reminders for active Notion tasks.
  for (const page of pages) {
    const rawTitle = getTitle(page);
    const team = getTeam(page);

    const task = {
      pageId: page.id,
      rawTitle: rawTitle,
      team: team,
      title: formatReminderTitle(team, rawTitle),
      deadline: getDeadline(page),
      reminderId: getReminderId(page)
    };

    if (!task.reminderId) {
      const newReminderId = await createAppleReminder(list, task);
      await updateNotionReminderId(page.id, newReminderId);

      created++;
      console.log(`Created: ${task.title}`);
      continue;
    }

    const existingReminder = findReminderById(reminders, task.reminderId);

    if (!existingReminder) {
      // If Apple Reminder was deleted manually,
      // recreate it because the Notion task is still In development.
      const newReminderId = await createAppleReminder(list, task);
      await updateNotionReminderId(page.id, newReminderId);

      recreated++;
      console.log(`Recreated missing reminder: ${task.title}`);
      continue;
    }

    const didUpdate = await updateAppleReminder(existingReminder, task);

    if (didUpdate) {
      updated++;
      console.log(`Updated: ${task.title}`);
    } else {
      unchanged++;
    }
  }

  // 2. Remove reminders whose Notion task is no longer In development.
  for (const reminder of reminders) {
    if (!isSyncedNotionReminder(reminder)) {
      continue;
    }

    const pageId = extractNotionPageIdFromReminder(reminder);

    if (!pageId) {
      continue;
    }

    if (!activePageIds.has(pageId)) {
      const action = await removeOrCompleteStaleReminder(reminder);

      if (action === "removed") {
        removed++;
        console.log(`Removed stale reminder: ${reminder.title}`);
      } else if (action === "completed") {
        completed++;
        console.log(`Completed stale reminder: ${reminder.title}`);
      }
    }
  }

  console.log(
    `Sync complete. Created: ${created}, Updated: ${updated}, Recreated: ${recreated}, Unchanged: ${unchanged}, Removed: ${removed}, Completed: ${completed}`
  );
}

await main();
