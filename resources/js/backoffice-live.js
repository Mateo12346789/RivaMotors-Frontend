// Sales team and admin screens with the backend connected: sales, users and
// extras come from the API, actions call it, and a new car is published to it.
// The car tables themselves are drawn by the server from the backend's stock.

import { orderFromApi } from './account';
import { firstDetail, request as api, roleFromApi, roleToApi } from './backend';
import { currentUser, initials } from './auth';
import { showError, validate } from './forms';
import { $, $$, carBySlug, data, escapeHtml, euro, store, toast } from './lib';

const TONES = {
    available: 'success', reserved: 'warning', paid: 'success', pending: 'warning', failed: 'danger',
    completed: 'success', requested: 'sea', active: 'success',
};
const ROLE_LABELS = { customer: 'Customer', salesman: 'Sales team', admin: 'Admin' };

const admin = () => document.body.dataset.area === 'admin';
// An admin visiting the sales area sees every car, as they own none themselves
const seesAll = () => admin() || currentUser()?.role === 'admin';

function badge(status, label) {
    status = String(status || 'unknown');
    const tone = TONES[status];
    return `<span class="badge${tone ? ' badge--' + tone : ''}">${escapeHtml(label || status[0].toUpperCase() + status.slice(1))}</span>`;
}

function setBadge(el, status, label) {
    el.outerHTML = badge(status, label);
}

/** Only the logged-in salesperson's cars in the sales area. */
function myCarsOnly(rows) {
    if (seesAll()) return rows;
    const me = String(currentUser().id);
    return rows.filter((row) => {
        if (row.dataset.salesmanId === me) return true;
        row.remove();
        return false;
    });
}

function chipCounts(rows, key) {
    $$('[data-status-chip]').forEach((chip) => {
        const value = chip.dataset.statusChip;
        const count = chip.querySelector('.count');
        if (count) count.textContent = value ? rows.filter((r) => key(r) === value).length : rows.length;
    });
}

async function loadSales() {
    try {
        return (await api('GET', 'sales.json')).map(orderFromApi);
    } catch (e) {
        toast(e.message);
        return [];
    }
}

// ---------------------------------------------------------------- dashboard

async function dashboard() {
    const tiles = $$('[data-stat]');
    if (!tiles.length) return;
    const me = currentUser().id;
    const cars = data().cars.filter((c) => seesAll() || c.salesmanId === me);
    myCarsOnly($$('[data-dash-car]')).forEach((row, i) => i >= 5 && row.remove());

    const sales = await loadSales();
    const paid = (list) => list.filter((s) => s.payment === 'paid' && s.status !== 'cancelled').reduce((sum, s) => sum + s.total, 0);
    // The admin's tile is this quarter's revenue
    const now = new Date();
    const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    const thisQuarter = sales.filter((s) => new Date(s.requestedAt) >= quarterStart);
    const values = admin()
        ? [
              cars.filter((c) => c.status === 'available').length,
              cars.filter((c) => c.status === 'reserved').length,
              euro(paid(thisQuarter)),
              await api('GET', 'users.json').then((users) => users.filter((u) => roleFromApi(u.role) === 'customer').length).catch(() => '?'),
          ]
        : [
              cars.filter((c) => c.status === 'available').length,
              cars.filter((c) => c.status === 'reserved').length,
              sales.filter((s) => s.status === 'requested').length,
              euro(paid(sales)),
          ];
    tiles.forEach((tile, i) => (tile.textContent = values[i]));

    const body = $('[data-dash-sales]');
    body.innerHTML = sales.length
        ? sales
              .slice(0, 5)
              .map((s) => `<tr>
                <td class="nowrap"><span class="mono">${s.id}</span><br><span class="caption">${escapeHtml(s.buyer)}</span></td>
                <td>${escapeHtml(carBySlug(s.slug)?.name || s.slug)}</td>
                <td class="right num nowrap" style="font-weight: 700">${euro(s.total)}</td>
                <td>${badge(s.payment)}</td></tr>`)
              .join('')
        : '<tr><td colspan="4" class="muted">No sales yet. They appear here as soon as a customer pays.</td></tr>';
}

// ---------------------------------------------------------------- cars

