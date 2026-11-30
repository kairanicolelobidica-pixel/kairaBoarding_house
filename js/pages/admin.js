(function () {
  'use strict';

  window.BH = window.BH || {};
  window.BH.pages = window.BH.pages || {};

  const U = window.BH.utils;
  const ui = window.BH.ui;
  const icon = window.BH.icon;

  const occupancyColors = {
    available: '#4c7d64',
    reserved: '#c8912f',
    occupied: '#407171',
    maintenance: '#c05b3d',
  };

  const emptyRoomForm = {
    room_number: '',
    title: '',
    description: '',
    monthly_price: '',
    capacity: '1',
    beds_count: '1',
    room_type: 'Single',
    status: 'available',
    amenities: '',
  };

  const emptyPaymentForm = {
    user_id: '',
    room_id: '',
    reservation_id: '',
    amount: '',
    payment_month: U.monthInputValue(),
    payment_date: U.todayISO(),
    payment_method: 'Cash',
    reference_number: '',
    status: 'unpaid',
    notes: '',
  };

  const state = {
    dashboard: {},
    rooms: {
      search: '',
      appliedSearch: '',
      status: '',
      page: 1,
      formOpen: false,
      editing: null,
      form: Object.assign({}, emptyRoomForm),
      bedDecks: [],
      existingImages: [],
      removedImageIds: [],
      newImages: [],
      errors: {},
      detail: null,
    },
    reservations: {
      status: '',
      search: '',
      appliedSearch: '',
      page: 1,
      detail: null,
      decision: null,
      note: '',
    },
    tenants: {
      search: '',
      appliedSearch: '',
      rentalStatus: '',
      page: 1,
      detailId: null,
    },
    payments: {
      status: '',
      month: '',
      search: '',
      appliedSearch: '',
      page: 1,
      formOpen: false,
      editing: null,
      form: Object.assign({}, emptyPaymentForm),
      tenantReservations: [],
      errors: {},
      receiptTarget: null,
      receiptForm: {
        amount: '',
        payment_date: U.todayISO(),
        payment_method: 'Cash',
        reference_number: '',
        notes: '',
      },
      generateOpen: false,
      generateMonth: U.monthInputValue(),
      detailId: null,
    },
    reports: {
      startDate: `${new Date().getFullYear()}-01-01`,
      endDate: U.todayISO(),
      rangeStart: `${new Date().getFullYear()}-01-01`,
      rangeEnd: U.todayISO(),
      tab: 'overview',
      error: '',
    },
    settings: {
      initialized: false,
      form: null,
      errors: {},
      passwords: { current_password: '', password: '', password_confirmation: '' },
      passwordErrors: {},
    },
  };

  function err(list) {
    return list && list.length ? ui.fieldError(list[0]) : '';
  }

  function bindSearchDebounce(root, ctx, current) {
    const input = root.querySelector('[data-admin-search]');
    if (!input) return;
    const debounced = U.debounce(() => {
      current.appliedSearch = current.search;
      current.page = 1;
      ctx.rerender();
    }, 350);
    input.addEventListener('input', () => {
      current.search = input.value;
      debounced();
    });
  }

  function bindAdminPagination(root, ctx, current) {
    root.querySelectorAll('[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        const page = Number(button.getAttribute('data-page'));
        if (!page || button.disabled) return;
        current.page = page;
        ctx.rerender();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------------
  function renderDashboard(ctx) {
    let data;
    try {
      data = window.BH.api.adminDashboard();
    } catch (error) {
      return `<div><div class="card p-10 text-center"><p class="text-sm text-slate-500">${U.esc(
        ui.errorMessage(error),
      )}</p><button type="button" data-admin-refresh class="btn-primary btn-sm mt-4">Try again</button></div></div>`;
    }
    const stats = data.stats;
    const cards = [
      { label: 'Total Rooms', value: stats.total_rooms, icon: 'bed-double', tone: 'navy' },
      { label: 'Available Rooms', value: stats.available_rooms, icon: 'circle-check', tone: 'emerald' },
      { label: 'Reserved Rooms', value: stats.reserved_rooms, icon: 'calendar-clock', tone: 'amber' },
      { label: 'Occupied Rooms', value: stats.occupied_rooms, icon: 'users', tone: 'blue' },
      { label: 'Maintenance', value: stats.maintenance_rooms, icon: 'wrench', tone: 'rose' },
      { label: 'Pending Reservations', value: stats.pending_reservations, icon: 'clock-3', tone: 'amber' },
      { label: 'Total Tenants', value: stats.total_tenants, icon: 'users', tone: 'slate' },
      { label: 'Monthly Revenue', value: U.formatCurrency(stats.monthly_revenue), icon: 'wallet', tone: 'teal' },
    ];

    return `<div>
      ${ui.pageHeader({
        title: `Welcome back, ${ctx.user.name.split(' ')[0]}`,
        subtitle: 'Here is the live status of your boarding house.',
        actions:
          '<button type="button" data-admin-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') +
          'Refresh</button><a href="#/admin/reports" class="btn-primary btn-sm">View reports ' +
          icon('arrow-right', 'h-4 w-4') +
          '</a>',
      })}

      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">${cards
        .map((card) => ui.statCard(card))
        .join('')}</div>

      <div class="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div class="card p-5 sm:p-6">
          <div class="mb-4 flex items-start justify-between">
            <div><h2 class="section-title">Monthly rental income</h2><p class="mt-0.5 text-xs text-slate-500">Paid payments over the last six months</p></div>
            <a href="#/admin/payments" class="text-xs font-semibold text-teal-700 hover:text-teal-800">Manage payments</a>
          </div>
          ${ui.lineChart(data.monthly_income)}
        </div>
        <div class="card p-5 sm:p-6">
          <div class="mb-4"><h2 class="section-title">Room occupancy</h2><p class="mt-0.5 text-xs text-slate-500">Current room status distribution</p></div>
          ${ui.donutChart(
            data.occupancy.map((item) => ({
              label: U.titleCase(item.status),
              value: item.total,
              color: occupancyColors[item.status] || '#b3a089',
            })),
            'Rooms',
          )}
          <div class="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-xs">
            <div class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span class="text-slate-500">Occupancy rate</span><span class="font-semibold text-navy-900">${
              stats.total_rooms > 0 ? `${Math.round((stats.occupied_rooms / stats.total_rooms) * 100)}%` : '0%'
            }</span></div>
            <div class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span class="text-slate-500">Available</span><span class="font-semibold text-emerald-600">${
              stats.available_rooms
            }</span></div>
          </div>
        </div>
      </div>

      <div class="mt-5 grid gap-5 xl:grid-cols-2">
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="text-base font-semibold text-navy-900">Recent reservations</h2><p class="text-xs text-slate-500">Latest requests and bookings</p></div>
            <a href="#/admin/reservations" class="text-xs font-semibold text-teal-700 hover:text-teal-800">View all</a>
          </div>
          ${
            data.recent_reservations.length
              ? `<ul class="divide-y divide-slate-100">${data.recent_reservations
                  .map(
                    (reservation) => `<li class="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div class="flex min-w-0 items-center gap-3">
                        ${ui.avatar(reservation.user ? reservation.user.name : '', 'sm')}
                        <div class="min-w-0">
                          <p class="truncate text-sm font-semibold text-navy-900">${U.esc(
                            reservation.user ? reservation.user.name : '',
                          )}</p>
                          <p class="truncate text-xs text-slate-500">Room ${
                            reservation.room ? reservation.room.room_number : '\u2014'
                          } \u00b7 ${U.formatDate(reservation.move_in_date)} \u00b7 ${
                            reservation.rental_duration
                          } mo</p>
                        </div>
                      </div>
                      ${ui.statusBadge(reservation.status)}
                    </li>`,
                  )
                  .join('')}</ul>`
              : '<p class="px-5 py-10 text-center text-sm text-slate-500">No reservations yet.</p>'
          }
        </div>

        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="text-base font-semibold text-navy-900">Recent payments</h2><p class="text-xs text-slate-500">Latest rent records</p></div>
            <a href="#/admin/payments" class="text-xs font-semibold text-teal-700 hover:text-teal-800">View all</a>
          </div>
          ${
            data.recent_payments.length
              ? `<ul class="divide-y divide-slate-100">${data.recent_payments
                  .map(
                    (payment) => `<li class="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div class="flex min-w-0 items-center gap-3">
                        ${ui.avatar(payment.user ? payment.user.name : '', 'sm')}
                        <div class="min-w-0">
                          <p class="truncate text-sm font-semibold text-navy-900">${U.esc(
                            payment.user ? payment.user.name : '',
                          )}</p>
                          <p class="truncate text-xs text-slate-500">Room ${
                            payment.room ? payment.room.room_number : '\u2014'
                          } \u00b7 ${U.formatMonth(payment.payment_month)}</p>
                        </div>
                      </div>
                      <div class="shrink-0 text-right">
                        <p class="text-sm font-semibold text-navy-900">${U.formatCurrency(payment.amount)}</p>
                        <div class="mt-1 flex justify-end">${ui.statusBadge(payment.status)}</div>
                      </div>
                    </li>`,
                  )
                  .join('')}</ul>`
              : '<p class="px-5 py-10 text-center text-sm text-slate-500">No payments recorded yet.</p>'
          }
        </div>
      </div>

      <div class="card mt-5 overflow-hidden">
        <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div><h2 class="text-base font-semibold text-navy-900">Latest registered tenants</h2><p class="text-xs text-slate-500">Newest tenant accounts</p></div>
          <a href="#/admin/tenants" class="text-xs font-semibold text-teal-700 hover:text-teal-800">View all tenants</a>
        </div>
        ${
          data.latest_tenants.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Tenant</th><th>Contact</th><th>Assigned room</th><th>Lease status</th><th>Registered</th></tr></thead>
                <tbody>${data.latest_tenants
                  .map(
                    (tenant) => `<tr>
                      <td><div class="flex items-center gap-2.5">${ui.avatar(tenant.name, 'sm')}<div>
                        <p class="text-sm font-semibold text-navy-900">${U.esc(tenant.name)}</p>
                        <p class="text-xs text-slate-500">${U.esc(tenant.email)}</p>
                      </div></div></td>
                      <td class="text-sm">${U.esc(tenant.phone || '\u2014')}</td>
                      <td class="text-sm">${
                        tenant.room_number ? `Room ${U.esc(tenant.room_number)}` : '<span class="text-slate-400">Unassigned</span>'
                      }</td>
                      <td>${ui.statusBadge(tenant.lease_status === 'active' ? 'active' : 'inactive')}</td>
                      <td class="text-xs text-slate-500">${U.formatDate(tenant.created_at)}</td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>`
            : '<p class="px-5 py-10 text-center text-sm text-slate-500">No tenants registered yet.</p>'
        }
      </div>
    </div>`;
  }

  function mountAdminDashboard(root, ctx) {
    root.querySelectorAll('[data-admin-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
  }

  // ---------------------------------------------------------------------------
  // Rooms
  // ---------------------------------------------------------------------------
  function renderRooms() {
    const current = state.rooms;
    const params = { page: current.page, per_page: 8 };
    if (current.appliedSearch) params.search = current.appliedSearch;
    if (current.status) params.status = current.status;
    let data;
    try {
      data = window.BH.api.rooms.list(params);
    } catch (error) {
      data = { data: [], meta: null };
      ui.toast.error(ui.errorMessage(error));
    }

    const formModal = current.formOpen
      ? ui.modalMarkup({
          title: current.editing ? `Edit Room ${current.editing.room_number}` : 'Add new room',
          description: 'Room photos are stored in the browser and synchronized with the sample data.',
          size: 'xl',
          body: `<form id="room-form" data-room-form class="space-y-5">
            <div class="grid gap-4 sm:grid-cols-2">
              <div><label for="room_number" class="label">Room number</label><input id="room_number" required value="${U.attr(
                current.form.room_number,
              )}" data-room-field="room_number" class="input" placeholder="e.g. 101"/>${err(current.errors.room_number)}</div>
              <div><label for="room_type" class="label">Room type</label><input id="room_type" list="room-types" required value="${U.attr(
                current.form.room_type,
              )}" data-room-field="room_type" class="input" placeholder="Single, Double, Studio..."/>
                <datalist id="room-types">${['Single', 'Double', 'Studio', 'Family', 'Bedspace', 'Shared']
                  .map((type) => `<option value="${U.attr(type)}"></option>`)
                  .join('')}</datalist>${err(current.errors.room_type)}</div>
            </div>
            <div><label for="title" class="label">Room title</label><input id="title" required value="${U.attr(
              current.form.title,
            )}" data-room-field="title" class="input" placeholder="e.g. Sunrise Single Room"/>${err(current.errors.title)}</div>
            <div><label for="description" class="label">Description</label><textarea id="description" rows="3" data-room-field="description" class="input" placeholder="Describe the room, its condition, and what makes it comfortable.">${U.esc(
              current.form.description,
            )}</textarea>${err(current.errors.description)}</div>
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><label for="monthly_price" class="label">Monthly price (PHP)</label><input id="monthly_price" type="number" min="0" step="0.01" required value="${U.attr(
                current.form.monthly_price,
              )}" data-room-field="monthly_price" class="input" placeholder="4500"/>${err(current.errors.monthly_price)}</div>
              <div><label for="capacity" class="label">Capacity</label><input id="capacity" type="number" min="1" max="20" required value="${U.attr(
                current.form.capacity,
              )}" data-room-field="capacity" class="input"/>${err(current.errors.capacity)}</div>
              <div><label for="beds_count" class="label">Number of beds</label><input id="beds_count" type="number" min="1" max="20" required value="${U.attr(
                current.form.beds_count,
              )}" data-room-field="beds_count" class="input"/><p class="mt-1 text-[11px] text-slate-400">Each bed can be booked separately.</p>${err(
                current.errors.beds_count,
              )}</div>
              ${
                current.bedDecks.length
                  ? `<div><p class="label">Bed decks</p><div class="mt-2 space-y-2">${current.bedDecks
                      .map(
                        (bed) => `<div class="flex flex-col gap-2 rounded-xl border border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div class="min-w-0"><p class="text-sm font-semibold text-navy-900">${U.esc(
                            bed.label,
                          )}</p><p class="text-[11px] text-slate-400">Choose the deck for this bed.</p></div>
                          <select data-bed-deck="${bed.id}" class="select w-full sm:w-56">
                            <option value="single" ${bed.deck === 'single' ? 'selected' : ''}>Single</option>
                            <option value="lower" ${bed.deck === 'lower' ? 'selected' : ''}>Lower deck</option>
                            <option value="upper" ${bed.deck === 'upper' ? 'selected' : ''}>Upper deck</option>
                          </select>
                        </div>`,
                      )
                      .join('')}</div></div>`
                  : ''
              }
              <div><label for="status" class="label">Status</label><select id="status" data-room-field="status" class="select">${[
                'available',
                'reserved',
                'occupied',
                'maintenance',
              ]
                .map(
                  (option) =>
                    `<option value="${option}" ${
                      current.form.status === option ? 'selected' : ''
                    }>${U.titleCase(option)}</option>`,
                )
                .join('')}</select><p class="mt-1 text-[11px] text-slate-400">Reserved and Occupied are recalculated from approved reservations.</p></div>
            </div>
            <div><label for="amenities" class="label">Amenities</label><input id="amenities" value="${U.attr(
              current.form.amenities,
            )}" data-room-field="amenities" class="input" placeholder="Wi-Fi, Air conditioning, Private bathroom"/><p class="mt-1 text-[11px] text-slate-400">Separate each amenity with a comma.</p></div>
            <div><label class="label">Room photos</label>
              ${
                current.existingImages.length
                  ? `<div class="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">${current.existingImages
                      .map(
                        (image) => `<div class="group relative h-20 overflow-hidden rounded-lg border border-slate-200">
                          <img src="${U.attr(U.storageUrl(image.url))}" alt="" class="h-full w-full object-cover"/>
                          ${
                            image.is_primary
                              ? '<span class="absolute left-1 top-1 rounded bg-teal-500 px-1.5 py-0.5 text-[9px] font-bold text-navy-950">PRIMARY</span>'
                              : ''
                          }
                          <button type="button" data-remove-existing="${image.id}" class="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-rose-600 opacity-0 shadow transition group-hover:opacity-100">${icon(
                            'x',
                            'h-3 w-3',
                          )}</button>
                        </div>`,
                      )
                      .join('')}</div>`
                  : ''
              }
              ${
                current.newImages.length
                  ? `<div class="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">${current.newImages
                      .map(
                        (image, index) => `<div class="group relative h-20 overflow-hidden rounded-lg border border-teal-200">
                          <img src="${U.attr(image.url)}" alt="" class="h-full w-full object-cover"/>
                          <span class="absolute left-1 top-1 rounded bg-navy-900/80 px-1.5 py-0.5 text-[9px] font-bold text-white">NEW</span>
                          <button type="button" data-remove-new="${index}" class="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-rose-600 opacity-0 shadow transition group-hover:opacity-100">${icon(
                            'x',
                            'h-3 w-3',
                          )}</button>
                        </div>`,
                      )
                      .join('')}</div>`
                  : ''
              }
              <label for="room-images" class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-teal-400 hover:bg-teal-50/40">
                ${icon('image-plus', 'h-6 w-6 text-slate-400')}
                <p class="mt-2 text-sm font-medium text-slate-600">Click to upload room photos</p>
                <p class="mt-0.5 text-xs text-slate-400">JPG, PNG or WEBP · up to 4MB each · max 8 at a time</p>
                <input id="room-images" data-room-files type="file" accept="image/jpeg,image/png,image/webp,image/jpg" multiple class="hidden"/>
              </label>
              ${err(current.errors.images)}
              ${
                current.removedImageIds.length
                  ? `<p class="mt-2 text-xs text-amber-600">${current.removedImageIds.length} photo(s) will be deleted when you save.</p>`
                  : ''
              }
            </div>
          </form>`,
          footer:
            '<button type="button" class="btn-secondary" data-modal-close>Cancel</button>' +
            '<button type="submit" form="room-form" class="btn-teal">Save room</button>',
        })
      : '';

    const detail = current.detail;
    const detailModal = detail
      ? ui.modalMarkup({
          title: `Room ${detail.room_number}`,
          size: 'xl',
          body: `<div class="space-y-5">
            ${
              detail.images && detail.images.length
                ? `<div class="grid gap-2 sm:grid-cols-3">${detail.images
                    .slice(0, 3)
                    .map(
                      (image) =>
                        `<img src="${U.attr(U.storageUrl(image.url))}" alt="" class="h-24 w-full rounded-xl object-cover sm:h-32"/>`,
                    )
                    .join('')}</div>`
                : `<div class="flex h-32 items-center justify-center rounded-xl bg-slate-100 text-slate-400">${icon(
                    'upload',
                    'h-6 w-6',
                  )}<span class="ml-2 text-sm">No photos uploaded</span></div>`
            }
            <div class="flex items-start justify-between gap-3">
              <div><h3 class="text-lg font-semibold text-navy-900">${U.esc(detail.title)}</h3>
                <p class="text-sm text-slate-500">${U.esc(detail.room_type)} \u00b7 up to ${detail.capacity} ${
                  detail.capacity === 1 ? 'person' : 'people'
                }</p></div>
              ${ui.statusBadge(detail.status)}
            </div>
            <p class="text-sm leading-relaxed text-slate-600">${U.esc(detail.description || 'No description provided.')}</p>
            <div class="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Monthly rent</p><p class="mt-1 text-lg font-bold text-teal-700">${U.formatCurrency(
                detail.monthly_price,
              )}</p></div>
              <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Beds</p><p class="mt-1 text-lg font-bold text-navy-900">${
                detail.available_beds
              }<span class="text-xs font-medium text-slate-400"> / ${detail.beds_count} free</span></p></div>
              <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Photos</p><p class="mt-1 text-lg font-bold text-navy-900">${
                detail.images ? detail.images.length : 0
              }</p></div>
              <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Reservations</p><p class="mt-1 text-lg font-bold text-navy-900">${
                detail.reservations_count || 0
              }</p></div>
            </div>
            ${
              detail.beds && detail.beds.length
                ? `<div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Beds &amp; deck</p>
                    <div class="mt-2 space-y-2">${detail.beds
                      .map(
                        (bed) => `<div class="flex flex-col gap-2 rounded-xl border border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div class="min-w-0"><p class="text-sm font-semibold text-navy-900">${U.esc(
                            U.deckLabel(bed.deck),
                          )}</p><p class="text-[11px] text-slate-400">${U.esc(bed.label)}</p></div>
                          <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span class="min-w-[84px] rounded-md px-2 py-1 text-center text-[11px] font-semibold capitalize ${
                              bed.status === 'available'
                                ? 'bg-emerald-50 text-emerald-700'
                                : bed.status === 'maintenance'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-700'
                            }">${U.esc(bed.status)}</span>
                            <select data-detail-bed="${bed.id}" class="select w-full sm:w-56">
                              <option value="single" ${bed.deck === 'single' ? 'selected' : ''}>Single</option>
                              <option value="lower" ${bed.deck === 'lower' ? 'selected' : ''}>Lower deck</option>
                              <option value="upper" ${bed.deck === 'upper' ? 'selected' : ''}>Upper deck</option>
                            </select>
                          </div>
                        </div>`,
                      )
                      .join('')}</div></div>`
                : ''
            }
            <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Amenities</p>
              <div class="mt-2 flex flex-wrap gap-1.5">${
                detail.amenities && detail.amenities.length
                  ? detail.amenities
                      .map(
                        (amenity) =>
                          `<span class="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">${U.esc(
                            amenity,
                          )}</span>`,
                      )
                      .join('')
                  : '<span class="text-sm text-slate-500">No amenities listed.</span>'
              }</div>
            </div>
          </div>`,
          footer:
            '<button type="button" class="btn-secondary" data-modal-close>Close</button>' +
            '<button type="button" class="btn-teal" data-detail-edit>Edit room</button>',
        })
      : '';

    return `<div>
      ${ui.pageHeader({
        title: 'Room Management',
        subtitle: 'Add, edit, and manage rooms and their photos.',
        actions:
          '<button type="button" data-admin-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') +
          'Refresh</button><button type="button" data-room-create class="btn-teal btn-sm">' +
          icon('plus', 'h-4 w-4') +
          'Add room</button>',
      })}

      <div class="card mb-5 p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative flex-1">
            ${icon('search', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input type="search" value="${U.attr(
              current.search,
            )}" data-admin-search class="input pl-10" placeholder="Search by room number or title..."/>
          </div>
          <select data-room-status class="select sm:w-48">
            <option value="">All statuses</option>
            ${['available', 'reserved', 'occupied', 'maintenance']
              .map(
                (option) =>
                  `<option value="${option}" ${
                    current.status === option ? 'selected' : ''
                  }>${U.titleCase(option)}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="card overflow-hidden">
        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Room</th><th>Type</th><th>Capacity</th><th>Beds</th><th>Monthly rent</th><th>Status</th><th>Photos</th><th class="text-right">Actions</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (room) => `<tr>
                      <td><div class="flex items-center gap-3"><div class="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-navy-100">${
                        U.storageUrl(room.primary_image)
                          ? `<img src="${U.attr(U.storageUrl(room.primary_image))}" alt="" class="h-full w-full object-cover"/>`
                          : `<div class="flex h-full w-full items-center justify-center text-navy-400">${icon(
                              'building-2',
                              'h-5 w-5',
                            )}</div>`
                      }</div><div>
                        <p class="text-sm font-semibold text-navy-900">Room ${U.esc(room.room_number)}</p>
                        <p class="max-w-[200px] truncate text-xs text-slate-500">${U.esc(room.title)}</p>
                      </div></div></td>
                      <td class="text-sm">${U.esc(room.room_type)}</td>
                      <td class="text-sm">${room.capacity}</td>
                      <td class="text-sm"><span class="font-medium text-navy-900">${room.beds_count}</span><span class="block text-[11px] text-slate-400">${
                        room.available_beds
                      } free today</span></td>
                      <td class="whitespace-nowrap text-sm font-semibold text-navy-900">${U.formatCurrency(
                        room.monthly_price,
                      )}</td>
                      <td>${ui.statusBadge(room.status)}</td>
                      <td class="text-sm">${room.images.length}</td>
                      <td><div class="flex items-center justify-end gap-1">
                        <button type="button" data-room-view="${room.id}" class="btn-ghost btn-sm" title="View room">${icon(
                          'eye',
                          'h-4 w-4',
                        )}</button>
                        <button type="button" data-room-edit="${room.id}" class="btn-ghost btn-sm text-navy-700" title="Edit room">${icon(
                          'pencil',
                          'h-4 w-4',
                        )}</button>
                        <button type="button" data-room-delete="${room.id}" class="btn-ghost btn-sm text-rose-600 hover:bg-rose-50" title="Delete room">${icon(
                          'trash-2',
                          'h-4 w-4',
                        )}</button>
                      </div></td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${data.meta ? ui.pagination(data.meta) : ''}`
            : ui.emptyState({
                icon: 'bed-double',
                title: 'No rooms found',
                description: 'Create your first room or adjust the search filters.',
                action: '<button type="button" data-room-create class="btn-teal btn-sm">Add room</button>',
              })
        }
      </div>
      ${formModal}
      ${detailModal}
    </div>`;
  }

  function mountRooms(root, ctx) {
    const current = state.rooms;
    bindSearchDebounce(root, ctx, current);
    bindAdminPagination(root, ctx, current);

    root.querySelectorAll('[data-admin-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
    root.querySelectorAll('[data-room-create]').forEach((button) => {
      button.addEventListener('click', () => {
        current.editing = null;
        current.form = Object.assign({}, emptyRoomForm);
        current.bedDecks = [];
        current.existingImages = [];
        current.removedImageIds = [];
        current.newImages = [];
        current.errors = {};
        current.formOpen = true;
        ctx.rerender();
      });
    });
    const status = root.querySelector('[data-room-status]');
    if (status) {
      status.addEventListener('change', () => {
        current.status = status.value;
        current.page = 1;
        ctx.rerender();
      });
    }

    function findRoom(id) {
      return window.BH.api.rooms.list({ per_page: 50 }).data.find((room) => room.id === Number(id)) || null;
    }

    root.querySelectorAll('[data-room-view]').forEach((button) => {
      button.addEventListener('click', () => {
        current.detail = findRoom(button.getAttribute('data-room-view'));
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-room-edit]').forEach((button) => {
      button.addEventListener('click', () => {
        const room = findRoom(button.getAttribute('data-room-edit'));
        if (!room) return;
        current.editing = room;
        current.form = {
          room_number: room.room_number,
          title: room.title,
          description: room.description || '',
          monthly_price: String(room.monthly_price),
          capacity: String(room.capacity),
          beds_count: String(room.beds_count),
          room_type: room.room_type,
          status: room.status,
          amenities: (room.amenities || []).join(', '),
        };
        current.bedDecks = (room.beds || []).map((bed) => ({ id: bed.id, label: bed.label, deck: bed.deck }));
        current.existingImages = (room.images || []).slice();
        current.removedImageIds = [];
        current.newImages = [];
        current.errors = {};
        current.detail = null;
        current.formOpen = true;
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-room-delete]').forEach((button) => {
      button.addEventListener('click', async () => {
        const room = findRoom(button.getAttribute('data-room-delete'));
        if (!room) return;
        const confirmed = await ui.confirmDialog({
          title: 'Delete room',
          message: `Delete Room ${room.room_number} (${room.title})? This also removes its photos, reservations, and payment records. This action cannot be undone.`,
          confirmLabel: 'Delete room',
        });
        if (!confirmed) return;
        try {
          const result = window.BH.api.rooms.remove(room.id);
          ui.toast.success(result.message);
          ctx.rerender();
        } catch (error) {
          ui.toast.error(ui.errorMessage(error));
        }
      });
    });

    function openEditFrom(room) {
      current.detail = null;
      current.editing = room;
      current.form = {
        room_number: room.room_number,
        title: room.title,
        description: room.description || '',
        monthly_price: String(room.monthly_price),
        capacity: String(room.capacity),
        beds_count: String(room.beds_count),
        room_type: room.room_type,
        status: room.status,
        amenities: (room.amenities || []).join(', '),
      };
      current.bedDecks = (room.beds || []).map((bed) => ({ id: bed.id, label: bed.label, deck: bed.deck }));
      current.existingImages = (room.images || []).slice();
      current.removedImageIds = [];
      current.newImages = [];
      current.errors = {};
      current.formOpen = true;
      ctx.rerender();
    }

    const detailEdit = root.querySelector('[data-detail-edit]');
    if (detailEdit && current.detail) detailEdit.addEventListener('click', () => openEditFrom(current.detail));
    root.querySelectorAll('[data-detail-bed]').forEach((select) => {
      select.addEventListener('change', () => {
        try {
          const result = window.BH.api.rooms.updateBed(
            current.detail.id,
            select.getAttribute('data-detail-bed'),
            select.value,
          );
          const bed = current.detail.beds.find(
            (item) => String(item.id) === String(select.getAttribute('data-detail-bed')),
          );
          if (bed) bed.deck = result.bed.deck;
          ui.toast.success(result.message);
          ctx.rerender();
        } catch (error) {
          ui.toast.error(ui.errorMessage(error));
          ctx.rerender();
        }
      });
    });
    if (current.detail) {
      ui.bindModal(
        root,
        () => {
          current.detail = null;
          ctx.rerender();
        },
        ctx,
      );
    }

    if (current.formOpen) {
      const form = root.querySelector('[data-room-form]');
      if (form) {
        form.addEventListener('input', (event) => {
          const field = event.target.getAttribute('data-room-field');
          if (field) current.form[field] = event.target.value;
        });
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          current.errors = {};
          try {
            const payload = Object.assign({}, current.form, {
              beds: current.bedDecks.map((bed) => ({ id: bed.id, deck: bed.deck })),
            });
            const images = current.newImages.map((image) => image.url);
            const result = current.editing
              ? window.BH.api.rooms.update(current.editing.id, payload, images, current.removedImageIds)
              : window.BH.api.rooms.create(payload, images);
            ui.toast.success(result.message);
            current.formOpen = false;
            current.editing = null;
            ctx.rerender();
          } catch (error) {
            current.errors = error.errors || {};
            ui.toast.error(ui.errorMessage(error));
            ctx.rerender();
          }
        });
        root.querySelectorAll('[data-bed-deck]').forEach((select) => {
          select.addEventListener('change', () => {
            const bed = current.bedDecks.find(
              (item) => String(item.id) === String(select.getAttribute('data-bed-deck')),
            );
            if (bed) bed.deck = select.value;
          });
        });
        root.querySelectorAll('[data-remove-existing]').forEach((button) => {
          button.addEventListener('click', () => {
            const id = Number(button.getAttribute('data-remove-existing'));
            current.existingImages = current.existingImages.filter((image) => image.id !== id);
            current.removedImageIds.push(id);
            ctx.rerender();
          });
        });
        root.querySelectorAll('[data-remove-new]').forEach((button) => {
          button.addEventListener('click', () => {
            current.newImages.splice(Number(button.getAttribute('data-remove-new')), 1);
            ctx.rerender();
          });
        });
        const files = root.querySelector('[data-room-files]');
        if (files) {
          files.addEventListener('change', async () => {
            const list = Array.from(files.files || []);
            const valid = [];
            let rejected = 0;
            list.forEach((file) => {
              if (
                !['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type) ||
                file.size > 4 * 1024 * 1024
              ) {
                rejected += 1;
              } else {
                valid.push(file);
              }
            });
            if (rejected) ui.toast.error(`${rejected} file(s) were skipped. Use JPG, PNG, or WEBP images up to 4MB.`);
            const slots = Math.max(0, 8 - current.newImages.length);
            for (const file of valid.slice(0, slots)) {
              const url = await U.compressImage(file);
              current.newImages.push({ url });
            }
            files.value = '';
            ctx.rerender();
          });
        }
      }
      ui.bindModal(
        root,
        () => {
          current.formOpen = false;
          current.editing = null;
          ctx.rerender();
        },
        ctx,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Reservations
  // ---------------------------------------------------------------------------
  function renderReservations() {
    const current = state.reservations;
    const params = { page: current.page, per_page: 8 };
    if (current.status) params.status = current.status;
    if (current.appliedSearch) params.search = current.appliedSearch;
    let data;
    try {
      data = window.BH.api.reservations.adminList(params);
    } catch (error) {
      data = { data: [], meta: null, counts: {} };
      ui.toast.error(ui.errorMessage(error));
    }
    const counts = data.counts || {};
    const total = Object.keys(counts).reduce((sum, key) => sum + Number(counts[key] || 0), 0);

    const detail = current.detail;
    let detailModal = '';
    let decisionModal = '';

    if (detail) {
      detailModal = ui.modalMarkup({
        title: `Reservation #${detail.id}`,
        size: 'lg',
        body: `<div class="space-y-5">
          <div class="flex flex-col gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-center gap-3">${ui.avatar(detail.user ? detail.user.name : '', 'md')}<div>
              <p class="text-sm font-semibold text-navy-900">${U.esc(detail.user ? detail.user.name : '')}</p>
              <p class="text-xs text-slate-500">${U.esc(detail.user ? detail.user.email : '')}</p>
              <p class="text-xs text-slate-500">${U.esc(
                detail.user && detail.user.phone ? detail.user.phone : 'No phone on file',
              )}</p>
            </div></div>
            ${ui.statusBadge(detail.status)}
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="rounded-xl border border-slate-200 p-4">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Requested room</p>
              <p class="mt-1 text-sm font-semibold text-navy-900">Room ${
                detail.room ? detail.room.room_number : '\u2014'
              } \u00b7 ${U.esc(detail.room ? detail.room.title : '')}</p>
              <p class="mt-0.5 text-xs text-slate-500">${U.esc(detail.room ? detail.room.room_type : '')} \u00b7 ${U.formatCurrency(
                detail.room ? detail.room.monthly_price : 0,
              )} per month</p>
              <p class="mt-0.5 text-xs font-medium text-slate-600">${
                detail.bed
                  ? `${U.esc(U.deckLabel(detail.bed.deck))} \u00b7 ${U.esc(detail.bed.label)}`
                  : 'Bed will be assigned on approval'
              }</p>
            </div>
            <div class="rounded-xl border border-slate-200 p-4">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Rental period</p>
              <p class="mt-1 text-sm font-semibold text-navy-900">${U.formatDate(
                detail.move_in_date,
              )} \u2014 ${U.formatDate(detail.move_out_date)}</p>
              <p class="mt-0.5 text-xs text-slate-500">${detail.rental_duration} months</p>
            </div>
            <div class="rounded-xl border border-slate-200 p-4">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Contact number</p>
              <p class="mt-1 text-sm font-semibold text-navy-900">${U.esc(detail.contact_number || '\u2014')}</p>
            </div>
            <div class="rounded-xl border border-slate-200 p-4">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Submitted</p>
              <p class="mt-1 text-sm font-semibold text-navy-900">${U.formatDateTime(detail.created_at)}</p>
            </div>
          </div>
          <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tenant notes</p><p class="mt-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">${U.esc(
            detail.notes || 'No notes provided.',
          )}</p></div>
          <div><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Administrator note</p><p class="mt-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">${U.esc(
            detail.admin_note || 'No administrator note.',
          )}</p></div>
        </div>`,
        footer:
          '<button type="button" class="btn-secondary" data-modal-close>Close</button>' +
          (detail.status === 'pending'
            ? '<button type="button" class="btn-danger" data-res-reject>Reject</button><button type="button" class="btn-teal" data-res-approve>Approve</button>'
            : ''),
      });
    }

    if (current.decision) {
      const metaMap = {
        approve: { title: 'Approve reservation', label: 'Approve', cls: 'btn-teal' },
        reject: { title: 'Reject reservation', label: 'Reject', cls: 'btn-danger' },
        cancel: { title: 'Cancel reservation', label: 'Cancel reservation', cls: 'btn-danger' },
      };
      const meta = metaMap[current.decision.mode];
      decisionModal = ui.modalMarkup({
        title: meta.title,
        description: `Room ${
          current.decision.reservation.room ? current.decision.reservation.room.room_number : '\u2014'
        } \u00b7 ${
          current.decision.reservation.bed
            ? `${U.esc(U.deckLabel(current.decision.reservation.bed.deck))} \u00b7 ${U.esc(
                current.decision.reservation.bed.label,
              )}`
            : 'auto-assign bed'
        } \u00b7 ${U.esc(
          current.decision.reservation.user ? current.decision.reservation.user.name : '',
        )} \u00b7 ${U.formatDate(current.decision.reservation.move_in_date)} to ${U.formatDate(
          current.decision.reservation.move_out_date,
        )}`,
        size: 'sm',
        body: `<div><label for="admin_note" class="label">Administrator note <span class="font-normal text-slate-400">(optional)</span></label>
          <textarea id="admin_note" rows="4" data-decision-note class="input" placeholder="${
            current.decision.mode === 'reject'
              ? 'Explain why this reservation is being rejected...'
              : 'Add a note for the tenant (optional)...'
          }">${U.esc(current.note)}</textarea>
          ${
            current.decision.mode === 'approve'
              ? '<p class="mt-2 text-xs text-slate-500">The system will check that a bed is free for the entire rental period before approving.</p>'
              : ''
          }
        </div>`,
        footer:
          '<button type="button" class="btn-secondary" data-modal-close>Go back</button>' +
          `<button type="button" class="${meta.cls}" data-decision-submit>${meta.label}</button>`,
      });
    }

    return `<div>
      ${ui.pageHeader({
        title: 'Reservation Management',
        subtitle: 'Review, approve, reject, and cancel room reservation requests.',
        actions:
          '<span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><span class="h-2 w-2 rounded-full bg-emerald-500"></span>Live updates</span>' +
          '<button type="button" data-admin-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') +
          'Refresh</button>',
      })}

      <div class="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        ${[
          { label: 'All', value: total, tone: 'text-navy-900' },
          { label: 'Pending', value: counts.pending || 0, tone: 'text-amber-600' },
          { label: 'Approved', value: counts.approved || 0, tone: 'text-emerald-600' },
          { label: 'Completed', value: counts.completed || 0, tone: 'text-blue-600' },
          {
            label: 'Rejected / Cancelled',
            value: (counts.rejected || 0) + (counts.cancelled || 0),
            tone: 'text-rose-600',
          },
        ]
          .map(
            (item) => `<div class="card p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">${
              item.label
            }</p><p class="mt-1 text-2xl font-bold ${item.tone}">${item.value}</p></div>`,
          )
          .join('')}
      </div>

      <div class="card mb-5 p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative flex-1">
            ${icon('search', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input type="search" value="${U.attr(
              current.search,
            )}" data-admin-search class="input pl-10" placeholder="Search tenant name, email, or room number..."/>
          </div>
          <select data-res-status-filter class="select sm:w-48">
            ${['', 'pending', 'approved', 'completed', 'rejected', 'cancelled']
              .map(
                (option) =>
                  `<option value="${option}" ${
                    current.status === option ? 'selected' : ''
                  }>${option ? U.titleCase(option) : 'All statuses'}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="card overflow-hidden">
        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Tenant</th><th>Room</th><th>Rental period</th><th>Duration</th><th>Requested</th><th>Status</th><th class="text-right">Actions</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (reservation) => `<tr>
                      <td><div class="flex items-center gap-2.5">${ui.avatar(
                        reservation.user ? reservation.user.name : '',
                        'sm',
                      )}<div class="min-w-0">
                        <p class="truncate text-sm font-semibold text-navy-900">${U.esc(
                          reservation.user ? reservation.user.name : '',
                        )}</p>
                        <p class="truncate text-xs text-slate-500">${U.esc(
                          reservation.user ? reservation.user.email : '',
                        )}</p>
                      </div></div></td>
                      <td>
                        <p class="text-sm font-semibold text-navy-900">Room ${
                          reservation.room ? reservation.room.room_number : '\u2014'
                        }</p>
                        <p class="max-w-[150px] truncate text-xs text-slate-500">${U.esc(
                          reservation.room ? reservation.room.title : '',
                        )}</p>
                        <p class="text-[11px] font-medium text-slate-500">${
                          reservation.bed
                            ? `${U.esc(U.deckLabel(reservation.bed.deck))} \u00b7 ${U.esc(reservation.bed.label)}`
                            : 'Bed unassigned'
                        }</p>
                        <p class="text-[11px] font-medium text-teal-700">${U.formatCurrency(
                          reservation.room ? reservation.room.monthly_price : 0,
                        )}/mo</p>
                      </td>
                      <td><p class="text-sm">${U.formatDate(
                        reservation.move_in_date,
                      )}</p><p class="text-xs text-slate-400">to ${U.formatDate(reservation.move_out_date)}</p></td>
                      <td class="whitespace-nowrap text-sm">${reservation.rental_duration} mo</td>
                      <td class="whitespace-nowrap text-xs text-slate-500">${U.formatDate(
                        reservation.created_at,
                      )}</td>
                      <td>${ui.statusBadge(reservation.status)}</td>
                      <td><div class="flex items-center justify-end gap-1">
                        <button type="button" data-res-view="${reservation.id}" class="btn-ghost btn-sm" title="View details">${icon(
                          'eye',
                          'h-4 w-4',
                        )}</button>
                        ${
                          reservation.status === 'pending'
                            ? `<button type="button" data-res-decision="approve:${reservation.id}" class="btn-ghost btn-sm text-emerald-600 hover:bg-emerald-50" title="Approve">${icon(
                                'check',
                                'h-4 w-4',
                              )}</button><button type="button" data-res-decision="reject:${reservation.id}" class="btn-ghost btn-sm text-rose-600 hover:bg-rose-50" title="Reject">${icon(
                                'x',
                                'h-4 w-4',
                              )}</button>`
                            : ''
                        }
                        ${
                          ['pending', 'approved'].includes(reservation.status)
                            ? `<button type="button" data-res-decision="cancel:${reservation.id}" class="btn-ghost btn-sm text-slate-500" title="Cancel reservation">${icon(
                                'x-circle',
                                'h-4 w-4',
                              )}</button>`
                            : ''
                        }
                      </div></td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${data.meta ? ui.pagination(data.meta) : ''}`
            : ui.emptyState({
                icon: 'calendar-check-2',
                title: 'No reservations found',
                description: 'Reservation requests from tenants will appear here.',
              })
        }
      </div>
      ${detailModal}
      ${decisionModal}
    </div>`;
  }

  function mountReservations(root, ctx) {
    const current = state.reservations;
    bindSearchDebounce(root, ctx, current);
    bindAdminPagination(root, ctx, current);
    root.querySelectorAll('[data-admin-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });

    const filter = root.querySelector('[data-res-status-filter]');
    if (filter) {
      filter.addEventListener('change', () => {
        current.status = filter.value;
        current.page = 1;
        ctx.rerender();
      });
    }

    function findReservation(id) {
      return window.BH.api.reservations.adminList({ per_page: 50 }).data.find((row) => row.id === Number(id)) || null;
    }

    function openDecision(reservation, mode) {
      current.detail = null;
      current.decision = { reservation, mode };
      current.note = '';
      ctx.rerender();
    }

    root.querySelectorAll('[data-res-view]').forEach((button) => {
      button.addEventListener('click', () => {
        current.detail = findReservation(button.getAttribute('data-res-view'));
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-res-decision]').forEach((button) => {
      button.addEventListener('click', () => {
        const parts = button.getAttribute('data-res-decision').split(':');
        openDecision(findReservation(parts[1]), parts[0]);
      });
    });

    const approve = root.querySelector('[data-res-approve]');
    if (approve) approve.addEventListener('click', () => openDecision(current.detail, 'approve'));
    const reject = root.querySelector('[data-res-reject]');
    if (reject) reject.addEventListener('click', () => openDecision(current.detail, 'reject'));

    if (current.detail) {
      ui.bindModal(
        root,
        () => {
          current.detail = null;
          ctx.rerender();
        },
        ctx,
      );
    }

    if (current.decision) {
      const note = root.querySelector('[data-decision-note]');
      if (note) note.addEventListener('input', () => {
        current.note = note.value;
      });
      const submit = root.querySelector('[data-decision-submit]');
      if (submit) {
        submit.addEventListener('click', () => {
          const mode = current.decision.mode;
          const id = current.decision.reservation.id;
          try {
            const result =
              mode === 'approve'
                ? window.BH.api.reservations.approve(id, current.note)
                : mode === 'reject'
                  ? window.BH.api.reservations.reject(id, current.note)
                  : window.BH.api.reservations.adminCancel(id, current.note);
            ui.toast.success(result.message);
            current.decision = null;
            current.note = '';
            ctx.rerender();
          } catch (error) {
            ui.toast.error(ui.errorMessage(error));
          }
        });
      }
      ui.bindModal(
        root,
        () => {
          current.decision = null;
          ctx.rerender();
        },
        ctx,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Tenants
  // ---------------------------------------------------------------------------
  function tenantProfileModal(id) {
    if (!id) return '';
    let data;
    try {
      data = window.BH.api.tenants.get(id);
    } catch (error) {
      ui.toast.error(ui.errorMessage(error));
      return '';
    }
    const tenant = data.tenant;
    const receipts = [];
    (tenant.payments || []).forEach((payment) => {
      (payment.transactions || []).forEach((transaction) => {
        receipts.push(
          Object.assign({}, transaction, {
            room_number: payment.room ? payment.room.room_number : '',
            payment_month: payment.payment_month,
          }),
        );
      });
    });
    receipts.sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date)));

    return ui.modalMarkup({
      title: `Balance \u00b7 ${tenant.name}`,
      description: tenant.email,
      size: 'lg',
      body: `<div class="space-y-5">
        <div class="flex flex-col gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-3">${ui.avatar(tenant.name)}<div>
            <p class="text-base font-semibold text-navy-900">${U.esc(tenant.name)}</p>
            <p class="text-xs text-slate-500">${U.esc(tenant.email)}</p>
            <p class="text-xs text-slate-500">${U.esc(tenant.phone || 'No phone number')}</p>
          </div></div>
          ${ui.statusBadge(tenant.rental_status === 'active' ? 'active' : 'inactive')}
        </div>
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div class="rounded-xl border border-slate-200 p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total billed</p><p class="mt-1 text-lg font-semibold text-navy-900">${U.formatCurrency(
            tenant.total_billed,
          )}</p></div>
          <div class="rounded-xl border border-slate-200 p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total paid</p><p class="mt-1 text-lg font-semibold text-emerald-600">${U.formatCurrency(
            tenant.total_paid,
          )}</p></div>
          <div class="rounded-xl border border-amber-200 bg-amber-50 p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Remaining balance</p><p class="mt-1 text-lg font-semibold text-amber-700">${U.formatCurrency(
            tenant.outstanding,
          )}</p></div>
          <div class="rounded-xl border border-rose-200 bg-rose-50 p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-rose-600">Overdue</p><p class="mt-1 text-lg font-semibold text-rose-600">${U.formatCurrency(
            tenant.overdue,
          )}</p></div>
        </div>
        <div><h3 class="text-sm font-semibold text-navy-900">Rent bills</h3>
          ${
            tenant.payments.length
              ? `<div class="mt-2 overflow-hidden rounded-xl border border-slate-200"><table class="w-full text-left text-sm">
                  <thead class="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr>
                    <th class="px-3 py-2">Month</th><th class="px-3 py-2">Room</th><th class="px-3 py-2">Bill</th><th class="px-3 py-2">Paid</th><th class="px-3 py-2">Remaining</th><th class="px-3 py-2">Status</th>
                  </tr></thead><tbody>${tenant.payments
                    .map(
                      (payment) => `<tr class="border-t border-slate-100">
                        <td class="whitespace-nowrap px-3 py-2.5 text-xs">${U.formatMonth(payment.payment_month)}</td>
                        <td class="px-3 py-2.5 text-xs">${payment.room ? payment.room.room_number : '\u2014'}</td>
                        <td class="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-navy-900">${U.formatCurrency(
                          payment.amount,
                        )}</td>
                        <td class="whitespace-nowrap px-3 py-2.5 text-xs font-medium text-emerald-700">${U.formatCurrency(
                          payment.paid_amount,
                        )}</td>
                        <td class="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-amber-700">${U.formatCurrency(
                          payment.balance,
                        )}</td>
                        <td class="px-3 py-2.5">${ui.statusBadge(payment.status)}</td>
                      </tr>`,
                    )
                    .join('')}</tbody>
                </table></div>`
              : '<div class="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">' +
                icon('wallet', 'h-4 w-4') +
                'No rent bills yet.</div>'
          }
        </div>
        <div><h3 class="text-sm font-semibold text-navy-900">Payments received</h3>
          ${
            receipts.length
              ? `<ul class="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">${receipts
                  .map(
                    (receipt) => `<li class="flex items-center justify-between gap-4 px-3 py-2.5"><div>
                      <p class="text-xs font-semibold text-navy-900">${U.formatMonth(
                        receipt.payment_month,
                      )}${receipt.room_number ? ` \u00b7 Room ${receipt.room_number}` : ''}</p>
                      <p class="text-[11px] text-slate-500">${
                        receipt.payment_date ? U.formatDate(receipt.payment_date) : '\u2014'
                      }${receipt.payment_method ? ` \u00b7 ${U.esc(receipt.payment_method)}` : ''}${
                        receipt.reference_number ? ` \u00b7 Ref ${U.esc(receipt.reference_number)}` : ''
                      }</p>
                    </div><span class="text-xs font-semibold text-emerald-700">${U.formatCurrency(
                      receipt.amount,
                    )}</span></li>`,
                  )
                  .join('')}</ul>`
              : '<p class="mt-2 text-sm text-slate-500">No payments received yet.</p>'
          }
        </div>
      </div>`,
      footer: '<button type="button" class="btn-secondary" data-modal-close>Close</button>',
    });
  }

  function renderTenants() {
    const current = state.tenants;
    const params = { page: current.page, per_page: 8 };
    if (current.appliedSearch) params.search = current.appliedSearch;
    if (current.rentalStatus) params.rental_status = current.rentalStatus;
    let data;
    try {
      data = window.BH.api.tenants.list(params);
    } catch (error) {
      data = { data: [], meta: null };
      ui.toast.error(ui.errorMessage(error));
    }

    return `<div>
      ${ui.pageHeader({
        title: 'Tenant Management',
        subtitle: 'View registered tenants, their assigned rooms, reservations, and payments.',
        actions: '<button type="button" data-admin-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') + 'Refresh</button>',
      })}

      <div class="card mb-5 p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative flex-1">
            ${icon('search', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input type="search" value="${U.attr(
              current.search,
            )}" data-admin-search class="input pl-10" placeholder="Search by name, email, or phone number..."/>
          </div>
          <select data-tenant-status class="select sm:w-48">
            <option value="">All rental statuses</option>
            ${['active', 'upcoming', 'inactive']
              .map(
                (option) =>
                  `<option value="${option}" ${
                    current.rentalStatus === option ? 'selected' : ''
                  }>${option === 'active' ? 'Active tenant' : option === 'upcoming' ? 'Upcoming move-in' : 'No active lease'}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="card overflow-hidden">
        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Tenant</th><th>Phone</th><th>Assigned room</th><th>Move-in</th><th>Move-out</th><th>Rental status</th><th>Reservations</th><th class="text-right">Actions</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (tenant) => `<tr>
                      <td><div class="flex items-center gap-2.5">${ui.avatar(tenant.name, 'sm')}
                        <button type="button" data-tenant-view="${
                          tenant.id
                        }" class="min-w-0 text-left group" title="View tenant balance">
                          <p class="truncate text-sm font-semibold text-navy-900 underline-offset-2 group-hover:text-teal-700 group-hover:underline">${U.esc(
                            tenant.name,
                          )}</p>
                          <p class="truncate text-xs text-slate-500">${U.esc(tenant.email)}</p>
                        </button>
                      </div></td>
                      <td class="whitespace-nowrap text-sm">${U.esc(tenant.phone || '\u2014')}</td>
                      <td class="text-sm">${
                        tenant.current_room
                          ? `<div><p class="font-semibold text-navy-900">Room ${U.esc(
                              tenant.current_room.room_number,
                            )}</p><p class="text-xs text-slate-500">${U.esc(tenant.current_room.title)}</p></div>`
                          : '<span class="text-slate-400">Unassigned</span>'
                      }</td>
                      <td class="whitespace-nowrap text-sm">${
                        tenant.move_in_date ? U.formatDate(tenant.move_in_date) : '\u2014'
                      }</td>
                      <td class="whitespace-nowrap text-sm">${
                        tenant.move_out_date ? U.formatDate(tenant.move_out_date) : '\u2014'
                      }</td>
                      <td>${ui.statusBadge(tenant.rental_status)}</td>
                      <td class="text-sm">${tenant.reservations_count}</td>
                      <td><div class="flex justify-end"><button type="button" data-tenant-view="${
                        tenant.id
                      }" class="btn-ghost btn-sm">${icon('eye', 'h-4 w-4')}View</button></div></td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${data.meta ? ui.pagination(data.meta) : ''}`
            : ui.emptyState({
                icon: 'users',
                title: 'No tenants found',
                description: 'Registered tenant accounts will appear here.',
              })
        }
      </div>
      ${tenantProfileModal(current.detailId)}
    </div>`;
  }

  function mountTenants(root, ctx) {
    const current = state.tenants;
    bindSearchDebounce(root, ctx, current);
    bindAdminPagination(root, ctx, current);
    root.querySelectorAll('[data-admin-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
    const filter = root.querySelector('[data-tenant-status]');
    if (filter) {
      filter.addEventListener('change', () => {
        current.rentalStatus = filter.value;
        current.page = 1;
        ctx.rerender();
      });
    }
    root.querySelectorAll('[data-tenant-view]').forEach((button) => {
      button.addEventListener('click', () => {
        current.detailId = Number(button.getAttribute('data-tenant-view'));
        ctx.rerender();
      });
    });
    if (current.detailId) {
      ui.bindModal(
        root,
        () => {
          current.detailId = null;
          ctx.rerender();
        },
        ctx,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Payments
  // ---------------------------------------------------------------------------
  function renderPayments() {
    const current = state.payments;
    const params = { page: current.page, per_page: 8 };
    if (current.status) params.status = current.status;
    if (current.month) params.month = current.month;
    if (current.appliedSearch) params.search = current.appliedSearch;
    let data;
    try {
      data = window.BH.api.payments.adminList(params);
    } catch (error) {
      data = { data: [], meta: null, summary: { paid_total: 0, outstanding_total: 0, overdue_total: 0 } };
      ui.toast.error(ui.errorMessage(error));
    }
    const summary = data.summary;

    let formModal = '';
    if (current.formOpen) {
      const tenants = window.BH.api.payments.tenantOptions();
      const rooms = window.BH.api.payments.roomOptions();
      formModal = ui.modalMarkup({
        title: current.editing ? 'Edit rent bill' : 'Create a rent bill',
        description:
          'Create the monthly charge for a tenant. Use Record payment on a bill to enter full or partial amounts received.',
        size: 'lg',
        body: `<form id="payment-form" data-payment-form class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label for="user_id" class="label">Tenant</label><select id="user_id" required data-pay-field="user_id" class="select">
              <option value="">Select tenant</option>${tenants
                .map(
                  (tenant) =>
                    `<option value="${tenant.id}" ${
                      String(current.form.user_id) === String(tenant.id) ? 'selected' : ''
                    }>${U.esc(tenant.name)} (${U.esc(tenant.email)})</option>`,
                )
                .join('')}</select>${err(current.errors.user_id)}</div>
            <div><label for="room_id" class="label">Room</label><select id="room_id" required data-pay-field="room_id" class="select">
              <option value="">Select room</option>${rooms
                .map(
                  (room) =>
                    `<option value="${room.id}" ${
                      String(current.form.room_id) === String(room.id) ? 'selected' : ''
                    }>Room ${U.esc(room.room_number)} \u00b7 ${U.esc(room.title)}</option>`,
                )
                .join('')}</select>${err(current.errors.room_id)}</div>
          </div>
          ${
            current.tenantReservations.length
              ? `<div><label for="reservation_id" class="label">Related reservation <span class="font-normal text-slate-400">(optional)</span></label>
                  <select id="reservation_id" data-pay-field="reservation_id" class="select">
                    <option value="">No linked reservation</option>${current.tenantReservations
                      .map(
                        (reservation) =>
                          `<option value="${reservation.id}" ${
                            String(current.form.reservation_id) === String(reservation.id) ? 'selected' : ''
                          }>Room ${
                            reservation.room ? reservation.room.room_number : '\u2014'
                          } \u00b7 ${U.formatDate(reservation.move_in_date)} \u2013 ${U.formatDate(
                            reservation.move_out_date,
                          )} (${reservation.status})</option>`,
                      )
                      .join('')}</select></div>`
              : ''
          }
          <div class="grid gap-4 sm:grid-cols-3">
            <div><label for="amount" class="label">Amount (PHP)</label><input id="amount" type="number" min="0" step="0.01" required value="${U.attr(
              current.form.amount,
            )}" data-pay-field="amount" class="input"/>${err(current.errors.amount)}</div>
            <div><label for="payment_month" class="label">Payment month</label><input id="payment_month" type="month" required value="${U.attr(
              current.form.payment_month,
            )}" data-pay-field="payment_month" class="input"/>${err(current.errors.payment_month)}</div>
            <div><label for="payment_status" class="label">Status</label><select id="payment_status" data-pay-field="status" class="select">
              <option value="unpaid" ${current.form.status === 'unpaid' ? 'selected' : ''}>Unpaid</option>
              <option value="paid" ${current.form.status === 'paid' ? 'selected' : ''}>Paid</option>
              <option value="overdue" ${current.form.status === 'overdue' ? 'selected' : ''}>Overdue</option>
            </select>${err(current.errors.status)}</div>
          </div>
          <div class="grid gap-4 sm:grid-cols-3">
            <div><label for="payment_date" class="label">Payment date</label><input id="payment_date" type="date" value="${U.attr(
              current.form.payment_date,
            )}" data-pay-field="payment_date" class="input"/>${err(current.errors.payment_date)}</div>
            <div><label for="payment_method" class="label">Payment method</label><select id="payment_method" data-pay-field="payment_method" class="select">
              ${['', 'Cash', 'GCash', 'Bank Transfer', 'PayMaya', 'Other']
                .map(
                  (method) =>
                    `<option value="${U.attr(method)}" ${
                      current.form.payment_method === method ? 'selected' : ''
                    }>${method || 'Not specified'}</option>`,
                )
                .join('')}</select></div>
            <div><label for="reference_number" class="label">Reference number</label><input id="reference_number" value="${U.attr(
              current.form.reference_number,
            )}" data-pay-field="reference_number" class="input" placeholder="Optional"/></div>
          </div>
          <div><label for="notes" class="label">Notes</label><textarea id="notes" rows="3" data-pay-field="notes" class="input" placeholder="Optional notes about this payment...">${U.esc(
            current.form.notes,
          )}</textarea></div>
          ${
            current.editing
              ? `<div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  <p>Already received <span class="font-semibold text-navy-900">${U.formatCurrency(
                    current.editing.paid_amount,
                  )}</span> \u00b7 Remaining <span class="font-semibold text-amber-700">${U.formatCurrency(
                    current.editing.balance,
                  )}</span></p>
                </div>`
              : ''
          }
        </form>`,
        footer:
          '<button type="button" class="btn-secondary" data-modal-close>Cancel</button>' +
          '<button type="submit" form="payment-form" class="btn-teal">Save bill</button>',
      });
    }

    let receiptModal = '';
    if (current.receiptTarget) {
      const target = current.receiptTarget;
      receiptModal = ui.modalMarkup({
        title: 'Record a rent payment',
        description: `${target.user ? target.user.name : ''} \u00b7 Room ${
          target.room ? target.room.room_number : '\u2014'
        } \u00b7 ${U.formatMonth(target.payment_month)} \u00b7 ${U.formatCurrency(target.balance)} remaining`,
        size: 'md',
        body: `<form id="receipt-form" data-receipt-form class="space-y-4">
          ${
            target.transactions.length
              ? `<div class="rounded-xl border border-slate-200 bg-slate-50 p-4"><p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Previous installments</p>
                <ul class="space-y-2">${target.transactions
                  .map(
                    (transaction) =>
                      `<li class="flex items-center justify-between gap-3 text-xs"><span class="text-slate-600">${U.formatDate(
                        transaction.payment_date,
                      )} \u00b7 ${U.esc(transaction.payment_method || 'Payment')}</span><span class="font-semibold text-emerald-700">${U.formatCurrency(
                        transaction.amount,
                      )}</span></li>`,
                  )
                  .join('')}</ul></div>`
              : ''
          }
          <div><label for="receipt-amount" class="label">Amount received (PHP)</label><input id="receipt-amount" type="number" min="0.01" max="${
            target.balance
          }" step="0.01" required value="${U.attr(
            current.receiptForm.amount,
          )}" data-receipt-field="amount" class="input"/>${err(current.errors.amount)}
            <p class="mt-1 text-xs text-slate-500">Enter a partial amount or the full remaining balance of ${U.formatCurrency(
              target.balance,
            )}.</p></div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label for="receipt-date" class="label">Payment date</label><input id="receipt-date" type="date" required value="${U.attr(
              current.receiptForm.payment_date,
            )}" data-receipt-field="payment_date" class="input"/>${err(current.errors.payment_date)}</div>
            <div><label for="receipt-method" class="label">Payment method</label><select id="receipt-method" data-receipt-field="payment_method" class="select">
              ${['Cash', 'GCash', 'Bank Transfer', 'PayMaya', 'Other']
                .map(
                  (method) =>
                    `<option value="${method}" ${
                      current.receiptForm.payment_method === method ? 'selected' : ''
                    }>${method}</option>`,
                )
                .join('')}</select></div>
          </div>
          <div><label for="receipt-reference" class="label">Reference number <span class="font-normal text-slate-400">(optional)</span></label><input id="receipt-reference" value="${U.attr(
            current.receiptForm.reference_number,
          )}" data-receipt-field="reference_number" class="input"/></div>
          <div><label for="receipt-notes" class="label">Notes <span class="font-normal text-slate-400">(optional)</span></label><textarea id="receipt-notes" rows="2" data-receipt-field="notes" class="input">${U.esc(
            current.receiptForm.notes,
          )}</textarea></div>
        </form>`,
        footer:
          '<button type="button" class="btn-secondary" data-modal-close>Cancel</button>' +
          '<button type="submit" form="receipt-form" class="btn-teal">Record payment</button>',
      });
    }

    const generateModal = current.generateOpen
      ? ui.modalMarkup({
          title: 'Generate monthly bills',
          description: 'Creates unpaid payment records for all approved tenants active during the selected month.',
          size: 'sm',
          body: `<div><label for="generate_month" class="label">Billing month</label><input id="generate_month" type="month" value="${U.attr(
            current.generateMonth,
          )}" data-generate-month class="input"/><p class="mt-2 text-xs text-slate-500">Existing payment records for the same tenant, room, and month are skipped. Past months are marked overdue automatically.</p></div>`,
          footer:
            '<button type="button" class="btn-secondary" data-modal-close>Cancel</button>' +
            '<button type="button" class="btn-teal" data-generate-submit>Generate bills</button>',
        })
      : '';

    return `<div>
      ${ui.pageHeader({
        title: 'Payment Management',
        subtitle: 'Record rent payments, generate monthly bills, and track overdue accounts.',
        actions:
          '<button type="button" data-pay-generate class="btn-secondary btn-sm">' +
          icon('calendar-plus', 'h-4 w-4') +
          'Generate monthly bills</button><button type="button" data-pay-create class="btn-teal btn-sm">' +
          icon('plus', 'h-4 w-4') +
          'Create rent bill</button>',
      })}

      <div class="mb-5 grid gap-3 sm:grid-cols-3">
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total collected</p><p class="mt-1 text-2xl font-bold text-emerald-600">${U.formatCurrency(
          summary.paid_total,
        )}</p></div>
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Outstanding balance</p><p class="mt-1 text-2xl font-bold text-amber-600">${U.formatCurrency(
          summary.outstanding_total,
        )}</p></div>
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Overdue amount</p><p class="mt-1 text-2xl font-bold text-rose-600">${U.formatCurrency(
          summary.overdue_total,
        )}</p></div>
      </div>

      <div class="card mb-5 p-4">
        <div class="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div class="relative">
            ${icon('search', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input type="search" value="${U.attr(
              current.search,
            )}" data-admin-search class="input pl-10" placeholder="Search tenant or room number..."/>
          </div>
          <input type="month" value="${U.attr(current.month)}" data-pay-month class="input sm:w-44"/>
          <select data-pay-status class="select sm:w-40">
            <option value="">All statuses</option>
            ${['paid', 'partial', 'unpaid', 'overdue']
              .map(
                (option) =>
                  `<option value="${option}" ${
                    current.status === option ? 'selected' : ''
                  }>${U.titleCase(option)}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="card overflow-hidden">
        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Tenant</th><th>Room</th><th>Month</th><th>Bill</th><th>Paid</th><th>Balance</th><th>Payment date</th><th>Method</th><th>Status</th><th class="text-right">Actions</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (payment) => `<tr>
                      <td><button type="button" data-pay-tenant="${payment.user_id}" class="text-left group" title="View tenant balance">
                        <p class="text-sm font-semibold text-navy-900 underline-offset-2 group-hover:text-teal-700 group-hover:underline">${U.esc(
                          payment.user ? payment.user.name : '',
                        )}</p>
                        <p class="text-xs text-slate-500">${U.esc(payment.user ? payment.user.email : '')}</p>
                      </button></td>
                      <td class="text-sm"><p class="font-medium text-navy-900">Room ${
                        payment.room ? payment.room.room_number : '\u2014'
                      }</p><p class="text-xs text-slate-500">${U.esc(payment.room ? payment.room.title : '')}</p></td>
                      <td class="whitespace-nowrap text-sm">${U.formatMonth(payment.payment_month)}</td>
                      <td class="whitespace-nowrap text-sm font-semibold text-navy-900">${U.formatCurrency(
                        payment.amount,
                      )}</td>
                      <td class="whitespace-nowrap text-sm font-medium text-emerald-700">${U.formatCurrency(
                        payment.paid_amount,
                      )}</td>
                      <td class="whitespace-nowrap text-sm font-semibold text-amber-700">${U.formatCurrency(
                        payment.balance,
                      )}</td>
                      <td class="whitespace-nowrap text-xs">${
                        payment.payment_date ? U.formatDate(payment.payment_date) : '\u2014'
                      }</td>
                      <td class="text-sm">${U.esc(payment.payment_method || '\u2014')}</td>
                      <td>${ui.statusBadge(payment.status)}</td>
                      <td><div class="flex items-center justify-end gap-1">
                        ${
                          payment.balance > 0
                            ? `<button type="button" data-pay-receipt="${payment.id}" class="btn-ghost btn-sm text-emerald-700 hover:bg-emerald-50" title="Record payment">${icon(
                                'circle-dollar-sign',
                                'h-4 w-4',
                              )}</button>`
                            : ''
                        }
                        <button type="button" data-pay-edit="${payment.id}" class="btn-ghost btn-sm text-navy-700" title="Edit payment">${icon(
                          'pencil',
                          'h-4 w-4',
                        )}</button>
                        <button type="button" data-pay-delete="${payment.id}" class="btn-ghost btn-sm text-rose-600 hover:bg-rose-50" title="Delete payment">${icon(
                          'trash-2',
                          'h-4 w-4',
                        )}</button>
                      </div></td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${data.meta ? ui.pagination(data.meta) : ''}`
            : ui.emptyState({
                icon: 'wallet',
                title: 'No payment records',
                description: 'Record a payment or generate monthly bills for your tenants.',
                action: '<button type="button" data-pay-generate class="btn-teal btn-sm">Generate monthly bills</button>',
              })
        }
      </div>
      ${formModal}
      ${receiptModal}
      ${generateModal}
      ${tenantProfileModal(current.detailId)}
    </div>`;
  }

  function mountPayments(root, ctx) {
    const current = state.payments;
    bindSearchDebounce(root, ctx, current);
    bindAdminPagination(root, ctx, current);

    function findPayment(id) {
      return window.BH.api.payments.adminList({ per_page: 50 }).data.find((payment) => payment.id === Number(id)) || null;
    }

    function loadTenantReservations(tenantId) {
      if (!tenantId) {
        current.tenantReservations = [];
        return;
      }
      try {
        const result = window.BH.api.tenants.get(tenantId);
        current.tenantReservations = (result.tenant.reservations || []).filter((reservation) =>
          ['approved', 'completed'].includes(reservation.status),
        );
      } catch (error) {
        current.tenantReservations = [];
      }
    }

    root.querySelectorAll('[data-pay-create]').forEach((button) => {
      button.addEventListener('click', () => {
        current.editing = null;
        current.form = Object.assign({}, emptyPaymentForm);
        current.tenantReservations = [];
        current.errors = {};
        current.formOpen = true;
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-pay-generate]').forEach((button) => {
      button.addEventListener('click', () => {
        current.generateOpen = true;
        ctx.rerender();
      });
    });
    const monthFilter = root.querySelector('[data-pay-month]');
    if (monthFilter) {
      monthFilter.addEventListener('change', () => {
        current.month = monthFilter.value;
        current.page = 1;
        ctx.rerender();
      });
    }
    const statusFilter = root.querySelector('[data-pay-status]');
    if (statusFilter) {
      statusFilter.addEventListener('change', () => {
        current.status = statusFilter.value;
        current.page = 1;
        ctx.rerender();
      });
    }
    root.querySelectorAll('[data-pay-tenant]').forEach((button) => {
      button.addEventListener('click', () => {
        current.detailId = Number(button.getAttribute('data-pay-tenant'));
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-pay-edit]').forEach((button) => {
      button.addEventListener('click', () => {
        const payment = findPayment(button.getAttribute('data-pay-edit'));
        if (!payment) return;
        const monthValue = String(payment.payment_month || '').slice(0, 7);
        current.editing = payment;
        current.form = {
          user_id: String(payment.user_id),
          room_id: String(payment.room_id),
          reservation_id: payment.reservation_id ? String(payment.reservation_id) : '',
          amount: String(payment.amount),
          payment_month: monthValue,
          payment_date: U.dateInMonth(monthValue, payment.payment_date || ''),
          payment_method: payment.payment_method || '',
          reference_number: payment.reference_number || '',
          status: payment.billing_status,
          notes: payment.notes || '',
        };
        loadTenantReservations(payment.user_id);
        current.errors = {};
        current.formOpen = true;
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-pay-receipt]').forEach((button) => {
      button.addEventListener('click', () => {
        const payment = findPayment(button.getAttribute('data-pay-receipt'));
        if (!payment) return;
        current.receiptTarget = payment;
        current.errors = {};
        current.receiptForm = {
          amount: String(payment.balance),
          payment_date: U.dateInMonth(String(payment.payment_month).slice(0, 7), U.todayISO()),
          payment_method: 'Cash',
          reference_number: '',
          notes: '',
        };
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-pay-delete]').forEach((button) => {
      button.addEventListener('click', async () => {
        const payment = findPayment(button.getAttribute('data-pay-delete'));
        if (!payment) return;
        const confirmed = await ui.confirmDialog({
          title: 'Delete payment record',
          message: `Delete the ${U.formatMonth(payment.payment_month)} payment record for ${
            payment.user ? payment.user.name : ''
          }? This cannot be undone.`,
          confirmLabel: 'Delete record',
        });
        if (!confirmed) return;
        try {
          const result = window.BH.api.payments.remove(payment.id);
          ui.toast.success(result.message);
          ctx.rerender();
        } catch (error) {
          ui.toast.error(ui.errorMessage(error));
        }
      });
    });

    if (current.formOpen) {
      const form = root.querySelector('[data-payment-form]');
      if (form) {
        form.addEventListener('input', (event) => {
          const field = event.target.getAttribute('data-pay-field');
          if (field) current.form[field] = event.target.value;
        });
        form.addEventListener('change', (event) => {
          const field = event.target.getAttribute('data-pay-field');
          if (!field) return;
          current.form[field] = event.target.value;
          if (field === 'user_id') {
            current.form.room_id = '';
            current.form.reservation_id = '';
            current.form.amount = '';
            loadTenantReservations(current.form.user_id);
            if (current.tenantReservations.length === 1) {
              const reservation = current.tenantReservations[0];
              current.form.room_id = String(reservation.room_id || (reservation.room ? reservation.room.id : ''));
              current.form.reservation_id = String(reservation.id);
              current.form.amount = String(reservation.room ? reservation.room.monthly_price : current.form.amount);
            }
            ctx.rerender();
          } else if (field === 'room_id') {
            const room = window.BH.api.payments.roomOptions().find((row) => String(row.id) === event.target.value);
            if (room) current.form.amount = String(room.monthly_price);
            ctx.rerender();
          } else if (field === 'reservation_id') {
            const reservation = current.tenantReservations.find((row) => String(row.id) === event.target.value);
            if (reservation) {
              current.form.room_id = String(reservation.room_id || (reservation.room ? reservation.room.id : ''));
              current.form.amount = String(reservation.room ? reservation.room.monthly_price : current.form.amount);
            } else {
              current.form.reservation_id = '';
            }
            ctx.rerender();
          } else if (field === 'payment_month') {
            current.form.payment_date = U.dateInMonth(current.form.payment_month, current.form.payment_date);
            ctx.rerender();
          }
        });
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          current.errors = {};
          try {
            const payload = Object.assign({}, current.form, {
              user_id: Number(current.form.user_id),
              room_id: Number(current.form.room_id),
              reservation_id: current.form.reservation_id ? Number(current.form.reservation_id) : null,
              amount: Number(current.form.amount),
              payment_date: current.form.payment_date || null,
              payment_method: current.form.payment_method || null,
              reference_number: current.form.reference_number || null,
              notes: current.form.notes || null,
            });
            const result = current.editing
              ? window.BH.api.payments.update(current.editing.id, payload)
              : window.BH.api.payments.create(payload);
            ui.toast.success(result.message);
            current.formOpen = false;
            current.editing = null;
            ctx.rerender();
          } catch (error) {
            current.errors = error.errors || {};
            ui.toast.error(ui.errorMessage(error));
            ctx.rerender();
          }
        });
      }
      ui.bindModal(
        root,
        () => {
          current.formOpen = false;
          current.editing = null;
          ctx.rerender();
        },
        ctx,
      );
    }

    if (current.receiptTarget) {
      const form = root.querySelector('[data-receipt-form]');
      if (form) {
        form.addEventListener('input', (event) => {
          const field = event.target.getAttribute('data-receipt-field');
          if (field) current.receiptForm[field] = event.target.value;
        });
        form.addEventListener('change', (event) => {
          const field = event.target.getAttribute('data-receipt-field');
          if (field) current.receiptForm[field] = event.target.value;
        });
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          current.errors = {};
          try {
            const result = window.BH.api.payments.recordTransaction(current.receiptTarget.id, {
              amount: Number(current.receiptForm.amount),
              payment_date: current.receiptForm.payment_date || null,
              payment_method: current.receiptForm.payment_method || null,
              reference_number: current.receiptForm.reference_number || null,
              notes: current.receiptForm.notes || null,
            });
            ui.toast.success(result.message);
            current.receiptTarget = null;
            ctx.rerender();
          } catch (error) {
            current.errors = error.errors || {};
            ui.toast.error(ui.errorMessage(error));
            ctx.rerender();
          }
        });
      }
      ui.bindModal(
        root,
        () => {
          current.receiptTarget = null;
          ctx.rerender();
        },
        ctx,
      );
    }

    if (current.generateOpen) {
      const monthInput = root.querySelector('[data-generate-month]');
      if (monthInput) {
        monthInput.addEventListener('change', () => {
          current.generateMonth = monthInput.value;
        });
      }
      const submit = root.querySelector('[data-generate-submit]');
      if (submit) {
        submit.addEventListener('click', () => {
          try {
            const result = window.BH.api.payments.generate(current.generateMonth);
            ui.toast.success(result.message);
            current.generateOpen = false;
            ctx.rerender();
          } catch (error) {
            ui.toast.error(ui.errorMessage(error));
          }
        });
      }
      ui.bindModal(
        root,
        () => {
          current.generateOpen = false;
          ctx.rerender();
        },
        ctx,
      );
    }

    if (current.detailId) {
      ui.bindModal(
        root,
        () => {
          current.detailId = null;
          ctx.rerender();
        },
        ctx,
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Reports
  // ---------------------------------------------------------------------------
  const reportTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'payments', label: 'Payments' },
    { id: 'unpaid', label: 'Unpaid & Overdue' },
    { id: 'reservations', label: 'Reservations' },
    { id: 'rooms', label: 'Room Occupancy' },
    { id: 'tenants', label: 'Tenants' },
  ];

  function exportReport(data, current) {
    switch (current.tab) {
      case 'payments':
        U.downloadCSV(
          `payments-${current.rangeStart}-to-${current.rangeEnd}.csv`,
          ['Tenant', 'Room', 'Payment Month', 'Amount', 'Payment Date', 'Method', 'Reference', 'Status'],
          data.payments.map((payment) => [
            payment.user ? payment.user.name : '',
            payment.room ? payment.room.room_number : '',
            payment.payment_month,
            payment.amount,
            payment.payment_date,
            payment.payment_method,
            payment.reference_number,
            payment.status,
          ]),
        );
        break;
      case 'unpaid':
        U.downloadCSV(
          'unpaid-overdue-payments.csv',
          ['Tenant', 'Room', 'Payment Month', 'Amount', 'Status'],
          data.unpaid_payments.map((payment) => [
            payment.user ? payment.user.name : '',
            payment.room ? payment.room.room_number : '',
            payment.payment_month,
            payment.amount,
            payment.status,
          ]),
        );
        break;
      case 'reservations':
        U.downloadCSV(
          `reservations-${current.rangeStart}-to-${current.rangeEnd}.csv`,
          ['Tenant', 'Room', 'Move-in', 'Move-out', 'Duration (months)', 'Status', 'Submitted'],
          data.reservations.map((reservation) => [
            reservation.user ? reservation.user.name : '',
            reservation.room ? reservation.room.room_number : '',
            reservation.move_in_date,
            reservation.move_out_date,
            reservation.rental_duration,
            reservation.status,
            reservation.created_at,
          ]),
        );
        break;
      case 'rooms':
        U.downloadCSV(
          'room-occupancy-report.csv',
          ['Room Number', 'Title', 'Type', 'Capacity', 'Monthly Price', 'Status'],
          data.rooms.map((room) => [room.room_number, room.title, room.room_type, room.capacity, room.monthly_price, room.status]),
        );
        break;
      case 'tenants':
        U.downloadCSV(
          `new-tenants-${current.rangeStart}-to-${current.rangeEnd}.csv`,
          ['Name', 'Email', 'Phone', 'Registered'],
          data.new_tenants.map((tenant) => [tenant.name, tenant.email, tenant.phone, tenant.created_at]),
        );
        break;
      default:
        U.downloadCSV(
          `income-report-${current.rangeStart}-to-${current.rangeEnd}.csv`,
          ['Month', 'Income'],
          data.income_by_month.map((item) => [item.month, item.total]),
        );
    }
  }

  function renderReports() {
    const current = state.reports;
    let data = null;
    let error = '';
    try {
      data = window.BH.api.report({ start_date: current.rangeStart, end_date: current.rangeEnd });
    } catch (reportError) {
      error = ui.errorMessage(reportError);
    }
    current.error = error;

    let body = '';
    if (!data) {
      body = ui.emptyState({ title: 'No report data', description: error || 'Adjust the date range and try again.' });
    } else {
      let tabBody = '';
      if (current.tab === 'overview') {
        tabBody = `<div class="space-y-5">
          <div class="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <div class="card p-5"><h2 class="section-title">Monthly rental income</h2><p class="mb-4 text-xs text-slate-500">Paid payments within the selected range</p>${ui.lineChart(
              data.income_by_month,
            )}</div>
            <div class="card p-5"><h2 class="section-title">Current occupancy</h2><p class="mb-4 text-xs text-slate-500">Live room statuses</p>${ui.donutChart(
              data.occupancy.map((item) => ({
                label: U.titleCase(item.status),
                value: item.total,
                color: occupancyColors[item.status] || '#b3a089',
              })),
              'Rooms',
            )}</div>
          </div>
          <div class="grid gap-3 sm:grid-cols-3">
            <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total tenants</p><p class="mt-1 text-2xl font-bold text-navy-900">${
              data.summary.total_tenants
            }</p><p class="mt-1 text-xs text-slate-500">${data.summary.new_tenants} new in this period</p></div>
            <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total rooms</p><p class="mt-1 text-2xl font-bold text-navy-900">${
              data.summary.total_rooms
            }</p><p class="mt-1 text-xs text-slate-500">${
              (data.occupancy.find((item) => item.status === 'available') || {}).total || 0
            } currently available</p></div>
            <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Reservation status</p><div class="mt-2 flex flex-wrap gap-1.5">${
              Object.keys(data.summary.reservations_by_status || {}).length
                ? Object.keys(data.summary.reservations_by_status)
                    .map(
                      (status) =>
                        `<span class="badge bg-slate-100 text-slate-600">${U.titleCase(status)}: ${
                          data.summary.reservations_by_status[status]
                        }</span>`,
                    )
                    .join('')
                : '<span class="text-xs text-slate-500">No reservations in this period.</span>'
            }</div></div>
          </div>
        </div>`;
      } else if (current.tab === 'payments') {
        tabBody = `<div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 class="text-base font-semibold text-navy-900">Payment history report</h2><p class="text-xs text-slate-500">${
            data.payments.length
          } record(s) in range</p></div></div>
          ${
            data.payments.length
              ? `<div class="table-wrap rounded-none border-0"><table class="table"><thead><tr><th>Tenant</th><th>Room</th><th>Month</th><th>Amount</th><th>Payment date</th><th>Method</th><th>Status</th></tr></thead><tbody>${data.payments
                  .map(
                    (payment) => `<tr><td class="text-sm font-medium text-navy-900">${U.esc(
                      payment.user ? payment.user.name : '',
                    )}</td><td class="text-sm">${
                      payment.room ? payment.room.room_number : '\u2014'
                    }</td><td class="whitespace-nowrap text-sm">${U.formatMonth(
                      payment.payment_month,
                    )}</td><td class="whitespace-nowrap text-sm font-semibold">${U.formatCurrency(
                      payment.amount,
                    )}</td><td class="whitespace-nowrap text-xs">${
                      payment.payment_date ? U.formatDate(payment.payment_date) : '\u2014'
                    }</td><td class="text-sm">${U.esc(payment.payment_method || '\u2014')}</td><td>${ui.statusBadge(
                      payment.status,
                    )}</td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : ui.emptyState({ icon: 'wallet', title: 'No payments in this period' })
          }
        </div>`;
      } else if (current.tab === 'unpaid') {
        tabBody = `<div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 class="text-base font-semibold text-navy-900">Unpaid and overdue payments</h2><p class="text-xs text-slate-500">Outstanding balance: ${U.formatCurrency(
            data.summary.outstanding_total,
          )}</p></div></div>
          ${
            data.unpaid_payments.length
              ? `<div class="table-wrap rounded-none border-0"><table class="table"><thead><tr><th>Tenant</th><th>Room</th><th>Month</th><th>Amount</th><th>Status</th></tr></thead><tbody>${data.unpaid_payments
                  .map(
                    (payment) => `<tr><td class="text-sm font-medium text-navy-900">${U.esc(
                      payment.user ? payment.user.name : '',
                    )}</td><td class="text-sm">${
                      payment.room ? payment.room.room_number : '\u2014'
                    }</td><td class="whitespace-nowrap text-sm">${U.formatMonth(
                      payment.payment_month,
                    )}</td><td class="whitespace-nowrap text-sm font-semibold">${U.formatCurrency(
                      payment.amount,
                    )}</td><td>${ui.statusBadge(payment.status)}</td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : ui.emptyState({
                  icon: 'wallet',
                  title: 'No outstanding payments',
                  description: 'All rent records are settled.',
                })
          }
        </div>`;
      } else if (current.tab === 'reservations') {
        tabBody = `<div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 class="text-base font-semibold text-navy-900">Reservation report</h2><p class="text-xs text-slate-500">${
            data.reservations.length
          } reservation(s) in range</p></div></div>
          ${
            data.reservations.length
              ? `<div class="table-wrap rounded-none border-0"><table class="table"><thead><tr><th>Tenant</th><th>Room</th><th>Move-in</th><th>Move-out</th><th>Duration</th><th>Status</th></tr></thead><tbody>${data.reservations
                  .map(
                    (reservation) => `<tr><td class="text-sm font-medium text-navy-900">${U.esc(
                      reservation.user ? reservation.user.name : '',
                    )}</td><td class="text-sm">${
                      reservation.room ? reservation.room.room_number : '\u2014'
                    }</td><td class="whitespace-nowrap text-sm">${U.formatDate(
                      reservation.move_in_date,
                    )}</td><td class="whitespace-nowrap text-sm">${U.formatDate(
                      reservation.move_out_date,
                    )}</td><td class="text-sm">${reservation.rental_duration} mo</td><td>${ui.statusBadge(
                      reservation.status,
                    )}</td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : ui.emptyState({ icon: 'calendar-check-2', title: 'No reservations in this period' })
          }
        </div>`;
      } else if (current.tab === 'rooms') {
        tabBody = `<div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 class="text-base font-semibold text-navy-900">Room occupancy report</h2><p class="text-xs text-slate-500">Current status of all rooms</p></div></div>
          <div class="table-wrap rounded-none border-0"><table class="table"><thead><tr><th>Room</th><th>Title</th><th>Type</th><th>Capacity</th><th>Monthly price</th><th>Status</th></tr></thead><tbody>${data.rooms
            .map(
              (room) => `<tr><td class="text-sm font-semibold text-navy-900">${U.esc(
                room.room_number,
              )}</td><td class="text-sm">${U.esc(room.title)}</td><td class="text-sm">${U.esc(
                room.room_type,
              )}</td><td class="text-sm">${room.capacity}</td><td class="whitespace-nowrap text-sm">${U.formatCurrency(
                room.monthly_price,
              )}</td><td>${ui.statusBadge(room.status)}</td></tr>`,
            )
            .join('')}</tbody></table></div>
        </div>`;
      } else {
        tabBody = `<div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 class="text-base font-semibold text-navy-900">Tenant report</h2><p class="text-xs text-slate-500">${
            data.summary.new_tenants
          } new tenant(s) \u00b7 ${data.summary.total_tenants} total tenant account(s)</p></div></div>
          ${
            data.new_tenants.length
              ? `<div class="table-wrap rounded-none border-0"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Registered</th></tr></thead><tbody>${data.new_tenants
                  .map(
                    (tenant) => `<tr><td class="text-sm font-medium text-navy-900">${U.esc(
                      tenant.name,
                    )}</td><td class="text-sm">${U.esc(tenant.email)}</td><td class="text-sm">${U.esc(
                      tenant.phone || '\u2014',
                    )}</td><td class="whitespace-nowrap text-xs">${U.formatDate(tenant.created_at)}</td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : ui.emptyState({ icon: 'users', title: 'No new tenants in this period' })
          }
        </div>`;
      }

      body = `<div class="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        ${[
          { label: 'Paid income', value: U.formatCurrency(data.summary.paid_total), icon: 'wallet', tone: 'emerald' },
          {
            label: 'Outstanding',
            value: U.formatCurrency(data.summary.outstanding_total),
            icon: 'wallet',
            tone: 'amber',
          },
          { label: 'Overdue', value: U.formatCurrency(data.summary.overdue_total), icon: 'wallet', tone: 'rose' },
          { label: 'Reservations', value: data.summary.reservations_total, icon: 'calendar-check-2', tone: 'navy' },
        ]
          .map((card) => ui.statCard(card))
          .join('')}
      </div>
      <div class="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        ${reportTabs
          .map(
            (item) =>
              `<button type="button" data-report-tab="${item.id}" class="whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                current.tab === item.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }">${U.esc(item.label)}</button>`,
          )
          .join('')}
      </div>
      ${tabBody}
      <div class="mt-4 flex items-center gap-2 text-xs text-slate-400">${icon(
        'building-2',
        'h-3.5 w-3.5',
      )}All figures are calculated directly from the saved sample data.</div>`;
    }

    return `<div>
      ${ui.pageHeader({
        title: 'Reports',
        subtitle: 'Analyze occupancy, income, reservations, and payment status.',
        actions:
          '<button type="button" data-report-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') +
          'Refresh</button><button type="button" data-report-export class="btn-primary btn-sm">' +
          icon('download', 'h-4 w-4') +
          'Export CSV</button>',
      })}

      <form data-report-form class="card mb-5 p-4">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div class="flex-1"><label for="start_date" class="label">Start date</label><input id="start_date" type="date" value="${U.attr(
            current.startDate,
          )}" data-report-start class="input"/></div>
          <div class="flex-1"><label for="end_date" class="label">End date</label><input id="end_date" type="date" value="${U.attr(
            current.endDate,
          )}" data-report-end class="input"/></div>
          <button type="submit" class="btn-teal sm:w-auto">${icon('bar-chart-3', 'h-4 w-4')}Apply filters</button>
        </div>
        ${
          data
            ? `<p class="mt-3 text-xs text-slate-500">Showing records from ${U.formatDate(
                data.range.start_date,
              )} to ${U.formatDate(data.range.end_date)}.</p>`
            : ''
        }
      </form>
      ${body}
    </div>`;
  }

  function mountReports(root, ctx) {
    const current = state.reports;
    const form = root.querySelector('[data-report-form]');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.rangeStart = current.startDate;
        current.rangeEnd = current.endDate;
        ctx.rerender();
      });
      form.addEventListener('input', (event) => {
        if (event.target.hasAttribute('data-report-start')) current.startDate = event.target.value;
        if (event.target.hasAttribute('data-report-end')) current.endDate = event.target.value;
      });
    }
    root.querySelectorAll('[data-report-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        current.tab = button.getAttribute('data-report-tab');
        ctx.rerender();
      });
    });
    root.querySelectorAll('[data-report-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
    const exportButton = root.querySelector('[data-report-export]');
    if (exportButton) {
      exportButton.addEventListener('click', () => {
        try {
          const data = window.BH.api.report({ start_date: current.rangeStart, end_date: current.rangeEnd });
          exportReport(data, current);
        } catch (error) {
          ui.toast.error(ui.errorMessage(error));
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  function renderSettings(ctx) {
    const current = state.settings;
    if (!current.initialized) {
      current.initialized = true;
      current.form = Object.assign({}, window.BH.api.settings.admin().settings);
    }
    const form = current.form;

    return `<div>
      ${ui.pageHeader({
        title: 'Settings',
        subtitle: 'Manage boarding house information and administrator security.',
      })}

      <div class="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <form data-settings-form class="card p-6">
          <div class="mb-5 flex items-center gap-2.5">
            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">${icon(
              'building-2',
              'h-5 w-5',
            )}</div>
            <div><h2 class="text-base font-semibold text-navy-900">Boarding house information</h2><p class="text-xs text-slate-500">This information appears on the public website and tenant pages.</p></div>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label for="boarding_house_name" class="label">Boarding house name</label><input id="boarding_house_name" required value="${U.attr(
              form.boarding_house_name,
            )}" data-setting-field="boarding_house_name" class="input"/>${err(current.errors.boarding_house_name)}</div>
            <div><label for="tagline" class="label">Tagline</label><input id="tagline" value="${U.attr(
              form.tagline || '',
            )}" data-setting-field="tagline" class="input" placeholder="Comfortable living, right where you need it."/></div>
          </div>
          <div class="mt-4"><label for="address" class="label">Address</label><input id="address" value="${U.attr(
            form.address || '',
          )}" data-setting-field="address" class="input"/></div>
          <div class="mt-4 grid gap-4 sm:grid-cols-3">
            <div><label for="contact_email" class="label">Contact email</label><input id="contact_email" type="email" value="${U.attr(
              form.contact_email || '',
            )}" data-setting-field="contact_email" class="input"/>${err(current.errors.contact_email)}</div>
            <div><label for="contact_phone" class="label">Contact phone</label><input id="contact_phone" value="${U.attr(
              form.contact_phone || '',
            )}" data-setting-field="contact_phone" class="input"/></div>
            <div><label for="currency" class="label">Currency</label><input id="currency" required maxlength="10" value="${U.attr(
              form.currency || '',
            )}" data-setting-field="currency" class="input" placeholder="PHP"/></div>
          </div>
          <div class="mt-4"><label for="description" class="label">Description</label><textarea id="description" rows="4" data-setting-field="description" class="input" placeholder="Describe your boarding house for prospective tenants.">${U.esc(
            form.description || '',
          )}</textarea></div>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label for="default_due_day" class="label">Rent due day</label><input id="default_due_day" type="number" min="1" max="28" value="${U.attr(
              form.default_due_day || '',
            )}" data-setting-field="default_due_day" class="input"/>${err(current.errors.default_due_day)}</div>
            <div><label for="late_fee_note" class="label">Payment reminder note</label><input id="late_fee_note" value="${U.attr(
              form.late_fee_note || '',
            )}" data-setting-field="late_fee_note" class="input" placeholder="Rent is due on the 5th of every month."/></div>
          </div>
          <div class="mt-6 flex justify-end border-t border-slate-100 pt-5"><button type="submit" class="btn-teal">${icon(
            'save',
            'h-4 w-4',
          )}Save settings</button></div>
        </form>

        <div class="space-y-6">
          <div class="card p-6">
            <div class="mb-4 flex items-center gap-2.5">${icon('shield-check', 'h-5 w-5 text-teal-600')}<h2 class="text-base font-semibold text-navy-900">Administrator account</h2></div>
            <div class="flex items-center gap-3 rounded-xl bg-slate-50 p-4">${ui.avatar(ctx.user.name)}<div class="min-w-0">
              <p class="truncate text-sm font-semibold text-navy-900">${U.esc(ctx.user.name)}</p>
              <p class="truncate text-xs text-slate-500">${U.esc(ctx.user.email)}</p>
              <span class="badge mt-1 bg-teal-50 text-teal-700">Administrator</span>
            </div></div>
          </div>

          <form data-admin-password-form class="card p-6">
            <div class="mb-4 flex items-center gap-2.5">${icon('key-round', 'h-5 w-5 text-navy-600')}<div>
              <h2 class="text-base font-semibold text-navy-900">Change password</h2><p class="text-xs text-slate-500">Protect your administrator account.</p>
            </div></div>
            <div class="space-y-4">
              <div><label for="current_password" class="label">Current password</label><input id="current_password" type="password" required autocomplete="current-password" value="${U.attr(
                current.passwords.current_password,
              )}" data-admin-pass="current_password" class="input"/>${err(current.passwordErrors.current_password)}</div>
              <div><label for="new_password" class="label">New password</label><input id="new_password" type="password" required minlength="8" autocomplete="new-password" value="${U.attr(
                current.passwords.password,
              )}" data-admin-pass="password" class="input"/>${err(current.passwordErrors.password)}</div>
              <div><label for="password_confirmation" class="label">Confirm new password</label><input id="password_confirmation" type="password" required autocomplete="new-password" value="${U.attr(
                current.passwords.password_confirmation,
              )}" data-admin-pass="password_confirmation" class="input"/></div>
              <button type="submit" class="btn-primary w-full">Update password</button>
            </div>
          </form>
        </div>
      </div>
    </div>`;
  }

  function mountSettings(root, ctx) {
    const current = state.settings;
    const form = root.querySelector('[data-settings-form]');
    if (form) {
      form.addEventListener('input', (event) => {
        const field = event.target.getAttribute('data-setting-field');
        if (field) current.form[field] = event.target.value;
      });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.errors = {};
        try {
          const result = window.BH.api.settings.update(current.form);
          ui.toast.success(result.message);
          ctx.rerender();
        } catch (error) {
          current.errors = error.errors || {};
          ui.toast.error(ui.errorMessage(error));
          ctx.rerender();
        }
      });
    }
    const passwordForm = root.querySelector('[data-admin-password-form]');
    if (passwordForm) {
      passwordForm.addEventListener('input', (event) => {
        const field = event.target.getAttribute('data-admin-pass');
        if (field) current.passwords[field] = event.target.value;
      });
      passwordForm.addEventListener('submit', (event) => {
        event.preventDefault();
        current.passwordErrors = {};
        try {
          const result = window.BH.api.auth.changePassword(current.passwords);
          ui.toast.success(result.message);
          current.passwords = { current_password: '', password: '', password_confirmation: '' };
          ctx.rerender();
        } catch (error) {
          current.passwordErrors = error.errors || {};
          ui.toast.error(ui.errorMessage(error));
          ctx.rerender();
        }
      });
    }
  }

  window.BH.pages.admin = {
    dashboard: { render: renderDashboard, mount: mountAdminDashboard },
    rooms: { render: renderRooms, mount: mountRooms },
    reservations: { render: renderReservations, mount: mountReservations },
    tenants: { render: renderTenants, mount: mountTenants },
    payments: { render: renderPayments, mount: mountPayments },
    reports: { render: renderReports, mount: mountReports },
    settings: { render: renderSettings, mount: mountSettings },
  };
})();
