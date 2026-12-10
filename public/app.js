const todoForm = document.querySelector("#todo-form");
const todoInput = document.querySelector("#todo-input");
const todoList = document.querySelector("#todo-list");
const taskSummary = document.querySelector("#task-summary");
const footerCount = document.querySelector("#footer-count");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyCopy = document.querySelector("#empty-copy");
const errorMessage = document.querySelector("#error-message");
const filterButtons = document.querySelectorAll(".filter-button");

let todos = [];
let activeFilter = "all";

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || `Request failed (${response.status}).`);
  }
  if (response.status === 204) {
    return null;
  }
  return response.json();
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function clearError() {
  errorMessage.textContent = "";
  errorMessage.hidden = true;
}

function renderTodos() {
  const remaining = todos.filter((todo) => !todo.completed).length;
  const completed = todos.length - remaining;
  const visibleTodos = todos.filter((todo) => {
    if (activeFilter === "active") return !todo.completed;
    if (activeFilter === "completed") return todo.completed;
    return true;
  });

  taskSummary.textContent = `${remaining} ${remaining === 1 ? "task" : "tasks"} left`;
  footerCount.textContent = `${todos.length} ${todos.length === 1 ? "task" : "tasks"} · ${completed} done`;
  todoList.replaceChildren();

  for (const todo of visibleTodos) {
    const item = document.createElement("li");
    item.className = `todo-item${todo.completed ? " is-completed" : ""}`;

    const toggle = document.createElement("button");
    toggle.className = "todo-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", `${todo.completed ? "Mark as not done" : "Mark as done"}: ${todo.title}`);
    toggle.setAttribute("aria-pressed", String(todo.completed));
    if (todo.completed) {
      toggle.textContent = "✓";
    }
    toggle.addEventListener("click", () => updateTodo(todo.id, !todo.completed));

    const title = document.createElement("span");
    title.className = "todo-text";
    title.textContent = todo.title;

    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete: ${todo.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => deleteTodo(todo.id));

    item.append(toggle, title, remove);
    todoList.append(item);
  }

  const isEmpty = visibleTodos.length === 0;
  emptyState.hidden = !isEmpty;
  todoList.hidden = isEmpty;

  if (isEmpty) {
    if (todos.length === 0) {
      emptyTitle.textContent = "A little space to breathe.";
      emptyCopy.textContent = "Add a task above to get started.";
    } else if (activeFilter === "active") {
      emptyTitle.textContent = "All caught up.";
      emptyCopy.textContent = "There are no tasks left to do.";
    } else if (activeFilter === "completed") {
      emptyTitle.textContent = "Nothing checked off just yet.";
      emptyCopy.textContent = "Finished tasks will find a home here.";
    }
  }
}

async function loadTodos() {
  clearError();
  try {
    todos = await request("/api/todos");
    renderTodos();
  } catch (error) {
    showError(error.message);
    taskSummary.textContent = "Tasks could not be loaded.";
    emptyState.hidden = true;
    todoList.hidden = true;
  }
}

async function updateTodo(id, completed) {
  clearError();
  try {
    await request(`/api/todos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    });
    await loadTodos();
  } catch (error) {
    showError(error.message);
  }
}

async function deleteTodo(id) {
  clearError();
  try {
    await request(`/api/todos/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadTodos();
  } catch (error) {
    showError(error.message);
  }
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = todoInput.value.trim();
  if (!title) {
    todoInput.focus();
    return;
  }

  clearError();
  try {
    await request("/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    todoInput.value = "";
    activeFilter = "all";
    for (const button of filterButtons) {
      const isActive = button.dataset.filter === activeFilter;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    }
    await loadTodos();
    todoInput.focus();
  } catch (error) {
    showError(error.message);
  }
});

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    for (const filterButton of filterButtons) {
      const isActive = filterButton === button;
      filterButton.classList.toggle("is-active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
    }
    renderTodos();
  });
}

loadTodos();