function cars() {
    const table = $('[data-cars-table]');
    if (!table) return;
    const rows = myCarsOnly($$('[data-row]', table));
    chipCounts(rows, (r) => r.dataset.status);
    // The API has no way to set a status directly: it follows the car's sales
    $$('[data-status-select]', table).forEach((select) => {
        select.disabled = true;
        select.title = 'The status follows the sale: paying reserves the car, completing the sale marks it sold.';
    });
    const note = document.createElement('p');
    note.className = 'caption';
    note.textContent = 'Statuses follow the sales: a payment reserves the car, completing the sale marks it sold and cancelling makes it available again.';
    table.closest('.table-wrap').before(note);
}

// ---------------------------------------------------------------- sales

async function sales() {
    const body = $('[data-sales-body]');
    if (!body) return;
    const caption = body.closest('.table-wrap').nextElementSibling;
    if (caption) caption.textContent = 'Complete a sale when the buyer collects the car, or cancel it to put the car back on sale.';

    const render = async () => {
        const list = await loadSales();
        if (!list.length) {
            body.innerHTML = `<tr><td colspan="${admin() ? 8 : 7}" class="muted">No sales yet. They appear here as soon as a customer pays.</td></tr>`;
            return;
        }
        body.innerHTML = list
            .map((o) => {
                const car = carBySlug(o.slug);
                const actions =
                    o.status === 'requested'
                        ? `<span class="row" style="--row: 6px; margin-top: 6px; flex-wrap: nowrap">
                            <button type="button" class="btn btn--secondary btn--sm" data-sale-action="complete" data-sale="${o.id}">Complete</button>
                            <button type="button" class="btn btn--ghost btn--sm" data-sale-action="cancel" data-sale="${o.id}">Cancel</button>
                          </span>`
                        : '';
                return `<tr>
                    <td class="nowrap"><span class="mono">${o.id}</span><br><span class="caption">${escapeHtml(o.date)}</span></td>
                    <td><div class="cell-car" style="min-width: 200px">
                        <img src="${car?.image || ''}" alt="" loading="lazy" width="144" height="90">
                        <span><strong>${escapeHtml(car?.name || o.slug)}</strong><span class="caption">${euro(o.basePrice)}</span></span>
                    </div></td>
                    <td class="nowrap">${escapeHtml(o.buyer)}<br><span class="caption">${escapeHtml(o.phone)}</span></td>
                    <td>${o.extras.length ? escapeHtml(o.extras.join(', ')) : 'None'}</td>
                    ${admin() ? `<td class="nowrap">${escapeHtml(o.salesperson || 'Unassigned')}</td>` : ''}
                    <td class="right num nowrap" style="font-weight: 700">${euro(o.total)}</td>
                    <td>${badge(o.status)}${actions}</td>
                    <td>${badge(o.payment)}<br><span class="mono caption">${escapeHtml(o.ref || '')}</span></td>
                </tr>`;
            })
            .join('');
    };

    body.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-sale-action]');
        if (!button) return;
        const { saleAction, sale } = button.dataset;
        if (saleAction === 'cancel' && !window.confirm(`Cancel order ${sale}? The car goes back on sale.`)) return;
        button.classList.add('is-loading');
        try {
            await api('POST', `sales/${sale}/${saleAction}`);
            toast(saleAction === 'complete' ? `Order ${sale} is completed and the car is sold` : `Order ${sale} is cancelled and the car is back on sale`);
            await render();
        } catch (e) {
            button.classList.remove('is-loading');
            toast(e.message);
        }
    });
    await render();
}

// ---------------------------------------------------------------- users

