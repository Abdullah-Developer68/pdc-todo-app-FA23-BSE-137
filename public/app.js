'use strict';

(function () {
  const form = document.getElementById('todo-form');
  const input = document.getElementById('new-todo');
  const list = document.getElementById('todo-list');
  const errorMsg = document.getElementById('form-error');
  const emptyMsg = document.getElementById('empty-msg');
  const count = document.getElementById('todo-count');
  const dbStatus = document.getElementById('db-status');
  const buildInfo = document.getElementById('build-info');

  async function api(method, url, body) {
    const res = await fetch(url, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Request failed (' + res.status + ')');
    }
    return res.status === 204 ? null : res.json();
  }

  function showError(message) {
    errorMsg.textContent = message;
    errorMsg.hidden = !message;
  }

  function render(todos) {
    list.innerHTML = '';
    todos.forEach(function (todo) {
      const li = document.createElement('li');
      li.dataset.id = todo.id;
      li.className = todo.done ? 'done' : '';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'toggle';
      checkbox.checked = todo.done;
      checkbox.addEventListener('change', function () {
        api('PATCH', '/api/todos/' + todo.id, { done: checkbox.checked })
          .then(load).catch(function (err) { showError(err.message); });
      });

      const title = document.createElement('span');
      title.className = 'title';
      title.textContent = todo.title;

      const del = document.createElement('button');
      del.className = 'delete';
      del.type = 'button';
      del.textContent = 'Delete';
      del.addEventListener('click', function () {
        api('DELETE', '/api/todos/' + todo.id)
          .then(load).catch(function (err) { showError(err.message); });
      });

      li.append(checkbox, title, del);
      list.appendChild(li);
    });

    const left = todos.filter(function (t) { return !t.done; }).length;
    count.textContent = left + (left === 1 ? ' item left' : ' items left');
    emptyMsg.hidden = todos.length > 0;
  }

  function load() {
    return api('GET', '/api/todos').then(render);
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const title = input.value.trim();
    if (!title) {
      showError('Please enter a todo title.');
      return;
    }
    api('POST', '/api/todos', { title: title })
      .then(function () {
        input.value = '';
        showError('');
        return load();
      })
      .catch(function (err) { showError(err.message); });
  });

  api('GET', '/health')
    .then(function (health) {
      dbStatus.textContent = 'Database: connected (PostgreSQL ' + health.postgres + ')';
      dbStatus.className = 'status ok';
      buildInfo.textContent = 'Version ' + health.build.version + ' - Jenkins build #' +
        health.build.buildNumber + (health.build.commit ? ' - commit ' + health.build.commit : '');
    })
    .catch(function () {
      dbStatus.textContent = 'Database: unreachable';
      dbStatus.className = 'status down';
    });

  load().catch(function (err) { showError(err.message); });
})();
