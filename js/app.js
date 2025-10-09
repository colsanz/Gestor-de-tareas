
//GESTOR DE TAREASS
/** @typedef {'todo' | 'inprogress' | 'done'} TaskStatus */
/**
 * @typedef Task
 * @property {string} id
 * @property {string} title
 * @property {string} notes
 * @property {TaskStatus} status
 * @property {string=} createdAt   
 * @property {string=} dueDate // (fecha límite) YYYY-MM-DD
  */

const STORAGE_KEY = 'entregable2_coder';

/** @type {Task[]} */
let tasks = [];


// ... Utilidades
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

//API Quote (citas motivacionales)
async function fetchQuote() {
  const url = 'https://api.quotable.io/random?tags=inspirational|success|wisdom&maxLength=140&_=' + Date.now();
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const d = await res.json(); // { content, author }
  return `“${d.content}” — ${d.author}`;
}

async function setDailyQuote() {
  const el = $('#dailyQuote');
  if (!el) return;
  el.textContent = '💡 Cargando inspiración...';
  try {
    el.textContent = await fetchQuote();
  } catch {
    el.textContent = 'Pequeños pasos cada día.';
  }
}

//
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  render();
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  tasks = raw ? JSON.parse(raw) : [];
  let changed = false;
  for (const t of tasks) {
    if (!t.createdAt) { t.createdAt = new Date().toISOString(); changed = true; }
  }
  if (changed) localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ...Render
function render() {
  // Limpiar columnas
  $$('.dropzone').forEach(z => z.innerHTML = '');

  const term = $('#search').value.trim().toLowerCase();

  const filtered = tasks.filter(t => {
    const inTitle = t.title.toLowerCase().includes(term);
    const inNotes = (t.notes || '').toLowerCase().includes(term);
    return !term || inTitle || inNotes;
  });

  // Contadores
  const counts = { todo: 0, inprogress: 0, done: 0 };
  filtered.forEach(t => counts[t.status]++);
  $('[data-count="todo"]').textContent = counts.todo;
  $('[data-count="inprogress"]').textContent = counts.inprogress;
  $('[data-count="done"]').textContent = counts.done;
  $('#stats').textContent =
    `${tasks.length} tarea(s) guardadas — ${counts.todo} por hacer, ${counts.inprogress} en curso, ${counts.done} terminada(s)`;

  // Render de tarjetas
  filtered.forEach(task => {
    const card = createTaskCard(task);
    const zone = $(`.dropzone[data-status="${task.status}"]`);
    zone.appendChild(card);
  });
}