async function users() {
    const select = $('[data-role-select]') || $('#user-search');
    if (!select || !$('#user-search')) return;
    const body = $('[data-table-body]');
    let list;
    try {
        list = await api('GET', 'users.json');
    } catch (e) {
        toast(e.message);
        return;
    }
    const me = currentUser().id;
    body.innerHTML = list
        .map((u) => {
            const role = roleFromApi(u.role);
            const name = `${u.first_name} ${u.last_name}`;
            const options = Object.entries(ROLE_LABELS)
                .map(([key, label]) => `<option value="${key}"${key === role ? ' selected' : ''}>${label}</option>`)
                .join('');
            return `<tr data-row data-status="${role}" data-search="${escapeHtml((name + ' ' + u.email).toLowerCase())}">
                <td><div class="row" style="--row: var(--space-3); flex-wrap: nowrap">
                    <span class="avatar" aria-hidden="true">${escapeHtml(initials(u))}</span><strong class="nowrap">${escapeHtml(name)}</strong>
                </div></td>
                <td>${escapeHtml(u.email)}</td>
                <td class="nowrap num">${escapeHtml(u.phone || '')}</td>
                <td class="nowrap">${new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td>
                    <label class="sr-only" for="role-${u.id}">Role of ${escapeHtml(name)}</label>
                    <select class="select" id="role-${u.id}" style="height: var(--control-sm); width: 150px; font-size: 13px"
                        data-user-id="${u.id}" data-user-name="${escapeHtml(name)}"${u.id === me ? ' disabled title="You cannot change your own role"' : ''}>${options}</select>
                </td>
            </tr>`;
        })
        .join('');
    const rows = $$('[data-row]', body);
    chipCounts(rows, (r) => r.dataset.status);

    body.addEventListener('change', async (event) => {
        const box = event.target.closest('[data-user-id]');
        if (!box) return;
        const row = box.closest('tr');
        const before = row.dataset.status;
        try {
            await api('POST', `users/${box.dataset.userId}/role`, { role: roleToApi(box.value) });
            row.dataset.status = box.value;
            chipCounts(rows, (r) => r.dataset.status);
            toast(`${box.dataset.userName} is now ${ROLE_LABELS[box.value].toLowerCase()}`);
        } catch (e) {
            box.value = before;
            toast(e.message);
        }
    });
}

// ---------------------------------------------------------------- extras

async function extras() {
    const body = $('[data-extras-body]');
    if (!body) return;
    let all;
    try {
        all = await api('GET', 'additions/all.json');
    } catch (e) {
        toast(e.message);
        return;
    }
    const template = $('[data-extra-template]');
    all.forEach((a) => {
        let row = $(`[data-extra-row="${a.id}"]`, body);
        if (!row) {
            row = template.content.firstElementChild.cloneNode(true);
            row.dataset.extraRow = a.id;
            $('[data-extra-name]', row).textContent = a.name;
            $('[data-extra-description]', row).textContent = a.description;
            $('[data-extra-price]', row).textContent = euro(a.price.amount);
            $('[data-extra-label]', row).textContent = 'Offer ' + a.name;
            body.append(row);
        }
        const box = $('input[type="checkbox"]', row);
        box.checked = a.is_active;
        box.dataset.extraId = a.id;
        setBadge($('.badge', row), a.is_active ? 'active' : 'hidden', a.is_active ? 'Offered' : 'Hidden');
    });

    body.addEventListener('change', async (event) => {
        const box = event.target.closest('input[type="checkbox"]');
        if (!box) return;
        const record = all.find((a) => a.id === Number(box.dataset.extraId));
        try {
            await api('POST', `additions/${record.id}/update`, {
                name: record.name,
                description: record.description,
                price: record.price.amount,
                is_active: box.checked,
            });
            record.is_active = box.checked;
            setBadge($('.badge', box.closest('tr')), box.checked ? 'active' : 'hidden', box.checked ? 'Offered' : 'Hidden');
            toast(`${record.name} is ${box.checked ? 'offered again' : 'hidden from checkout'}`);
        } catch (e) {
            box.checked = !box.checked;
            toast(e.message);
        }
    });
}

// ---------------------------------------------------------------- add a car

