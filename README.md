# Daylist

A simple full-stack todo app with a responsive browser UI, a Node.js HTTP API, and local JSON-file persistence. It uses only built-in Node.js modules.

## Run locally

Requires Node.js 18 or newer.

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set the `PORT` environment variable to use a different port.

Tasks are stored in `data/todos.json`, which is created the first time the server starts.

## API

- `GET /api/todos` — list tasks
- `POST /api/todos` — create a task with `{ "title": "..." }`
- `PATCH /api/todos/:id` — update completion with `{ "completed": true }`
- `DELETE /api/todos/:id` — delete a task
