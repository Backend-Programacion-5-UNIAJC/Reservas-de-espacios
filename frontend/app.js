const $ = (selector, root = document) => root.querySelector(selector);
const tokenKey = 'reservas-token';
let token = localStorage.getItem(tokenKey);
let user = null;
let activeSection = 'inicio';
let messageTimer;
let courseSearch = '';
let instructorSearch = '';

const sectionTitles = {
  inicio: 'Panel principal',
  cursos: 'Cursos académicos',
  instructores: 'Gestión de instructores',
  espacios: 'Espacios académicos',
  reservas: 'Mis reservas',
  perfil: 'Mi perfil',
};

const roleLabels = {
  ADMIN: 'Administrador',
  INSTRUCTOR: 'Instructor',
  STUDENT: 'Estudiante',
  USER: 'Usuario',
};

const navigationItems = [
  { id: 'inicio', label: 'Inicio', icon: '⌂', excludedRole: 'STUDENT' },
  { id: 'cursos', label: 'Cursos', icon: '▦' },
  { id: 'instructores', label: 'Instructores', icon: '♙', role: 'ADMIN' },
  { id: 'espacios', label: 'Espacios', icon: '▤' },
  { id: 'reservas', label: 'Reservas', icon: '◷', authenticated: true, excludedRole: 'STUDENT' },
  { id: 'perfil', label: 'Mi perfil', icon: '◉', authenticated: true, excludedRole: 'STUDENT' },
];

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('No hay conexión con la API. Comprueba que esté encendida.');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(
      data?.error?.message || data?.message || 'La solicitud no pudo completarse.',
    );
    error.code = data?.error?.code;
    error.details = data?.error?.details || [];
    throw error;
  }

  return {
    data,
    total: Number(response.headers.get('X-Total-Count')),
  };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function showLogin(message = '') {
  $('#login-view').hidden = false;
  $('#app-view').hidden = true;
  $('#login-panel').hidden = false;
  $('#register-panel').hidden = true;
  $('#login-error').textContent = message;
  $('#login-error').hidden = !message;
  $('#login-message').hidden = true;
  closeSidebar();
}

function showApp() {
  if (user?.role === 'STUDENT' && !['cursos', 'espacios'].includes(activeSection)) {
    activeSection = 'cursos';
  }
  $('#login-view').hidden = true;
  $('#app-view').hidden = false;
  updateShell();
  void navigateTo(activeSection);
}

function updateShell() {
  const displayName = user?.name || 'Invitado';
  const initial = escapeHtml(displayName.charAt(0).toUpperCase());
  $('#sidebar-user').innerHTML = user
    ? `<span class="user-avatar">${initial}</span>
       <span class="sidebar-user-copy"><strong>${escapeHtml(user.name)}</strong>
       <span>${escapeHtml(roleLabels[user.role] || user.role)}</span></span>`
    : `<span class="user-avatar">I</span>
       <span class="sidebar-user-copy"><strong>Invitado</strong><span>Explorando espacios</span></span>`;

  $('#topbar-user').innerHTML = `
    <span class="topbar-avatar">${initial}</span>
    <span class="topbar-user-copy"><strong>${escapeHtml(displayName)}</strong>
    <span>${user ? 'Bienvenido al sistema' : 'Modo de consulta'}</span></span>`;

  const items = navigationItems.filter((item) =>
    (!item.authenticated || user)
    && (!item.role || user?.role === item.role)
    && (!item.excludedRole || user?.role !== item.excludedRole));
  $('#sidebar-menu').innerHTML = items.map((item) => `
    <button type="button" class="${activeSection === item.id ? 'active' : ''}"
      data-section="${item.id}" aria-current="${activeSection === item.id ? 'page' : 'false'}">
      <span class="nav-icon" aria-hidden="true">${item.icon}</span>${item.label}
    </button>`).join('');

  $('#logout').hidden = !user;
  $('#sidebar-login').hidden = Boolean(user);
}