function carForm() {
    const form = $('[data-car-form]');
    if (!form) return;
    const el = (name) => form.elements[name];
    const val = (name) => {
        const field = el(name);
        return field instanceof RadioNodeList ? field.value : field?.value?.trim() ?? '';
    };
    const number = (name) => (val(name) === '' ? undefined : Number(val(name).replace(/\D/g, '')));

    // The backend starts every car as available. It belongs to whoever adds it, or for an
    // admin, to the salesperson chosen here (the list comes from the backend's users)
    el('status')?.closest('.field')?.setAttribute('hidden', '');
    const salesman = el('salesman_id');
    if (salesman) {
        api('GET', 'users.json')
            .then((list) => {
                const me = currentUser().id;
                salesman.innerHTML = list
                    .filter((u) => ['salesman', 'admin'].includes(u.role))
                    .map((u) => `<option value="${u.id}"${u.id === me ? ' selected' : ''}>${escapeHtml(`${u.first_name} ${u.last_name}`.trim())}${u.id === me ? ' (you)' : ''}</option>`)
                    .join('');
            })
            .catch(() => salesman.closest('.field').setAttribute('hidden', ''));
    }
    const description = el('description');
    description.required = true;
    description.dataset.error = 'Describe the car in a sentence or two.';

    if ('edit' in form.dataset) {
        editCarForm(form, { el, val, number, salesman });
        return;
    }

    form.addEventListener(
        'submit',
        async (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!validate(form)) return;
            const button = $('button[type="submit"]', form);
            button.classList.add('is-loading');
            const body = carFields(val, number);
            if (salesman && !salesman.closest('.field').hidden) body.salesman_id = Number(salesman.value);
            let car;
            try {
                car = await api('POST', 'cars', body);
            } catch (e) {
                button.classList.remove('is-loading');
                Object.entries(e.details || {}).forEach(([key, messages]) => {
                    if (el(key) && !(el(key) instanceof RadioNodeList)) showError(el(key), messages[0]);
                });
                toast(firstDetail(e));
                return;
            }
            // The car exists from here on: a second press must not add it twice, so a later
            // problem is reported on the cars list instead of keeping the form open
            let problem = '';
            try {
                const extrasChosen = $$('input[name="additions"]:checked', form).map((box) => Number(box.value));
                await api('POST', `cars/${car.id}/additions`, { addition_ids: extrasChosen });
                const files = Array.from($('[data-photo-input]').files).slice(0, 12);
                for (const [i, file] of files.entries()) {
                    const upload = new FormData();
                    upload.append('image', file);
                    upload.append('is_primary', i === 0 ? '1' : '0');
                    await api('POST', `cars/${car.id}/images`, upload).catch((e) => {
                        problem = `${file.name} was not uploaded: ${e.message}`;
                    });
                }
            } catch (e) {
                problem = `Its extras could not be saved: ${e.message}`;
            }
            store.set('flash', `${car.brand} ${car.model} is published${problem ? '. ' + problem : ''}`);
            window.location.href = data().routes.carsList;
        },
        { capture: true },
    );
}

/** The form's fields as the backend's car (POST cars and POST cars/{id}/update). */
function carFields(val, number) {
    return {
        brand: val('brand'),
        model: val('model'),
        variant: val('variant'),
        is_used: val('is_used') === '1',
        car_category: val('car_category'),
        colour: val('colour'),
        production_year: number('production_year'),
        mileage: number('mileage'),
        vin: val('vin').toUpperCase(),
        engine_type: val('engine_type'),
        transmission: val('transmission'),
        number_of_gears: number('number_of_gears'),
        horsepower: number('horsepower'),
        engine: val('engine'),
        price: number('price'),
        description: val('description'),
    };
}

// ---------------------------------------------------------------- edit a car

