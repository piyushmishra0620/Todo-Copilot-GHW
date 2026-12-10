const http = require("node:http");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const port = Number(process.env.PORT) || 3000;
const publicDirectory = path.join(__dirname, "public");
const dataDirectory = path.join(__dirname, "data");
const dataFile = path.join(dataDirectory, "todos.json");
const staticFiles = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
]);

let todos = [];
let saveQueue = Promise.resolve();

async function loadTodos() {
  await fs.mkdir(dataDirectory, { recursive: true });

  try {
    const storedTodos = await fs.readFile(dataFile, "utf8");
    todos = JSON.parse(storedTodos);
    if (!Array.isArray(todos)) {
      throw new Error("Todo data must be a JSON array.");
    }
  } catch (error) {
    if (error.code === "ENOENT") {
      todos = [];
      return;
    }
    throw error;
  }
}

function persistTodos() {
  const snapshot = JSON.stringify(todos, null, 2);
  const write = saveQueue.then(() => fs.writeFile(dataFile, snapshot, "utf8"));
  saveQueue = write.catch((error) => {
    console.error("Could not save todo data:", error);
  });
  return write;
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(data === undefined ? undefined : JSON.stringify(data));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16 * 1024) {
      const error = new Error("Request body is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.statusCode = 400;
    throw error;
  }
}

function validateTitle(title) {
  if (typeof title !== "string" || title.trim().length === 0) {
    return "Add a task before saving.";
  }
  if (title.trim().length > 200) {
    return "Tasks must be 200 characters or fewer.";
  }
  return null;
}

async function handleApi(request, response, url) {
  if (url.pathname === "/api/todos" && request.method === "GET") {
    sendJson(response, 200, todos);
    return;
  }

  if (url.pathname === "/api/todos" && request.method === "POST") {
    const body = await readJsonBody(request);
    const validationError = validateTitle(body && body.title);
    if (validationError) {
      sendJson(response, 400, { error: validationError });
      return;
    }

    const todo = {
      id: randomUUID(),
      title: body.title.trim(),
      completed: false,
      createdAt: new Date().toISOString(),
    };
    todos.unshift(todo);
    await persistTodos();
    sendJson(response, 201, todo);
    return;
  }

  const match = url.pathname.match(/^\/api\/todos\/([^/]+)$/);
  if (match) {
    const todo = todos.find((item) => item.id === decodeURIComponent(match[1]));
    if (!todo) {
      sendJson(response, 404, { error: "Task not found." });
      return;
    }

    if (request.method === "PATCH") {
      const body = await readJsonBody(request);
      if (!body || typeof body.completed !== "boolean") {
        sendJson(response, 400, { error: "completed must be true or false." });
        return;
      }

      todo.completed = body.completed;
      await persistTodos();
      sendJson(response, 200, todo);
      return;
    }

    if (request.method === "DELETE") {
      todos = todos.filter((item) => item.id !== todo.id);
      await persistTodos();
      response.writeHead(204);
      response.end();
      return;
    }
  }

  sendJson(response, 404, { error: "Not found." });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    if (request.method !== "GET") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    const file = staticFiles.get(url.pathname);
    if (!file) {
      sendJson(response, 404, { error: "Not found." });
      return;
    }

    const contents = await fs.readFile(path.join(publicDirectory, file[0]));
    response.writeHead(200, {
      "Content-Type": file[1],
      "Cache-Control": "no-cache",
    });
    response.end(contents);
  } catch (error) {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    const statusCode = error.statusCode || 500;
    if (statusCode === 500) {
      console.error("Request failed:", error);
    }
    sendJson(response, statusCode, {
      error: statusCode === 500 ? "Something went wrong. Please try again." : error.message,
    });
  }
});

loadTodos()
  .then(() => {
    server.listen(port, () => {
      console.log(`Todo app is running at http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Could not load todo data:", error);
    process.exitCode = 1;
  });
