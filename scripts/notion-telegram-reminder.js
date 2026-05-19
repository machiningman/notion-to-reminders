// Notion -> Telegram hourly reminder
// Reads "In development" tasks from Notion and sends a concise Telegram message.
// Separate from the Apple Reminders sync; does not modify existing behavior.

// ===== CONFIG =====
const NOTION_API = "https://api.notion.com/v1";
const TELEGRAM_API = "https://api.telegram.org/bot";

// Property names — must match your Notion database
const PROP_TITLE = "Task";
const PROP_STATUS = "Status";
const PROP_TEAM = "Team";
const PROP_DEADLINE = "Deadline";
const STATUS_TO_SYNC = "In development";
const CRON_WINDOW_UTC = { start: 1, end: 13 };

// Telegram message length cap (Unicode chars)
const MAX_MESSAGE_LENGTH = 4000;

// ===== ENV VALIDATION =====
function requireEnv() {
  const vars = {
    NOTION_TOKEN: process.env.NOTION_TOKEN,
    NOTION_DATABASE_ID: process.env.NOTION_DATABASE_ID,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  };

  const missing = Object.entries(vars)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  if (missing.length > 0) {
    console.error(`Missing required env vars: ${missing.join(", ")}`);
    process.exit(1);
  }

  return vars;
}

// ===== NOTION API =====
async function notionQuery(env, startCursor) {
  const body = {
    page_size: 100,
    filter: {
      property: PROP_STATUS,
      status: { equals: STATUS_TO_SYNC },
    },
  };

  if (startCursor) {
    body.start_cursor = startCursor;
  }

  const res = await fetch(`${NOTION_API}/databases/${env.NOTION_DATABASE_ID}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.NOTION_TOKEN}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Notion API error ${res.status}: ${text}`);
  }

  return res.json();
}

// Fetch all pages with pagination
async function fetchAllInDevelopmentTasks(env) {
  const pages = [];
  let hasMore = true;
  let startCursor;

  while (hasMore) {
    const result = await notionQuery(env, startCursor);
    pages.push(...result.results);
    hasMore = result.has_more;
    startCursor = result.next_cursor;
    console.log(`Fetched ${result.results.length} task(s), total so far: ${pages.length}`);
  }

  return pages;
}

// ===== PROPERTY PARSERS =====
function getTitle(page) {
  const prop = page.properties[PROP_TITLE];
  if (!prop?.title?.length) return "Untitled";
  return prop.title.map((t) => t.plain_text).join("");
}

function getTeam(page) {
  const prop = page.properties[PROP_TEAM];
  if (!prop) return "";

  // Select
  if (prop.select) return prop.select.name || "";
  // Status
  if (prop.status) return prop.status.name || "";
  // Multi-select
  if (prop.multi_select?.length) return prop.multi_select.map((t) => t.name).join(", ");
  // Rich text
  if (prop.rich_text?.length) return prop.rich_text.map((t) => t.plain_text).join("");

  return "";
}

function getDeadline(page) {
  const prop = page.properties[PROP_DEADLINE];
  if (!prop?.date?.start) return null;
  return prop.date.start; // Keep as ISO string like 2026-05-20
}

function getScheduledCronSlot() {
  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    return null;
  }
  const now = new Date();
  const utcH = now.getUTCHours();
  const utcM = now.getUTCMinutes();
  const slotUtcH = utcM >= 7 ? utcH : utcH - 1;
  const slotTw = slotUtcH + 8;
  return `${String(slotTw).padStart(2, '0')}:07`;
}

// ===== MESSAGE BUILDER =====
function formatTaiwanTime() {
  const base = new Date().toLocaleString("en-US", {
    timeZone: "Asia/Taipei",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const slot = getScheduledCronSlot();
  if (slot) {
    return `${base} (Scheduled at ${slot})`;
  }
  return base;
}

function buildMessage(tasks) {
  const timeStr = formatTaiwanTime();
  const lines = [];

  lines.push("\u{1F9ED} Work check-in");
  lines.push("");
  lines.push(`Time: ${timeStr}`);
  lines.push("");

  if (tasks.length === 0) {
    lines.push(`No current "${STATUS_TO_SYNC}" tasks. Enjoy the breather!`);
    return lines.join("\n");
  }

  // Group by team (empty team -> "__ungrouped__")
  const groups = new Map();
  for (const task of tasks) {
    const team = task.team || "__ungrouped__";
    if (!groups.has(team)) groups.set(team, []);
    groups.get(team).push(task);
  }

  // Sort: ungrouped last, then alphabetical
  const sortedTeams = [...groups.keys()].sort((a, b) => {
    if (a === "__ungrouped__") return 1;
    if (b === "__ungrouped__") return -1;
    return a.localeCompare(b);
  });

  for (const team of sortedTeams) {
    const label = team === "__ungrouped__" ? "Other" : team;
    lines.push(`${label}:`);

    for (const task of groups.get(team)) {
      let bullet = `\u2022 ${task.title}`;
      if (task.deadline) {
        bullet += ` \u2014 due ${task.deadline}`;
      }
      lines.push(bullet);
    }

    lines.push("");
  }

  let message = lines.join("\n");

  // Truncate if too long (Unicode-safe via code point array)
  if (message.length > MAX_MESSAGE_LENGTH) {
    const chars = Array.from(message);
    message = chars.slice(0, MAX_MESSAGE_LENGTH - 20).join("") + "\n\n... (truncated)";
  }

  return message;
}

// ===== TELEGRAM =====
async function sendTelegram(env, text) {
  const url = `${TELEGRAM_API}${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    // Prevent token leakage from URL in error messages
    throw new Error(`Telegram request failed: ${err.name}`);
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Telegram API error ${res.status}: ${body}`);
  }

  console.log("Telegram message sent successfully.");
}

// ===== MAIN =====
async function main() {
  console.log("Starting Notion Telegram reminder...");

  const env = requireEnv();

  // Log env presence (never log values)
  console.log("Env check passed: NOTION_TOKEN, NOTION_DATABASE_ID, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID");

  const pages = await fetchAllInDevelopmentTasks(env);
  console.log(`Total "${STATUS_TO_SYNC}" tasks found: ${pages.length}`);

  const tasks = pages.map((page) => ({
    title: getTitle(page),
    team: getTeam(page),
    deadline: getDeadline(page),
  }));

  const message = buildMessage(tasks);
  console.log("--- Message preview ---");
  console.log(message);
  console.log("--- End preview ---");

  await sendTelegram(env, message);

  console.log("Done.");
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