// The add form, filled in from GET backoffice/cars/{id} (?id= in the address). Saving sends
// POST cars/{id}/update, then the extras and any new photos; photos can also be removed one
// by one, and the car deleted. The backend checks that a salesperson only edits their own cars.
async function editCarForm(form, { el, val, number, salesman }) {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    const title = $('[data-edit-title]');
    const submit = $('button[type="submit"]', form);
    const removeButton = $('[data-car-delete]', form);
    // Who sells the car is not changed here
    salesman?.closest('.field')?.setAttribute('hidden', '');

    const giveUp = (message) => {
        form.innerHTML = `<div class="empty"><h2 class="title">${escapeHtml(message)}</h2>
            <p class="muted"><a href="${data().routes.carsList}">Back to the cars</a></p></div>`;
        form.removeAttribute('aria-busy');
    };
    if (!Number.isInteger(id) || id < 1) return giveUp('No car was chosen.');

    let car;
    try {
        car = await api('GET', `backoffice/cars/${id}`);
    } catch (e) {
        return giveUp(e.status === 403 ? 'This is not your car.' : e.status === 404 ? 'This car does not exist any more.' : e.message);
    }

    // Fill in the form
    const text = ['brand', 'model', 'variant', 'colour', 'production_year', 'mileage', 'vin', 'number_of_gears', 'horsepower', 'engine', 'description'];
    text.forEach((name) => {
        if (el(name) && car[name] !== null && car[name] !== undefined) el(name).value = car[name];
    });
    el('price').value = Math.round(Number(car.price));
    el('car_category').value = car.car_category;
    const pick = (name, value) => $$(`input[name="${name}"]`, form).forEach((radio) => (radio.checked = radio.value === String(value)));
    pick('is_used', car.is_used ? '1' : '0');
    pick('engine_type', car.engine_type);
    pick('transmission', car.transmission);
    const boxes = $$('input[name="additions"]', form);
    boxes.forEach((box) => (box.checked = car.addition_ids.includes(Number(box.value))));
    // Extras the admin has hidden are not in the list, but stay with the car
    const keptExtras = car.addition_ids.filter((extra) => !boxes.some((box) => Number(box.value) === extra));
    const name = `${car.brand} ${car.model}`;
    title.textContent = `Edit ${name}`;
    document.title = `Edit ${name} | ${document.title.split('|').pop().trim()}`;
    form.dispatchEvent(new Event('input')); // the shop preview

    // The photos it has now
    const photos = $('[data-photo-existing]');
    const showPhotos = async () => {
        let list = [];
        try {
            list = await api('GET', `cars/${id}/images.json`);
        } catch (e) {
            toast(e.message);
        }
        photos.innerHTML = list.length
            ? list
                  .map((photo, i) => `<figure>
                        <img src="${escapeHtml(photo.url)}" alt="Photo ${i + 1} of the ${escapeHtml(name)}">
                        ${photo.is_primary ? '<span class="badge badge--signal">Main</span>' : ''}
                        <button type="button" data-photo-remove="${photo.id}" aria-label="Remove photo ${i + 1}" title="Remove this photo">×</button>
                    </figure>`)
                  .join('')
            : '<p class="caption">No photos yet. Add some below.</p>';
        const main = list.find((photo) => photo.is_primary) || list[0];
        if (main && !$('[data-photo-input]').files.length) $('[data-preview-image]').src = main.url;
    };
    photos.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-photo-remove]');
        if (!button || !window.confirm('Remove this photo from the car?')) return;
        button.disabled = true;
        try {
            await api('POST', `images/${button.dataset.photoRemove}/delete`);
            toast('Photo removed');
        } catch (e) {
            toast(e.message);
        }
        showPhotos();
    });
    await showPhotos();
    form.removeAttribute('aria-busy');

    form.addEventListener(
        'submit',
        async (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!validate(form)) return;
            submit.classList.add('is-loading');
            try {
                await api('POST', `cars/${id}/update`, carFields(val, number));
            } catch (e) {
                submit.classList.remove('is-loading');
                Object.entries(e.details || {}).forEach(([key, messages]) => {
                    if (el(key) && !(el(key) instanceof RadioNodeList)) showError(el(key), messages[0]);
                });
                toast(firstDetail(e));
                return;
            }
            // The details are saved: a later problem is reported on the cars list
            let problem = '';
            try {
                const chosen = $$('input[name="additions"]:checked', form).map((box) => Number(box.value));
                await api('POST', `cars/${id}/additions`, { addition_ids: [...chosen, ...keptExtras] });
                for (const file of Array.from($('[data-photo-input]').files).slice(0, 12)) {
                    const upload = new FormData();
                    upload.append('image', file);
                    await api('POST', `cars/${id}/images`, upload).catch((e) => {
                        problem = `${file.name} was not uploaded: ${e.message}`;
                    });
                }
            } catch (e) {
                problem = `Its extras could not be saved: ${e.message}`;
            }
            store.set('flash', `${val('brand')} ${val('model')} is saved${problem ? '. ' + problem : ''}`);
            window.location.href = data().routes.carsList;
        },
        { capture: true },
    );

    removeButton?.addEventListener('click', async () => {
        if (!window.confirm(`Delete the ${name}? It disappears from the shop, with its photos. This cannot be undone.`)) return;
        removeButton.classList.add('is-loading');
        try {
            await api('POST', `cars/${id}/delete`);
        } catch (e) {
            removeButton.classList.remove('is-loading');
            toast(e.status === 409 ? 'This car has sales, so it stays in the records and cannot be deleted.' : e.message);
            return;
        }
        store.set('flash', `${name} is deleted`);
        window.location.href = data().routes.carsList;
    });
}