// ... Tarjeta con createElement 
function createTaskCard(task) {
  const article = document.createElement('article');
  article.className = 'task';
  article.dataset.id = task.id;


  // <header class="task-header">
  const header = document.createElement('header');
  header.className = 'task-header';

  const h4 = document.createElement('h4');
  h4.className = 'task-title';
  h4.textContent = task.title;

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const btnEdit = document.createElement('button');
  btnEdit.type = 'button';
  btnEdit.className = 'icon-btn';
  btnEdit.dataset.action = 'edit';
  btnEdit.title = 'Editar';
  btnEdit.setAttribute('aria-label', 'Editar tarea');
  btnEdit.textContent = '✎';

  const btnDelete = document.createElement('button');
  btnDelete.type = 'button';
  btnDelete.className = 'icon-btn';
  btnDelete.dataset.action = 'delete';
  btnDelete.title = 'Eliminar';
  btnDelete.setAttribute('aria-label', 'Eliminar tarea');
  btnDelete.textContent = '🗑';

  actions.append(btnEdit, btnDelete);
  header.append(h4, actions);

  // Body <div class="task-body"><p class="task-notes"></p></div>
  const body = document.createElement('div');
  body.className = 'task-body';

  const p = document.createElement('p');
  p.className = 'task-notes';
  p.textContent = task.notes || '—';
  body.appendChild(p);

  // Creación
  if (task.createdAt) {
    const small = document.createElement('small');
    const d = new Date(task.createdAt);
    small.textContent = `Creada: ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    small.style.display = 'block';
    small.style.color = '#94a3b8';
    body.appendChild(small);
  }

  // Fecha límite (vencida si es < hoy y la tarea no está hecha)
  if (task.dueDate) {
    const smallDue = document.createElement('small');
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const overdue = task.status !== 'done' && task.dueDate < today;

    smallDue.textContent = `Fecha límite: ${task.dueDate}${overdue ? ' (vencida)' : ''}`;
    smallDue.style.display = 'block';
    smallDue.style.color = overdue ? 'var(--warning)' : '#94a3b8';
    body.appendChild(smallDue);
  }

  // (Selector de estado) <div class="task-status-inline"><select class="status-select">...</select></div>
  const statusInline = document.createElement('div');
  statusInline.className = 'task-status-inline';
  const select = document.createElement('select');
  select.className = 'status-select';
  select.setAttribute('aria-label', 'Cambiar estado');
  [['todo', 'Por hacer'], ['inprogress', 'En curso'], ['done', 'Terminada']].forEach(([v, l]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = l; select.appendChild(o);
  });
  select.value = task.status;
  statusInline.appendChild(select);

 // Ensamblar
  article.append(header, body, statusInline);

 // eventos directos
  btnEdit.addEventListener('click', (e) => {
    e.stopPropagation();
    startInlineEdit(task.id, article);
  });

  btnDelete.addEventListener('click', (e) => {
    e.stopPropagation();
    tasks = tasks.filter(t => t.id !== task.id);
    save();
    if (window.Toastify) {
      Toastify({ text: '🗑️ Tarea eliminada', gravity: 'top', position: 'right' }).showToast();
    }
  });

  // cambios de estado: SOLO cita al marcar done
select.addEventListener('change', async () => {
    const old = task.status;
    updateStatus(task.id, select.value);
    if (old !== 'done' && select.value === 'done') {
      try {
        const q = await fetchQuote();
        if (window.Toastify) {
          Toastify({ text: `🎉 ${q}`, gravity: 'top', position: 'right', duration: 5000 }).showToast();
        }
      } catch {}
    }
  });
  return article;
}

// ... DOM
function startInlineEdit(id, card) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;

  const titleEl = $('.task-title', card);
  const notesEl = $('.task-notes', card);

  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.value = t.title;
  titleInput.className = 'inline-input';
  titleInput.style.width = '100%';

  const notesInput = document.createElement('textarea');
  notesInput.value = t.notes || '';
  notesInput.rows = 3;
  notesInput.className = 'inline-input';
  notesInput.style.width = '100%';

  titleEl.replaceWith(titleInput);
  notesEl.replaceWith(notesInput);

  // Reemplazar acciones por Guardar / Cancelar
  const actions = $('.task-actions', card);
  actions.innerHTML = '';

  const btnSave = document.createElement('button');
  btnSave.className = 'btn primary';
   btnSave.type = 'button';
  btnSave.textContent = 'Guardar';

  const btnCancel = document.createElement('button');
  btnCancel.className = 'btn';
  btnCancel.type = 'button';
  btnCancel.textContent = 'Cancelar';

  actions.append(btnSave, btnCancel);

  btnSave.addEventListener('click', () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) { titleInput.focus(); return; }
    t.title = newTitle;
    t.notes = (notesInput.value || '').trim();
    save();
    if (window.Toastify) Toastify({ text: '💾 Cambios guardados', gravity: 'top', position: 'right' }).showToast();
  });

  btnCancel.addEventListener('click', () => render());
}

//... Estado 
function updateStatus(id, status) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.status = status;
  save();
  if (window.Toastify) Toastify({ text: '🔄 Estado actualizado', gravity: 'top', position: 'right' }).showToast();
}

// ... Formulario
function setupForm() {
  const form = $('#taskForm');
  if (!form) return;

  const inputTitle = $('#title');
  const inputNotes = $('#notes');
  const inputDeadline = $('#deadline');

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    // Limpia errores y feedback
    $$('small.error').forEach(s => s.textContent = '');
    $('#formFeedback').textContent = '';

    const title = (inputTitle.value || '').trim();
    const notes = (inputNotes.value || '').trim();
    const due = (inputDeadline?.value || '').trim();

    let valid = true;
    if (!title) {
      $('[data-error-for="title"]').textContent = 'El título es obligatorio.';
      valid = false;
    }
    if (!valid) return;

    tasks.push({
      id: uid(),
      title,
      notes,
      status: 'todo',
      createdAt: new Date().toISOString(),
      dueDate: due || undefined
    });

    save();
    form.reset();
    const fb = $('#formFeedback'); if (fb) fb.textContent = '✅ Tarea añadida.';
    if (window.Toastify) Toastify({ text: '✅ Tarea añadida', gravity: 'top', position: 'right' }).showToast();
  });

  form.addEventListener('reset', () => {
    $$('small.error').forEach(s => s.textContent = '');
    $('#formFeedback').textContent = '';
  });
}

// ... (borrar las tareas con estado "terminado"+ toast + qoute )
function setupControls() {
  $('#clearDone').addEventListener('click', () => {
    const before = tasks.length;
    tasks = tasks.filter(t => t.status !== 'done');
    save();
    $('#formFeedback').textContent =
      `Eliminadas ${before - tasks.length} tarea(s) terminadas.`;
    if (window.Toastify) Toastify({ text: '🧹 Terminadas eliminadas', gravity: 'top', position: 'right' }).showToast();
  });

  $('#search')?.addEventListener('input', render);
  $('#refreshQuote')?.addEventListener('click', setDailyQuote);

}

// ... Inicio 

load();
setupForm();
setupControls();
render();
setDailyQuote();