async function navigateTo(section, search = '') {
  if (user?.role === 'STUDENT' && !['cursos', 'espacios'].includes(section)) {
    await navigateTo('cursos');
    showGlobalMessage('El rol Estudiante solo tiene acceso a cursos y espacios.', true);
    return;
  }
  if (section === 'instructores' && user?.role !== 'ADMIN') {
    showGlobalMessage('Solo un administrador puede gestionar instructores.', true);
    return;
  }
  if (section === 'reservas' || section === 'perfil') {
    if (!user) {
      showLogin('Inicia sesión para consultar esta sección.');
      return;
    }
  }

  activeSection = sectionTitles[section] ? section : 'inicio';
  updateShell();
  closeSidebar();
  window.scrollTo(0, 0);
  $('#page-title').textContent = sectionTitles[activeSection];
  $('#global-message').hidden = true;

  const page = $('#page-content');
  page.innerHTML = '<div class="loading-card"><span class="spinner"></span><span>Cargando...</span></div>';

  try {
    if (activeSection === 'inicio') await renderDashboard();
    if (activeSection === 'cursos') await renderCourses(search);
    if (activeSection === 'instructores') await renderInstructors(search);
    if (activeSection === 'espacios') await renderSpaces(search);
    if (activeSection === 'reservas') await renderReservations();
    if (activeSection === 'perfil') renderProfile();
  } catch (error) {
    handleError(error);
    page.innerHTML = `<section class="empty-state">
      <span class="empty-icon">!</span><h2>No se pudo cargar esta sección</h2>
      <p>${escapeHtml(error.message)}</p>
      <button class="secondary-button" type="button" data-retry>Intentar de nuevo</button>
    </section>`;
  }
}

async function renderDashboard() {
  const spacesResult = await api('/spaces?page=1&limit=50');
  const spaces = spacesResult.data || [];
  const reservations = user ? (await api('/reservations/mine')).data || [] : [];
  const confirmedReservations = reservations.filter((reservation) => reservation.status === 'CONFIRMED');
  const count = Number.isFinite(spacesResult.total) ? spacesResult.total : spaces.length;
  const availableCount = spaces.filter((space) => space.isActive).length;
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'bienvenido';

  $('#page-content').innerHTML = `
    <div class="dashboard">
      <section class="welcome-panel">
        <div>
          <span class="eyebrow">PANEL DE CONTROL</span>
          <h2>Todo en un solo lugar</h2>
          <p>Hola, ${escapeHtml(firstName)}. Consulta espacios y administra tus reservas fácilmente.</p>
          <button type="button" class="welcome-button" data-section="espacios">Explorar espacios <span aria-hidden="true">→</span></button>
        </div>
        <span class="welcome-decoration" aria-hidden="true">RE</span>
      </section>

      <div class="section-heading">
        <div><h2>Resumen general</h2><p>Estado actual de la plataforma</p></div>
      </div>

      <section class="stats-grid" aria-label="Resumen">
        <button type="button" class="stat-card" data-section="espacios">
          <span class="stat-icon blue">▤</span><span>Espacios registrados</span>
          <strong>${count}</strong><small>Ver espacios <span aria-hidden="true">→</span></small>
        </button>
        <button type="button" class="stat-card" data-section="espacios">
          <span class="stat-icon orange">✓</span><span>Disponibles para reservar</span>
          <strong>${availableCount}</strong><small>Consultar disponibilidad <span aria-hidden="true">→</span></small>
        </button>
        ${user ? `<button type="button" class="stat-card" data-section="reservas">
          <span class="stat-icon green">◷</span><span>Mis reservas activas</span>
          <strong>${confirmedReservations.length}</strong><small>Ver mis reservas <span aria-hidden="true">→</span></small>
        </button>` : `<button type="button" class="stat-card" data-login>
          <span class="stat-icon purple">◉</span><span>Tu cuenta</span>
          <strong>Ingresar</strong><small>Inicia sesión para reservar <span aria-hidden="true">→</span></small>
        </button>`}
      </section>

      <section class="dashboard-info">
        <article class="info-card">
          <span class="info-icon">▤</span>
          <div><h3>Encuentra tu espacio</h3><p>Revisa ubicaciones, capacidad y disponibilidad.</p>
          <button type="button" data-section="espacios">Consultar espacios <span aria-hidden="true">→</span></button></div>
        </article>
        <article class="info-card">
          <span class="info-icon">◷</span>
          <div><h3>${user ? 'Organiza tus reservas' : 'Reserva cuando lo necesites'}</h3>
          <p>${user ? 'Consulta tus horarios o cancela una reserva activa.' : 'Inicia sesión para guardar y administrar tus reservas.'}</p>
          <button type="button" ${user ? 'data-section="reservas"' : 'data-login'}>${user ? 'Consultar reservas' : 'Iniciar sesión'} <span aria-hidden="true">→</span></button></div>
        </article>
      </section>
    </div>`;
}