// ---------------------------------------------------------------- logs

// The backend's request log (GET logs.json, admins only). The backend filters and limits it,
// so only the rows on screen are sent; each change of a filter asks again.
const RESULTS = { 2: ['success', 'Success'], 3: ['sea', 'Redirect'], 4: ['warning', 'Refused'], 5: ['danger', 'Error'] };

function logResult(status) {
    const [tone, label] = RESULTS[Math.floor(status / 100)] || ['', 'Unknown'];
    return `<span class="badge${tone ? ' badge--' + tone : ''}">${status} ${label}</span>`;
}

function logTime(value) {
    const time = new Date(value);
    return Number.isNaN(time.getTime()) ? '' : time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function dayLabel(day) {
    const date = new Date(day + 'T12:00:00');
    return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

async function logs() {
    const body = $('[data-logs-body]');
    if (!body) return;
    const method = $('[data-log-method]');
    const day = $('[data-log-date]');
    const limit = $('[data-log-limit]');
    const chips = $$('[data-log-status]');
    const count = $('[data-logs-count]');
    const empty = $('[data-logs-empty]');
    let status = '';
    // The log only has the user's id: their names come from the users list, once
    const names = api('GET', 'users.json')
        .then((list) => Object.fromEntries(list.map((u) => [u.id, `${u.first_name} ${u.last_name}`])))
        .catch(() => ({}));

    const load = async () => {
        const query = new URLSearchParams({ limit: limit.value });
        if (status) query.set('status', status);
        if (method.value) query.set('method', method.value);
        if (day.value) query.set('date', day.value);
        body.setAttribute('aria-busy', 'true');
        let answer;
        let who;
        try {
            [answer, who] = await Promise.all([api('GET', `logs.json?${query}`, undefined, { whole: true }), names]);
        } catch (e) {
            toast(e.message);
            return;
        } finally {
            body.removeAttribute('aria-busy');
        }
        const { data: rows, meta } = answer;

        // The days the backend has a log for (it keeps 14)
        if (day.options.length !== meta.dates.length) {
            day.innerHTML = meta.dates.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(dayLabel(d))}</option>`).join('');
        }
        day.value = meta.date;
        Object.entries(meta.summary).forEach(([key, n]) => {
            const el = $(`[data-log-count="${key}"]`);
            if (el) el.textContent = n;
        });
        chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.logStatus === status));

        body.innerHTML = rows
            .map((r) => {
                const user = r.actor_id ? escapeHtml(who[r.actor_id] || `User ${r.actor_id}`) : '<span class="caption">Not logged in</span>';
                return `<tr>
                    <td class="nowrap num">${escapeHtml(logTime(r.time))}</td>
                    <td><span class="mono">${escapeHtml(r.method)}</span></td>
                    <td><span class="mono">/${escapeHtml(r.route)}</span></td>
                    <td class="nowrap">${logResult(r.status)}</td>
                    <td class="right num nowrap">${r.duration_ms.toLocaleString('en-GB', { maximumFractionDigits: 1 })} ms</td>
                    <td class="nowrap">${user}</td>
                    <td><span class="mono caption" title="${escapeHtml(r.request_id || '')}">${escapeHtml((r.request_id || '').slice(0, 8))}</span></td>
                </tr>`;
            })
            .join('');
        count.textContent = `Showing ${rows.length} of ${meta.matching} matching requests on ${dayLabel(meta.date)}, newest first`;
        empty.hidden = rows.length > 0;
    };

    chips.forEach((chip) =>
        chip.addEventListener('click', () => {
            status = chip.dataset.logStatus;
            load();
        }),
    );
    [method, day, limit].forEach((el) => el.addEventListener('change', load));
    $('[data-logs-refresh]')?.addEventListener('click', load);
    await load();
}

export async function initBackofficeLive() {
    await Promise.all([dashboard(), cars(), sales(), users(), extras(), logs()]);
    carForm();
}
