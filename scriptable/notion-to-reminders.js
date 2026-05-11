// Notion -> Apple Reminders sync
// Apple Reminders mirrors Notion tasks where Status = "In development".
// Reminder title format: "Team: Task"
// The configured Reminders list is fully refreshed on each sync.

// ===== CONFIG =====
const NOTION_TOKEN = "PASTE_YOUR_NOTION_TOKEN_HERE";
const DATABASE_ID = "PASTE_YOUR_DATABASE_ID_HERE";

const NOTION_VERSION = "2022-06-28";
const REMINDERS_LIST_NAME = "Notion";

// Your Notion property names
const PROP_TITLE = "Task";
const PROP_STATUS = "Status";
const PROP_DEADLINE = "Deadline";
const PROP_TEAM = "Team";

// Your target Kanban status
const STATUS_TO_SYNC = "In development";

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

  if (prop.select) {
    return prop.select.name || "";
  }

  if (prop.status) {
    return prop.status.name || "";
  }

  if (prop.multi_select && prop.multi_select.length > 0) {
    return prop.multi_select.map(t => t.name).join(", ");
  }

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

  const start = prop.date.start;

  // Notion date-only values like 2026-05-09 should stay on the same
  // local calendar day instead of shifting with UTC parsing.
  if (/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    const [year, month, day] = start.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  return new Date(start);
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

async function clearReminderList(list) {
  const reminders = await getAllRemindersInList(list);

  for (const reminder of reminders) {
    await reminder.remove();
  }

  return reminders.length;
}

async function createAppleReminder(list, task) {
  const reminder = new Reminder();
  reminder.calendar = list;
  reminder.title = task.title;

  if (task.deadline) {
    reminder.dueDate = task.deadline;
  }

  reminder.isCompleted = false;

  await reminder.save();
}

// ===== MAIN =====
async function main() {
  const pages = await queryInDevelopmentTasks();
  console.log(`Found ${pages.length} Notion task(s) in "${STATUS_TO_SYNC}".`);

  const list = await getReminderList();
  const removed = await clearReminderList(list);

  let created = 0;

  for (const page of pages) {
    const rawTitle = getTitle(page);
    const team = getTeam(page);

    const task = {
      title: formatReminderTitle(team, rawTitle),
      deadline: getDeadline(page)
    };

    await createAppleReminder(list, task);
    created++;
    console.log(`Created: ${task.title}`);
  }

  console.log(
    `Sync complete. Removed: ${removed}, Created: ${created}`
  );
}

await main();