function reservationCardMarkup(reservation) {
  const cancelled = reservation.status === 'CANCELLED';
  const start = new Date(reservation.startAt);
  const end = new Date(reservation.endAt);
  return `<article class="reservation-card ${cancelled ? 'is-cancelled' : ''}">
    <span class="reservation-date"><strong>${escapeHtml(start.toLocaleDateString('es', { day: '2-digit' }))}</strong>
      <span>${escapeHtml(start.toLocaleDateString('es', { month: 'short' }))}</span></span>
    <div class="reservation-info">
      <span class="space-code">${escapeHtml(reservation.space?.code || `ESPACIO #${reservation.spaceId}`)}</span>
      <h3>${escapeHtml(reservation.space?.name || 'Espacio reservado')}</h3>
      <p>${escapeHtml(reservation.space?.location || '')}</p>
      <span class="reservation-time">◷ ${escapeHtml(start.toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }))} – ${escapeHtml(end.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }))}</span>
    </div>
    <div class="reservation-actions">
      <span class="status-pill ${cancelled ? 'cancelled' : 'confirmed'}">${cancelled ? 'Cancelada' : 'Confirmada'}</span>
      ${cancelled ? '' : `<button type="button" class="text-button cancel-button" data-cancel="${Number(reservation.id)}">Cancelar reserva</button>`}
    </div>
  </article>`;
}

function localDateTimeValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function defaultReservationWindow() {
  const start = new Date();
  start.setMinutes(Math.ceil((start.getMinutes() + 1) / 30) * 30, 0, 0);
  if (start <= new Date()) start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { start: localDateTimeValue(start), end: localDateTimeValue(end) };
}

async function renderSpaces(search = '') {
  const query = new URLSearchParams({ search, page: '1', limit: '50' });
  const result = await api(`/spaces?${query}`);
  const spaces = result.data || [];
  const count = Number.isFinite(result.total) ? result.total : spaces.length;
  const studentReservations = user?.role === 'STUDENT'
    ? (await api('/reservations/mine')).data || []
    : [];
  const activeStudentReservations = studentReservations.filter(
    (reservation) => reservation.status === 'CONFIRMED',
  ).length;
  const window = defaultReservationWindow();

  $('#page-content').innerHTML = `
    <div class="module-page">
      <div class="section-heading">
        <div><h2>Espacios académicos</h2><p>Encuentra el lugar adecuado para tu próxima actividad.</p></div>
        <span class="module-count">${count} ${count === 1 ? 'espacio' : 'espacios'}</span>
      </div>

      <section class="filter-card">
        <form id="search-form" class="search-form">
          <label for="space-search">Buscar por código, nombre o ubicación</label>
          <div class="search-control"><span aria-hidden="true">⌕</span>
            <input id="space-search" name="search" type="search" maxlength="100"
              placeholder="Ej. Aula, laboratorio, bloque..." value="${escapeHtml(search)}">
            <button type="submit" class="primary-button">Buscar</button>
          </div>
        </form>
        ${user ? `<div class="reservation-window">
          <div class="window-heading"><span class="window-icon">◷</span>
            <div><strong>Elige tu horario</strong><span>Selecciona el intervalo antes de reservar.</span></div>
          </div>
          <div class="window-fields">
            <label>Inicio<input name="startAt" type="datetime-local" value="${window.start}" min="${window.start}" required></label>
            <label>Fin<input name="endAt" type="datetime-local" value="${window.end}" min="${window.end}" required></label>
          </div>
        </div>` : `<p class="guest-hint">Puedes consultar los espacios sin iniciar sesión. Para reservar, ingresa a tu cuenta.</p>`}
      </section>

      ${user?.role === 'STUDENT' ? `<section class="module-page">
        <div class="results-heading"><h3>Mis reservas de espacios</h3>
          <span>${activeStudentReservations} activas</span></div>
        <section class="reservation-list">
          ${studentReservations.length
            ? studentReservations.map(reservationCardMarkup).join('')
            : '<div class="empty-state compact"><span class="empty-icon">◷</span><h3>Aún no tienes reservas</h3><p>Al reservar un espacio, podrás revisar o cancelar tu horario desde aquí.</p></div>'}
        </section>
      </section>` : ''}

      <div class="results-heading"><h3>Espacios disponibles</h3><span>${count} resultados</span></div>
      ${spaces.length ? `<section class="space-grid">${spaces.map((space) => `
        <article class="space-card">
          <div class="space-card-top"><span class="space-symbol">▤</span>
            <span class="availability ${space.isActive ? 'available' : 'unavailable'}">
              <span></span>${space.isActive ? 'Disponible' : 'No disponible'}
            </span>
          </div>
          <span class="space-code">${escapeHtml(space.code)}</span>
          <h3>${escapeHtml(space.name)}</h3>
          <div class="space-details">
            <span><span aria-hidden="true">⌖</span>${escapeHtml(space.location)}</span>
            <span><span aria-hidden="true">♙</span>Capacidad para ${Number(space.capacity)} personas</span>
          </div>
          <button class="${user ? 'primary-button' : 'secondary-button'} space-action"
            type="button" data-reserve="${Number(space.id)}" ${!space.isActive ? 'disabled' : ''}>
            ${user ? 'Reservar espacio' : 'Inicia sesión para reservar'} <span aria-hidden="true">→</span>
          </button>
        </article>`).join('')}</section>` : `<section class="empty-state">
        <span class="empty-icon">▤</span><h3>${search ? 'No encontramos espacios' : 'Aún no hay espacios registrados'}</h3>
        <p>${search ? 'Prueba con otro código, nombre o ubicación.' : 'Cuando se registren espacios aparecerán aquí.'}</p>
      </section>`}
    </div>`;

  $('#search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void navigateTo('espacios', new FormData(event.currentTarget).get('search')?.toString() || '');
  });
}

async function renderCourses(search = courseSearch, editorId = null) {
  courseSearch = search;
  const query = new URLSearchParams({ search, page: '1', limit: '50' });
  const { data: courses = [], total } = await api(`/courses?${query}`);
  const studentEnrollments = user?.role === 'STUDENT'
    ? (await api('/enrollments/mine')).data || []
    : [];
  const activeCourseIds = new Set(
    studentEnrollments
      .filter((enrollment) => enrollment.status === 'CONFIRMED')
      .map((enrollment) => Number(enrollment.courseId)),
  );
  const canManage = user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR';
  const instructors = user?.role === 'ADMIN'
    ? (await api('/instructors?page=1&limit=50')).data || []
    : [];
  const editing = editorId !== null && editorId !== 'new'
    ? courses.find((course) => course.id === Number(editorId))
    : null;
  const showEditor = canManage && (editorId === 'new' || Boolean(editing));

  $('#page-content').innerHTML = `
    <div class="module-page">
      <div class="section-heading">
        <div><h2>Cursos académicos</h2><p>Consulta la oferta académica y gestiona los cursos asignados.</p></div>
        <div class="heading-actions">
          <span class="module-count">${total ?? courses.length} cursos</span>
          ${canManage ? '<button type="button" class="primary-button" data-course-new>Crear curso</button>' : ''}
        </div>
      </div>
      <section class="filter-card">
        <form id="course-search-form" class="search-form">
          <label for="course-search">Buscar cursos por nombre</label>
          <div class="search-control"><span aria-hidden="true">⌕</span>
            <input id="course-search" name="search" type="search" maxlength="100"
              placeholder="Ej. Desarrollo web" value="${escapeHtml(search)}">
            <button type="submit" class="primary-button">Buscar</button>
          </div>
        </form>
      </section>
      ${user?.role === 'STUDENT' ? `<section class="management-form">
        <div class="section-heading"><div><h2>Mis matrículas</h2>
          <p>Consulta y administra tus matrículas confirmadas.</p></div></div>
        <section class="reservation-list">
          ${studentEnrollments.length ? studentEnrollments.map((enrollment) => {
            const cancelled = enrollment.status === 'CANCELLED';
            return `<article class="reservation-card ${cancelled ? 'is-cancelled' : ''}">
              <div class="reservation-info"><h3>${escapeHtml(enrollment.course?.title || 'Curso')}</h3>
                <span class="status-pill ${cancelled ? 'cancelled' : 'confirmed'}">${cancelled ? 'Cancelada' : 'Confirmada'}</span>
              </div>
              ${cancelled ? '' : `<button type="button" class="text-button cancel-button"
                data-enrollment-cancel="${Number(enrollment.id)}">Cancelar matrícula</button>`}
            </article>`;
          }).join('') : `<div class="empty-state compact"><span class="empty-icon">▦</span>
            <h3>Aún no tienes matrículas</h3><p>Elige un curso disponible para matricularte.</p></div>`}
        </section>
      </section>` : ''}
      ${showEditor ? `<section class="management-form">
        <div class="section-heading"><div><h2>${editing ? 'Editar curso' : 'Nuevo curso'}</h2>
          <p>Completa la información académica del curso.</p></div></div>
        <form id="course-form" data-course-id="${editing ? Number(editing.id) : ''}">
          <div class="form-grid">
            <label>Nombre del curso<input name="title" type="text" minlength="2" maxlength="120" required
              value="${escapeHtml(editing?.title || '')}"></label>
            <label>Capacidad de estudiantes<input name="capacity" type="number" min="1" max="10000" required
              value="${editing ? Number(editing.capacity) : ''}"></label>
            ${user?.role === 'ADMIN' ? `<label>Instructor responsable
              <select name="instructorId"><option value="">Sin asignar</option>
                ${instructors.map((instructor) => `<option value="${Number(instructor.id)}"
                  ${editing?.instructorId === instructor.id ? 'selected' : ''}>${escapeHtml(instructor.name)}</option>`).join('')}
              </select></label>` : ''}
          </div>
          <div class="management-actions">
            <button type="submit" class="primary-button">${editing ? 'Guardar cambios' : 'Crear curso'}</button>
            <button type="button" class="secondary-button" data-course-cancel>Cancelar</button>
          </div>
        </form>
      </section>` : ''}
      <div class="results-heading"><h3>Oferta de cursos</h3><span>${total ?? courses.length} resultados</span></div>
      ${courses.length ? `<section class="management-grid">${courses.map((course) => `
        <article class="management-card">
          <div class="management-card-header"><span class="space-symbol">▦</span>
            <span class="module-count">${Number(course.enrolled || 0)} / ${Number(course.capacity)} estudiantes</span>
          </div>
          <h3>${escapeHtml(course.title)}</h3>
          <p>Instructor: ${escapeHtml(course.instructor?.name || 'Sin asignar')}</p>
          ${user?.role === 'STUDENT' ? (activeCourseIds.has(Number(course.id))
            ? '<span class="status-pill confirmed">Ya estás matriculado</span>'
            : `<button type="button" class="primary-button space-action" data-enroll="${Number(course.id)}"
              ${Number(course.enrolled || 0) >= Number(course.capacity) ? 'disabled' : ''}>
              ${Number(course.enrolled || 0) >= Number(course.capacity) ? 'Sin cupos' : 'Matricularme'}
            </button>`) : ''}
          ${canManage && (user?.role === 'ADMIN' || course.instructorId === user?.instructorId) ? `
            <div class="management-actions">
              <button type="button" class="secondary-button" data-course-edit="${Number(course.id)}">Editar</button>
              <button type="button" class="text-button" data-course-delete="${Number(course.id)}">Eliminar</button>
            </div>` : ''}
        </article>`).join('')}</section>` : `<section class="empty-state">
        <span class="empty-icon">▦</span><h3>${search ? 'No encontramos cursos' : 'Aún no hay cursos'}</h3>
        <p>${search ? 'Prueba con otro nombre o término de búsqueda.' : 'Cuando se registren cursos aparecerán aquí.'}</p>
      </section>`}
    </div>`;
}

async function renderInstructors(search = instructorSearch, editorId = null) {
  instructorSearch = search;
  const query = new URLSearchParams({ search, page: '1', limit: '50' });
  const { data: instructors = [], total } = await api(`/instructors?${query}`);
  const editing = editorId !== null && editorId !== 'new'
    ? instructors.find((instructor) => instructor.id === Number(editorId))
    : null;
  const showEditor = editorId === 'new' || Boolean(editing);

  $('#page-content').innerHTML = `
    <div class="module-page">
      <div class="section-heading">
        <div><h2>Instructores</h2><p>Administra las cuentas y la información del equipo docente.</p></div>
        <div class="heading-actions"><span class="module-count">${total ?? instructors.length} instructores</span>
          <button type="button" class="primary-button" data-instructor-new>Crear instructor</button></div>
      </div>
      <section class="filter-card">
        <form id="instructor-search-form" class="search-form">
          <label for="instructor-search">Buscar por nombre o correo</label>
          <div class="search-control"><span aria-hidden="true">⌕</span>
            <input id="instructor-search" name="search" type="search" maxlength="100"
              placeholder="Nombre o correo institucional" value="${escapeHtml(search)}">
            <button type="submit" class="primary-button">Buscar</button>
          </div>
        </form>
      </section>
      ${showEditor ? `<section class="management-form">
        <div class="section-heading"><div><h2>${editing ? 'Editar instructor' : 'Nuevo instructor'}</h2>
          <p>${editing ? 'Actualiza los datos del perfil.' : 'Se creará también su cuenta de acceso.'}</p></div></div>
        <form id="instructor-form" data-instructor-id="${editing ? Number(editing.id) : ''}">
          <div class="form-grid">
            <label>Nombre completo<input name="name" type="text" minlength="2" maxlength="100" required
              value="${escapeHtml(editing?.name || '')}"></label>
            <label>Correo electrónico<input name="email" type="email" maxlength="254" required
              value="${escapeHtml(editing?.email || '')}"></label>
            ${editing ? '' : '<label>Contraseña temporal<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required></label>'}
          </div>
          ${editing ? '' : '<p class="form-hint">Entrega la contraseña temporal al instructor por un canal seguro.</p>'}
          <div class="management-actions">
            <button type="submit" class="primary-button">${editing ? 'Guardar cambios' : 'Crear instructor'}</button>
            <button type="button" class="secondary-button" data-instructor-cancel>Cancelar</button>
          </div>
        </form>
      </section>` : ''}
      <div class="results-heading"><h3>Equipo docente</h3><span>${total ?? instructors.length} resultados</span></div>
      ${instructors.length ? `<section class="management-grid">${instructors.map((instructor) => `
        <article class="management-card">
          <div class="management-card-header"><span class="space-symbol">♙</span>
            <span class="module-count">${Number(instructor._count?.courses || 0)} cursos</span>
          </div>
          <h3>${escapeHtml(instructor.name)}</h3>
          <p>${escapeHtml(instructor.email)}</p>
          <div class="management-actions">
            <button type="button" class="secondary-button" data-instructor-edit="${Number(instructor.id)}">Editar</button>
            <button type="button" class="text-button" data-instructor-delete="${Number(instructor.id)}">Eliminar</button>
          </div>
        </article>`).join('')}</section>` : `<section class="empty-state">
        <span class="empty-icon">♙</span><h3>${search ? 'No encontramos instructores' : 'Aún no hay instructores'}</h3>
        <p>${search ? 'Prueba con otro nombre o correo.' : 'Crea el primer perfil para asignar cursos.'}</p>
      </section>`}
    </div>`;
}

async function renderReservations() {
  const { data: reservations = [] } = await api('/reservations/mine');
  const confirmedCount = reservations.filter((reservation) => reservation.status === 'CONFIRMED').length;
  const rows = reservations.map(reservationCardMarkup).join('');

  $('#page-content').innerHTML = `
    <div class="module-page">
      <div class="section-heading">
        <div><h2>Mis reservas</h2><p>Revisa tus horarios y administra tus reservas.</p></div>
        <span class="module-count">${confirmedCount} activas</span>
      </div>
      <div class="reservation-intro"><span class="intro-icon">◷</span>
        <div><strong>Tu agenda de espacios</strong><p>Las reservas confirmadas aparecen primero. Puedes cancelar las que ya no necesites.</p></div>
        <button type="button" class="secondary-button" data-section="espacios">Buscar espacios <span aria-hidden="true">→</span></button>
      </div>
      <div class="results-heading"><h3>Historial de reservas</h3><span>${reservations.length} en total</span></div>
      <section class="reservation-list">
        ${rows || `<div class="empty-state compact"><span class="empty-icon">◷</span>
          <h3>Todavía no tienes reservas</h3><p>Explora los espacios disponibles y reserva uno para comenzar.</p>
          <button type="button" class="primary-button" data-section="espacios">Explorar espacios</button></div>`}
      </section>
    </div>`;
}

function renderProfile() {
  const name = escapeHtml(user.name);
  const role = escapeHtml(roleLabels[user.role] || user.role);
  $('#page-content').innerHTML = `
    <div class="module-page">
      <div class="section-heading"><div><h2>Mi perfil</h2><p>Consulta la información de tu cuenta.</p></div></div>
      <section class="profile-card">
        <span class="profile-avatar">${escapeHtml(user.name.charAt(0).toUpperCase())}</span>
        <h3>${name}</h3><span class="profile-role">${role}</span>
        <div class="profile-details">
          <div><span>Nombre completo</span><strong>${name}</strong></div>
          <div><span>Correo electrónico</span><strong>${escapeHtml(user.email)}</strong></div>
          <div><span>Identificador de usuario</span><strong>#${Number(user.id)}</strong></div>
          <div><span>Tipo de cuenta</span><strong>${role}</strong></div>
        </div>
      </section>
    </div>`;
}

function showGlobalMessage(message, isError = false) {
  const element = $('#global-message');
  element.textContent = message;
  element.className = `global-message${isError ? ' error' : ''}`;
  element.hidden = false;
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => { element.hidden = true; }, 5000);
}

function handleError(error) {
  if (error.code === 'TOKEN_INVALID') {
    logout();
    showLogin('Tu sesión venció. Inicia sesión de nuevo.');
    return;
  }
  const details = (error.details || []).map((detail) => detail.mensaje || detail.message).join('. ');
  showGlobalMessage(details || error.message, true);
}

function closeSidebar() {
  $('#sidebar').classList.remove('is-open');
  $('#sidebar-scrim').classList.remove('is-visible');
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
}

function logout() {
  token = null;
  user = null;
  localStorage.removeItem(tokenKey);
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const submitButton = $('button[type="submit"]', form);
  submitButton.disabled = true;
  $('#login-button-label').textContent = 'Ingresando...';
  $('#login-error').hidden = true;
  $('#login-message').hidden = true;

  try {
    const { data } = await api('/auth/login', { method: 'POST', body: values });
    token = data.token;
    localStorage.setItem(tokenKey, token);
    user = (await api('/auth/me')).data;
    activeSection = user.role === 'STUDENT' ? 'cursos' : 'inicio';
    form.reset();
    showApp();
  } catch (error) {
    token = null;
    user = null;
    localStorage.removeItem(tokenKey);
    $('#login-error').textContent = error.message;
    $('#login-error').hidden = false;
  } finally {
    submitButton.disabled = false;
    $('#login-button-label').textContent = 'Ingresar a la plataforma';
  }
});

function toggleAuthPanel(showRegister) {
  $('#login-panel').hidden = showRegister;
  $('#register-panel').hidden = !showRegister;
  $('#login-error').hidden = true;
  $('#register-error').hidden = true;
  $('#login-message').hidden = true;
}

$('#show-register').addEventListener('click', () => toggleAuthPanel(true));
$('#show-login').addEventListener('click', () => toggleAuthPanel(false));

$('#register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const submitButton = $('button[type="submit"]', form);
  submitButton.disabled = true;
  $('#register-button-label').textContent = 'Creando cuenta...';
  $('#register-error').hidden = true;

  try {
    await api('/auth/register', { method: 'POST', body: values });
    form.reset();
    toggleAuthPanel(false);
    $('#email').value = values.email;
    $('#login-message').textContent = 'Cuenta creada. Inicia sesión con tus credenciales.';
    $('#login-message').hidden = false;
  } catch (error) {
    $('#register-error').textContent = error.message;
    $('#register-error').hidden = false;
  } finally {
    submitButton.disabled = false;
    $('#register-button-label').textContent = 'Crear cuenta';
  }
});

$('#toggle-password').addEventListener('click', () => {
  const input = $('#password');
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  $('#toggle-password').textContent = visible ? 'Ocultar' : 'Mostrar';
  $('#toggle-password').setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
});

$('#explore-button').addEventListener('click', () => {
  activeSection = 'espacios';
  showApp();
});

$('#sidebar-menu').addEventListener('click', (event) => {
  const button = event.target.closest('[data-section]');
  if (button) void navigateTo(button.dataset.section);
});

$('#sidebar').addEventListener('click', (event) => {
  const link = event.target.closest('a[data-section]');
  if (link) {
    event.preventDefault();
    void navigateTo(link.dataset.section);
  }
});

$('#page-content').addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.dataset.section) {
    void navigateTo(button.dataset.section);
    return;
  }
  if (button.hasAttribute('data-login')) {
    showLogin();
    return;
  }
  if (button.hasAttribute('data-retry')) {
    void navigateTo(activeSection);
    return;
  }
  if (button.dataset.enroll) {
    button.disabled = true;
    try {
      await api('/enrollments', {
        method: 'POST',
        body: { courseId: Number(button.dataset.enroll) },
      });
      await navigateTo('cursos');
      showGlobalMessage('Te matriculaste correctamente en el curso.');
    } catch (error) {
      button.disabled = false;
      handleError(error);
    }
    return;
  }
  if (button.dataset.enrollmentCancel) {
    button.disabled = true;
    try {
      await api(`/enrollments/${Number(button.dataset.enrollmentCancel)}/cancel`, { method: 'PATCH' });
      await navigateTo('cursos');
      showGlobalMessage('Matrícula cancelada. El cupo quedó disponible.');
    } catch (error) {
      button.disabled = false;
      handleError(error);
    }
    return;
  }
  if (button.hasAttribute('data-course-new')) {
    void renderCourses(courseSearch, 'new').catch(handleError);
    return;
  }
  if (button.dataset.courseEdit) {
    void renderCourses(courseSearch, Number(button.dataset.courseEdit)).catch(handleError);
    return;
  }
  if (button.hasAttribute('data-course-cancel')) {
    void renderCourses(courseSearch).catch(handleError);
    return;
  }
  if (button.dataset.courseDelete) {
    if (!window.confirm('¿Eliminar este curso?')) return;
    try {
      await api(`/courses/${Number(button.dataset.courseDelete)}`, { method: 'DELETE' });
      await renderCourses(courseSearch);
      showGlobalMessage('Curso eliminado correctamente.');
    } catch (error) {
      handleError(error);
    }
    return;
  }
  if (button.hasAttribute('data-instructor-new')) {
    void renderInstructors(instructorSearch, 'new').catch(handleError);
    return;
  }
  if (button.dataset.instructorEdit) {
    void renderInstructors(instructorSearch, Number(button.dataset.instructorEdit)).catch(handleError);
    return;
  }
  if (button.hasAttribute('data-instructor-cancel')) {
    void renderInstructors(instructorSearch).catch(handleError);
    return;
  }
  if (button.dataset.instructorDelete) {
    if (!window.confirm('¿Eliminar este instructor? Esta acción no se permite si tiene cursos o actividad asociada.')) return;
    try {
      await api(`/instructors/${Number(button.dataset.instructorDelete)}`, { method: 'DELETE' });
      await renderInstructors(instructorSearch);
      showGlobalMessage('Instructor eliminado correctamente.');
    } catch (error) {
      handleError(error);
    }
    return;
  }
  if (button.dataset.reserve) {
    if (!user) {
      showLogin('Inicia sesión para reservar este espacio.');
      return;
    }

    const startAt = $('input[name="startAt"]', $('#page-content')).value;
    const endAt = $('input[name="endAt"]', $('#page-content')).value;
    if (!startAt || !endAt || new Date(endAt) <= new Date(startAt)) {
      showGlobalMessage('Selecciona un horario de fin posterior al inicio.', true);
      return;
    }
    if (new Date(startAt) <= new Date()) {
      showGlobalMessage('La fecha de inicio debe estar en el futuro.', true);
      return;
    }

    button.disabled = true;
    try {
      await api('/reservations', {
        method: 'POST',
        body: {
          spaceId: Number(button.dataset.reserve),
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
        },
      });
      await navigateTo(user?.role === 'STUDENT' ? 'espacios' : 'reservas');
      showGlobalMessage('Reserva creada correctamente.');
    } catch (error) {
      button.disabled = false;
      handleError(error);
    }
    return;
  }

  if (button.dataset.cancel) {
    button.disabled = true;
    try {
      await api(`/reservations/${Number(button.dataset.cancel)}/cancel`, { method: 'PATCH' });
      await navigateTo(user?.role === 'STUDENT' ? 'espacios' : 'reservas');
      showGlobalMessage('Reserva cancelada. El horario quedó disponible.');
    } catch (error) {
      button.disabled = false;
      handleError(error);
    }
  }
});

$('#page-content').addEventListener('submit', async (event) => {
  const form = event.target;
  if (form.id === 'course-search-form') {
    event.preventDefault();
    const search = new FormData(form).get('search')?.toString() || '';
    try {
      await renderCourses(search);
    } catch (error) {
      handleError(error);
    }
    return;
  }
  if (form.id === 'instructor-search-form') {
    event.preventDefault();
    const search = new FormData(form).get('search')?.toString() || '';
    try {
      await renderInstructors(search);
    } catch (error) {
      handleError(error);
    }
    return;
  }
  if (form.id === 'course-form') {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const courseId = form.dataset.courseId;
    const body = {
      title: values.title,
      capacity: Number(values.capacity),
    };
    const instructorSelect = $('select[name="instructorId"]', form);
    if (instructorSelect) body.instructorId = instructorSelect.value ? Number(instructorSelect.value) : null;
    try {
      await api(courseId ? `/courses/${Number(courseId)}` : '/courses', {
        method: courseId ? 'PATCH' : 'POST',
        body,
      });
      await renderCourses(courseSearch);
      showGlobalMessage(courseId ? 'Curso actualizado correctamente.' : 'Curso creado correctamente.');
    } catch (error) {
      handleError(error);
    }
    return;
  }
  if (form.id === 'instructor-form') {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const instructorId = form.dataset.instructorId;
    const body = { name: values.name, email: values.email };
    if (!instructorId) body.password = values.password;
    try {
      await api(instructorId ? `/instructors/${Number(instructorId)}` : '/instructors', {
        method: instructorId ? 'PATCH' : 'POST',
        body,
      });
      await renderInstructors(instructorSearch);
      showGlobalMessage(instructorId
        ? 'Instructor actualizado correctamente.'
        : 'Instructor creado. Puede ingresar con el correo y la contraseña temporal definidos.');
    } catch (error) {
      handleError(error);
    }
  }
});

$('#logout').addEventListener('click', () => {
  logout();
  activeSection = 'inicio';
  showLogin();
});

$('#sidebar-login').addEventListener('click', () => showLogin());
$('#menu-toggle').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.toggle('is-open');
  $('#sidebar-scrim').classList.toggle('is-visible', isOpen);
  $('#menu-toggle').setAttribute('aria-expanded', String(isOpen));
});
$('#sidebar-scrim').addEventListener('click', closeSidebar);

async function start() {
  if (!token) {
    showLogin();
    return;
  }

  try {
    user = (await api('/auth/me')).data;
    showApp();
  } catch (error) {
    logout();
    showLogin(error.code === 'TOKEN_INVALID' ? 'Tu sesión venció. Inicia sesión de nuevo.' : error.message);
  }
}

start();
