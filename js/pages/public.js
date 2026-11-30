(function () {
  'use strict';

  window.BH = window.BH || {};
  window.BH.pages = window.BH.pages || {};

  const U = window.BH.utils;
  const ui = window.BH.ui;
  const icon = window.BH.icon;

  const initialFilters = {
    search: '',
    room_type: '',
    min_price: '',
    max_price: '',
    capacity: '',
    status: 'available',
    move_in_date: '',
    rental_duration: '',
  };

  const state = {
    home: { error: '' },
    rooms: {
      filters: Object.assign({}, initialFilters),
      applied: Object.assign({}, initialFilters),
      page: 1,
      roomTypes: [],
      error: '',
    },
    detail: {
      id: null,
      selectedImage: null,
      check: { move_in_date: '', rental_duration: '12' },
      availability: null,
      selectedBedId: '',
    },
    reserve: {
      id: null,
      form: null,
      bedInfo: null,
      bedId: '',
      deckPreference: 'any',
      errors: {},
      error: '',
    },
  };

  function fieldError(list) {
    return list && list.length ? ui.fieldError(list[0]) : '';
  }

  // ---------------------------------------------------------------------------
  // Home
  // ---------------------------------------------------------------------------
  function renderHome(ctx) {
    const user = ctx.user;
    const isTenant = user && user.role === 'tenant';
    const settings = ctx.settings || {};
    let rooms = [];
    let reservations = [];
    let error = '';

    try {
      rooms = window.BH.api.rooms.list({ per_page: 50 }).data;
      if (isTenant) {
        reservations = window.BH.api.reservations.mine({ per_page: 3 }).data;
      }
    } catch (err) {
      error = ui.errorMessage(err);
    }
    state.home.error = error;

    const availableRooms = rooms.filter((room) => room.status === 'available');
    const featured = availableRooms[0];
    const startingPrice = availableRooms.length
      ? Math.min.apply(null, availableRooms.map((room) => Number(room.monthly_price)))
      : null;
    const roomTypes = new Set(rooms.map((room) => room.room_type)).size;
    const latestReservation = reservations[0];

    const tenantBanner = !isTenant
      ? ''
      : latestReservation
        ? `<section class="page-shell mt-6">
            <div class="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div class="flex items-start gap-4">
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">${icon(
                  'calendar-check-2',
                  'h-5 w-5',
                )}</div>
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="text-sm font-semibold text-navy-900">Your latest reservation</p>
                    ${ui.statusBadge(latestReservation.status)}
                  </div>
                  <p class="mt-1 text-sm text-slate-500">Room ${U.esc(
                    latestReservation.room ? latestReservation.room.room_number : '\u2014',
                  )} \u00b7 ${U.esc(
                    latestReservation.room ? latestReservation.room.title : '',
                  )} \u00b7 ${U.formatDate(latestReservation.move_in_date)} to ${U.formatDate(
                    latestReservation.move_out_date,
                  )}</p>
                  ${
                    latestReservation.status === 'pending'
                      ? '<p class="mt-1 text-xs text-amber-600">Waiting for administrator approval.</p>'
                      : ''
                  }
                  ${
                    latestReservation.status === 'approved'
                      ? '<p class="mt-1 text-xs text-emerald-600">Your reservation has been approved.</p>'
                      : ''
                  }
                </div>
              </div>
              <div class="flex gap-2 sm:shrink-0">
                <a href="#/my-reservations" class="btn-secondary btn-sm">View all</a>
                <a href="#/rooms" class="btn-teal btn-sm">Browse rooms</a>
              </div>
            </div>
          </section>`
        : `<section class="page-shell mt-6">
            <div class="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div class="flex items-start gap-4">
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700">${icon(
                  'key-round',
                  'h-5 w-5',
                )}</div>
                <div>
                  <p class="text-sm font-semibold text-navy-900">You have no reservations yet</p>
                  <p class="mt-1 text-sm text-slate-500">Browse available rooms and submit a reservation request to get started.</p>
                </div>
              </div>
              <a href="#/rooms" class="btn-teal btn-sm sm:shrink-0">Find a room</a>
            </div>
          </section>`;

    const features = [
      {
        icon: 'shield-check',
        title: 'Verified and secure',
        text: 'Every room listing is managed by the administrator and reflects real availability.',
      },
      {
        icon: 'calendar-check-2',
        title: 'Simple reservations',
        text: 'Pick your move-in date and rental duration. Submit a request and track its approval.',
      },
      {
        icon: 'wallet',
        title: 'Transparent payments',
        text: 'View your monthly rent, payment history, and outstanding balances at any time.',
      },
    ];

    const steps = [
      { icon: 'search', step: '01', title: 'Find your room', text: 'Search and filter rooms by price, type, and capacity.' },
      {
        icon: 'calendar-check-2',
        step: '02',
        title: 'Reserve online',
        text: 'Choose your move-in date and send a reservation request.',
      },
      { icon: 'key-round', step: '03', title: 'Move in', text: 'Once approved, coordinate your move-in with the administrator.' },
    ];

    return `<div>
      <section class="page-shell pt-6 sm:pt-10">
        <div class="relative overflow-hidden rounded-3xl bg-navy-900 shadow-[0_30px_70px_-30px_rgba(12,35,27,0.55)] ring-1 ring-white/5">
          <div class="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"></div>
          <div class="absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-navy-500/30 blur-3xl"></div>
          <div class="absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,rgba(255,255,255,0.08),transparent_35%)]"></div>

          <div class="relative grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:p-14">
            <div class="animate-fade-up">
              <span class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-teal-200">
                ${icon('sparkles', 'h-3.5 w-3.5')}
                ${
                  user
                    ? `Welcome back, ${U.esc(user.name.split(' ')[0])}`
                    : 'Comfortable rooms available now'
                }
              </span>

              <h1 class="mt-5 max-w-xl font-display text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl xl:text-[3rem]">
                A comfortable place to <span class="text-teal-400">call home</span>, without the hassle.
              </h1>

              <p class="mt-4 max-w-lg text-sm leading-relaxed text-navy-200 sm:text-base">${U.esc(
                settings.tagline ||
                  'Browse clean, secure, and affordable rooms. Check availability, reserve online, and manage your monthly rent in one place.',
              )}</p>

              <div class="mt-7 flex flex-col gap-2.5 sm:flex-row">
                <a href="#/rooms" class="btn-teal px-5 py-3">Browse available rooms ${icon('arrow-right', 'h-4 w-4')}</a>
                ${
                  isTenant
                    ? '<a href="#/dashboard" class="btn border border-white/20 bg-white/5 px-5 py-3 text-white hover:bg-white/10">My dashboard</a>'
                    : !user
                      ? '<a href="#/register" class="btn border border-white/20 bg-white/5 px-5 py-3 text-white hover:bg-white/10">Create an account</a>'
                      : ''
                }
              </div>

              <div class="mt-8 grid max-w-lg grid-cols-3 gap-3 border-t border-white/10 pt-6">
                <div>
                  <p class="font-display text-xl font-semibold text-white">${availableRooms.length}</p>
                  <p class="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-navy-300">Available rooms</p>
                </div>
                <div>
                  <p class="font-display text-xl font-semibold text-white">${
                    startingPrice === null ? '\u2014' : U.formatCurrency(startingPrice)
                  }</p>
                  <p class="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-navy-300">Starting monthly</p>
                </div>
                <div>
                  <p class="font-display text-xl font-semibold text-white">${roomTypes}</p>
                  <p class="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-navy-300">Room types</p>
                </div>
              </div>
            </div>

            <div class="animate-fade-up relative hidden lg:block">
              <div class="relative overflow-hidden rounded-2xl border border-white/10 bg-navy-800 shadow-2xl">
                <div class="relative h-64 bg-gradient-to-br from-navy-600 via-navy-700 to-navy-950">
                  ${
                    featured && U.storageUrl(featured.primary_image)
                      ? `<img src="${U.attr(U.storageUrl(featured.primary_image))}" alt="${U.attr(
                          featured.title,
                        )}" class="h-full w-full object-cover"/>`
                      : `<div class="flex h-full flex-col items-center justify-center text-navy-300">${icon(
                          'building-2',
                          'h-14 w-14 opacity-50',
                        )}<p class="mt-3 text-xs font-medium uppercase tracking-[0.2em]">Featured room</p></div>`
                  }
                  <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950 to-transparent p-5 pt-16">
                    <div class="flex items-end justify-between gap-3">
                      <div>
                        <p class="text-xs text-navy-200">Room ${U.esc(
                          featured ? featured.room_number : '\u2014',
                        )}</p>
                        <p class="mt-0.5 text-lg font-semibold text-white">${U.esc(
                          featured ? featured.title : 'Your future space',
                        )}</p>
                      </div>
                      ${
                        featured
                          ? `<p class="text-lg font-bold text-teal-300">${U.formatCurrency(
                              featured.monthly_price,
                            )}</p>`
                          : ''
                      }
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-3 bg-white p-4">
                  <div class="flex items-center gap-2.5">
                    <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">${icon(
                      'circle-check',
                      'h-4 w-4',
                    )}</div>
                    <div>
                      <p class="text-xs font-semibold text-navy-900">Move-in ready</p>
                      <p class="text-[11px] text-slate-500">Reserve online in minutes</p>
                    </div>
                  </div>
                  ${featured ? `<a href="#/rooms/${featured.id}" class="btn-primary btn-sm">View room</a>` : ''}
                </div>
              </div>

              <div class="absolute -left-6 top-8 rounded-xl border border-white/10 bg-navy-900/95 px-4 py-3 shadow-xl backdrop-blur">
                <p class="text-[10px] font-semibold uppercase tracking-wider text-navy-300">Reservation</p>
                <div class="mt-1.5 flex items-center gap-2">
                  ${ui.statusBadge('approved')}
                  <span class="text-xs font-medium text-white">Fast approval</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      ${
        error
          ? `<section class="page-shell mt-6"><div class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
              error,
            )}</div></section>`
          : ''
      }

      ${tenantBanner}

      <section class="page-shell mt-10">
        <div class="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-2xl font-bold text-navy-900">Available rooms</h2>
            <p class="mt-1 text-sm text-slate-500">${availableRooms.length} room${
              availableRooms.length === 1 ? '' : 's'
            } ready for reservation.</p>
          </div>
          <a href="#/rooms" class="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800">View all rooms ${icon(
            'arrow-right',
            'h-4 w-4',
          )}</a>
        </div>
        ${
          availableRooms.length === 0
            ? `<div class="card">${ui.emptyState({
                icon: 'building-2',
                title: 'No rooms available right now',
                description:
                  'All rooms are currently occupied, reserved, or under maintenance. Please check back soon.',
                action: '<a href="#/rooms" class="btn-secondary btn-sm">See all rooms</a>',
              })}</div>`
            : `<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">${availableRooms
                .slice(0, 6)
                .map(ui.roomCard)
                .join('')}</div>`
        }
      </section>

      <section class="page-shell mt-12">
        <div class="grid gap-4 sm:grid-cols-3">
          ${features
            .map(
              (item) => `<div class="card p-5">
                <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">${icon(
                  item.icon,
                  'h-5 w-5',
                )}</div>
                <h3 class="mt-4 text-base font-semibold text-navy-900">${U.esc(item.title)}</h3>
                <p class="mt-1.5 text-sm leading-relaxed text-slate-500">${U.esc(item.text)}</p>
              </div>`,
            )
            .join('')}
        </div>
      </section>

      <section class="page-shell mt-12">
        <div class="card p-6 sm:p-8">
          <div class="mb-6 text-center">
            <h2 class="text-2xl font-bold text-navy-900">How it works</h2>
            <p class="mt-1 text-sm text-slate-500">Three simple steps from browsing to moving in.</p>
          </div>
          <div class="grid gap-6 sm:grid-cols-3">
            ${steps
              .map(
                (item, index) => `<div class="relative">
                  <div class="flex items-center gap-3">
                    <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">${icon(
                      item.icon,
                      'h-5 w-5',
                    )}</div>
                    <span class="text-xs font-bold tracking-widest text-slate-300">${item.step}</span>
                  </div>
                  <h3 class="mt-4 text-base font-semibold text-navy-900">${U.esc(item.title)}</h3>
                  <p class="mt-1.5 text-sm leading-relaxed text-slate-500">${U.esc(item.text)}</p>
                  ${
                    index < 2
                      ? '<div class="absolute right-0 top-5 hidden h-px w-12 translate-x-1/2 bg-slate-200 sm:block"></div>'
                      : ''
                  }
                </div>`,
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="page-shell mb-14 mt-12">
        <div class="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-10 text-center sm:px-12">
          <div class="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl"></div>
          <div class="relative">
            <h2 class="text-2xl font-bold text-white sm:text-3xl">Ready to find your next home?</h2>
            <p class="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-navy-200">
              Create your free tenant account, browse rooms, and reserve the space that fits you best.
            </p>
            <div class="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <a href="#${user ? '/rooms' : '/register'}" class="btn-teal px-5 py-3">${
                user ? 'Browse rooms' : 'Get started free'
              } ${icon('arrow-right', 'h-4 w-4')}</a>
              ${
                !user
                  ? '<a href="#/login" class="btn border border-white/20 bg-white/5 px-5 py-3 text-white hover:bg-white/10">I already have an account</a>'
                  : ''
              }
            </div>
          </div>
        </div>
      </section>
    </div>`;
  }

  // ---------------------------------------------------------------------------
  // Rooms
  // ---------------------------------------------------------------------------
  function renderRooms(ctx) {
    const current = state.rooms;
    const filters = current.filters;
    const params = Object.assign({}, current.applied, { page: current.page, per_page: 9 });
    Object.keys(params).forEach((key) => {
      if (params[key] === '' || params[key] === null) delete params[key];
    });
    if (params.move_in_date && params.status === 'available') delete params.status;

    let rooms = [];
    let meta = null;
    let error = '';
    try {
      const result = window.BH.api.rooms.list(params);
      rooms = result.data;
      meta = result.meta;
      current.roomTypes = result.room_types || [];
    } catch (err) {
      error = ui.errorMessage(err);
    }
    current.error = error;

    const prices = rooms.map((room) => Number(room.monthly_price));
    const priceRange = prices.length ? { min: Math.min.apply(null, prices), max: Math.max.apply(null, prices) } : null;

    return `<div>
      <section class="bg-navy-900">
        <div class="page-shell py-10 sm:py-12">
          <div class="max-w-2xl">
            <span class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-teal-200">${icon(
              'building-2',
              'h-3.5 w-3.5',
            )}Room directory</span>
            <h1 class="mt-4 text-3xl font-bold text-white sm:text-4xl">Find a room that fits your needs</h1>
            <p class="mt-3 text-sm leading-relaxed text-navy-200 sm:text-base">
              Search by room number, filter by price, room type, and capacity, or check availability for your target move-in date.
            </p>
          </div>
        </div>
      </section>

      <section class="page-shell -mt-6 pb-12">
        <form data-rooms-form class="card p-5">
          <div class="mb-4 flex items-center gap-2">${icon(
            'sliders-horizontal',
            'h-4 w-4 text-teal-600',
          )}<h2 class="text-sm font-semibold text-navy-900">Search and filter</h2></div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div class="lg:col-span-2">
              <label for="search" class="label">Search room</label>
              <div class="relative">
                ${icon('search', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
                <input id="search" name="search" type="search" value="${U.attr(
                  filters.search,
                )}" class="input pl-10" placeholder="Room number or title"/>
              </div>
            </div>
            <div>
              <label for="room_type" class="label">Room type</label>
              <select id="room_type" name="room_type" class="select">
                <option value="">All types</option>
                ${current.roomTypes
                  .map(
                    (type) =>
                      `<option value="${U.attr(type)}" ${
                        filters.room_type === type ? 'selected' : ''
                      }>${U.esc(type)}</option>`,
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label for="capacity" class="label">Capacity</label>
              <select id="capacity" name="capacity" class="select">
                <option value="">Any capacity</option>
                <option value="1" ${filters.capacity === '1' ? 'selected' : ''}>1 person</option>
                <option value="2" ${filters.capacity === '2' ? 'selected' : ''}>2 people</option>
                <option value="3" ${filters.capacity === '3' ? 'selected' : ''}>3+ people</option>
              </select>
            </div>
            <div>
              <label for="min_price" class="label">Min monthly price</label>
              <input id="min_price" name="min_price" type="number" min="0" step="100" value="${U.attr(
                filters.min_price,
              )}" class="input" placeholder="\u20b1 0"/>
            </div>
            <div>
              <label for="max_price" class="label">Max monthly price</label>
              <input id="max_price" name="max_price" type="number" min="0" step="100" value="${U.attr(
                filters.max_price,
              )}" class="input" placeholder="\u20b1 10,000"/>
            </div>
            <div>
              <label for="move_in_date" class="label">Preferred move-in date</label>
              <div class="relative">
                ${icon('calendar-days', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
                <input id="move_in_date" name="move_in_date" type="date" min="${U.todayISO()}" value="${U.attr(
                  filters.move_in_date,
                )}" class="input pl-10"/>
              </div>
            </div>
            <div>
              <label for="rental_duration" class="label">Rental duration</label>
              <div class="relative">
                <input id="rental_duration" name="rental_duration" type="text" inputmode="numeric" maxlength="2" value="${U.attr(
                  filters.rental_duration,
                )}" class="input pr-20" placeholder="e.g. 7" ${
                  filters.move_in_date ? '' : 'disabled'
                }/>
                <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">${
                  Number(filters.rental_duration) === 1 ? 'month' : 'months'
                }</span>
              </div>
            </div>
          </div>

          <div class="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-xs text-slate-500">${
              filters.move_in_date
                ? 'Rooms with conflicting approved reservations for your dates are hidden.'
                : 'Availability is synchronized with approved reservations.'
            }</p>
            <div class="flex gap-2">
              <button type="button" data-rooms-reset class="btn-secondary btn-sm">${icon(
                'rotate-ccw',
                'h-3.5 w-3.5',
              )}Reset</button>
              <button type="submit" class="btn-primary btn-sm">${icon(
                'filter',
                'h-3.5 w-3.5',
              )}Apply filters</button>
            </div>
          </div>
        </form>

        ${
          error
            ? `<div class="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
                error,
              )}</div>`
            : ''
        }

        <div class="mb-4 mt-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="text-xl font-bold text-navy-900">Room listings</h2>
            <p class="mt-0.5 text-sm text-slate-500">${meta ? meta.total : 0} room${
              meta && meta.total === 1 ? '' : 's'
            } found${
              priceRange
                ? ` \u00b7 ${U.formatCurrency(priceRange.min)} \u2013 ${U.formatCurrency(priceRange.max)}`
                : ''
            }</p>
          </div>
          <div class="flex items-center gap-2">
            <label for="status" class="text-xs font-medium text-slate-500">Status</label>
            <select id="status" name="status" data-rooms-status class="select w-40 py-2 text-xs">
              <option value="available" ${filters.status === 'available' ? 'selected' : ''}>Available</option>
              <option value="reserved" ${filters.status === 'reserved' ? 'selected' : ''}>Reserved</option>
              <option value="occupied" ${filters.status === 'occupied' ? 'selected' : ''}>Occupied</option>
              <option value="maintenance" ${filters.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
              <option value="" ${filters.status === '' ? 'selected' : ''}>All statuses</option>
            </select>
          </div>
        </div>

        ${
          rooms.length === 0
            ? `<div class="card">${ui.emptyState({
                icon: 'building-2',
                title: 'No rooms match your search',
                description: 'Try adjusting your filters, price range, or move-in date.',
                action: '<button type="button" data-rooms-reset class="btn-secondary btn-sm">Clear filters</button>',
              })}</div>`
            : `<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">${rooms
                .map(ui.roomCard)
                .join('')}</div>
               ${
                 meta
                   ? `<div class="card mt-5 overflow-hidden">${ui.pagination(meta)}</div>`
                   : ''
               }`
        }
      </section>
    </div>`;
  }

  function mountRooms(root, ctx) {
    const current = state.rooms;
    const form = root.querySelector('[data-rooms-form]');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.applied = Object.assign({}, current.filters);
        current.page = 1;
        ctx.rerender();
      });
      form.addEventListener('input', (event) => {
        const name = event.target.name;
        if (!name) return;
        if (name === 'rental_duration') {
          const digits = event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 2);
          current.filters.rental_duration = digits ? String(Math.min(36, Number(digits))) : '';
          event.target.value = current.filters.rental_duration;
          return;
        }
        current.filters[name] = event.target.value;
      });
      form.addEventListener('change', (event) => {
        const name = event.target.name;
        if (!name) return;
        current.filters[name] = event.target.value;
        if (name === 'move_in_date' && event.target.value) {
          const durationInput = form.querySelector('[name="rental_duration"]');
          if (durationInput) durationInput.disabled = false;
        }
      });
    }

    root.querySelectorAll('[data-rooms-reset]').forEach((button) => {
      button.addEventListener('click', () => {
        current.filters = Object.assign({}, initialFilters);
        current.applied = Object.assign({}, initialFilters);
        current.page = 1;
        ctx.rerender();
      });
    });

    const status = root.querySelector('[data-rooms-status]');
    if (status) {
      status.addEventListener('change', () => {
        current.filters.status = status.value;
        current.applied.status = status.value;
        current.page = 1;
        ctx.rerender();
      });
    }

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
  // Room details
  // ---------------------------------------------------------------------------
  function renderRoomDetails(ctx) {
    const id = Number(ctx.params.id);
    const detail = state.detail;
    if (detail.id !== id) {
      detail.id = id;
      detail.selectedImage = null;
      detail.check = { move_in_date: '', rental_duration: '12' };
      detail.availability = null;
      detail.selectedBedId = '';
    }

    let room = null;
    let reservedPeriods = [];
    let error = '';
    try {
      const result = window.BH.api.rooms.get(id);
      room = result.room;
      reservedPeriods = result.reserved_periods || [];
      if (!detail.selectedImage) {
        detail.selectedImage = (room.images && room.images[0] && room.images[0].url) || room.primary_image || null;
      }
    } catch (err) {
      error = ui.errorMessage(err);
    }

    if (!room) {
      return `<div class="page-shell py-16"><div class="card">${ui.emptyState({
        icon: 'building-2',
        title: 'Room not found',
        description: error || 'The room you are looking for does not exist.',
        action: '<a href="#/rooms" class="btn-primary btn-sm">Back to rooms</a>',
      })}</div></div>`;
    }

    const images = room.images || [];
    const isMaintenance = room.status === 'maintenance';
    const check = detail.check;
    const availability = detail.availability;
    const selectedBedId = detail.selectedBedId;

    return `<div class="page-shell py-8">
      <a href="#/rooms" class="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-navy-900">${icon(
        'arrow-left',
        'h-4 w-4',
      )}Back to rooms</a>

      <div class="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div class="card overflow-hidden">
            <div class="relative h-[320px] bg-navy-900 sm:h-[420px]">
              ${
                detail.selectedImage
                  ? `<img src="${U.attr(U.storageUrl(detail.selectedImage))}" alt="${U.attr(
                      `${room.title} - Room ${room.room_number}`,
                    )}" class="h-full w-full object-cover"/>`
                  : `<div class="flex h-full flex-col items-center justify-center bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 text-navy-300">${icon(
                      'building-2',
                      'h-14 w-14 opacity-50',
                    )}<p class="mt-3 text-sm font-medium">No photos uploaded for this room yet</p></div>`
              }
              <div class="absolute left-4 top-4 flex items-center gap-2">
                <span class="rounded-lg bg-navy-950/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">Room ${U.esc(
                  room.room_number,
                )}</span>
                ${ui.statusBadge(room.status)}
              </div>
            </div>
            ${
              images.length > 1
                ? `<div class="flex gap-2 overflow-x-auto p-3">${images
                    .map(
                      (image) => `<button type="button" data-detail-image="${U.attr(
                        image.url,
                      )}" class="h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        detail.selectedImage === image.url
                          ? 'border-teal-500'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }"><img src="${U.attr(
                        U.storageUrl(image.url),
                      )}" alt="" class="h-full w-full object-cover"/></button>`,
                    )
                    .join('')}</div>`
                : ''
            }
          </div>

          <div class="card mt-5 p-6">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-teal-600">${U.esc(
                  room.room_type,
                )} room</p>
                <h1 class="mt-1.5 text-2xl font-bold text-navy-900">${U.esc(room.title)}</h1>
                <p class="mt-1 text-sm text-slate-500">Room ${U.esc(room.room_number)}</p>
              </div>
              <div class="text-left sm:text-right">
                <p class="text-2xl font-bold text-teal-700">${U.formatCurrency(room.monthly_price)}</p>
                <p class="text-xs text-slate-500">per month</p>
              </div>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-3 border-y border-slate-100 py-4 sm:grid-cols-4">
              <div>
                <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Capacity</p>
                <p class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">${icon(
                  'users',
                  'h-4 w-4 text-slate-400',
                )}${room.capacity} ${room.capacity === 1 ? 'person' : 'people'}</p>
              </div>
              <div>
                <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Room type</p>
                <p class="mt-1 text-sm font-semibold text-navy-900">${U.esc(room.room_type)}</p>
              </div>
              <div>
                <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Availability</p>
                <p class="mt-1 text-sm font-semibold capitalize text-navy-900">${U.esc(room.status)}</p>
              </div>
              <div>
                <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Beds</p>
                <p class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">${icon(
                  'bed-double',
                  'h-4 w-4 text-slate-400',
                )}${room.available_beds} of ${room.beds_count} available</p>
              </div>
            </div>

            <div class="mt-5">
              <h2 class="text-base font-semibold text-navy-900">About this room</h2>
              <p class="mt-2 text-sm leading-relaxed text-slate-600">${U.esc(
                room.description || 'No description has been provided for this room yet.',
              )}</p>
            </div>

            <div class="mt-6">
              <h2 class="text-base font-semibold text-navy-900">Beds in this room</h2>
              ${
                room.beds && room.beds.length
                  ? `<div class="mt-3 space-y-2">${room.beds
                      .map((bed) => {
                        const selected = String(selectedBedId) === String(bed.id);
                        const disabled = bed.status === 'maintenance';
                        return `<button type="button" data-detail-bed="${bed.id}" ${
                          disabled ? 'disabled' : ''
                        } class="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                          disabled
                            ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                            : selected
                              ? 'border-teal-500 bg-teal-50/60 ring-1 ring-teal-500'
                              : 'border-slate-200 hover:border-teal-400 hover:bg-teal-50/30'
                        }">
                          <span class="flex min-w-0 items-center gap-2 text-sm font-medium text-navy-900">${icon(
                            'bed-double',
                            `h-4 w-4 shrink-0 ${selected ? 'text-teal-600' : 'text-slate-400'}`,
                          )}<span class="truncate">${U.esc(U.deckLabel(bed.deck))} <span class="font-normal text-slate-400">\u00b7 ${U.esc(
                            bed.label,
                          )}</span></span></span>
                          <span class="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            bed.status === 'available'
                              ? 'bg-emerald-50 text-emerald-700'
                              : bed.status === 'maintenance'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-amber-50 text-amber-700'
                          }">${selected ? 'selected' : U.esc(bed.status)}</span>
                        </button>`;
                      })
                      .join('')}</div>`
                  : '<p class="mt-2 text-sm text-slate-500">Bed details are not available for this room.</p>'
              }
              <p class="mt-2 text-xs text-slate-500">Tap a bed to choose your preferred deck. Final availability is checked for your dates when you reserve.</p>
            </div>

            <div class="mt-6">
              <h2 class="text-base font-semibold text-navy-900">Amenities</h2>
              ${
                room.amenities && room.amenities.length
                  ? `<div class="mt-3 grid gap-2 sm:grid-cols-2">${room.amenities
                      .map(
                        (amenity) => `<div class="flex items-center gap-2 text-sm text-slate-600"><span class="flex h-5 w-5 items-center justify-center rounded-full bg-teal-50 text-teal-700">${icon(
                          'check',
                          'h-3 w-3',
                        )}</span>${U.esc(amenity)}</div>`,
                      )
                      .join('')}</div>`
                  : '<p class="mt-2 text-sm text-slate-500">Amenities have not been listed yet.</p>'
              }
            </div>

            ${
              reservedPeriods.length
                ? `<div class="mt-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                    <p class="flex items-center gap-2 text-sm font-semibold text-amber-800">${icon(
                      'clock-3',
                      'h-4 w-4',
                    )}Already reserved periods</p>
                    <ul class="mt-2 space-y-1 text-sm text-amber-800/90">${reservedPeriods
                      .map(
                        (period, index) =>
                          `<li>${U.formatDate(period.move_in_date)} \u2014 ${U.formatDate(
                            period.move_out_date,
                          )}${
                            period.bed
                              ? ` \u00b7 ${U.esc(U.deckLabel(period.bed.deck))} (${U.esc(period.bed.label)})`
                              : ''
                          }</li>`,
                      )
                      .join('')}</ul>
                    <p class="mt-2 text-xs text-amber-700">These beds are taken for the periods shown. Other beds in this room may still be available.</p>
                  </div>`
                : ''
            }
          </div>
        </div>

        <div>
          <div class="card sticky top-24 p-6">
            <div class="flex items-end justify-between">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Monthly rent</p>
                <p class="mt-1 text-3xl font-bold text-navy-900">${U.formatCurrency(room.monthly_price)}</p>
              </div>
              ${ui.statusBadge(room.status)}
            </div>

            ${
              isMaintenance
                ? `<div class="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">${icon(
                    'wrench',
                    'mt-0.5 h-4 w-4 shrink-0',
                  )}This room is under maintenance and is not accepting reservations.</div>`
                : ''
            }

            <form data-detail-check class="mt-5 space-y-3 border-t border-slate-100 pt-5">
              <p class="text-sm font-semibold text-navy-900">Check availability</p>
              <div>
                <label for="move_in_date" class="label">Move-in date</label>
                <input id="move_in_date" name="move_in_date" type="date" min="${U.todayISO()}" required value="${U.attr(
                  check.move_in_date,
                )}" class="input"/>
              </div>
              <div>
                <label for="rental_duration" class="label">Rental duration</label>
                <div class="relative">
                  <input id="rental_duration" name="rental_duration" type="text" required inputmode="numeric" maxlength="2" value="${U.attr(
                    check.rental_duration,
                  )}" class="input pr-20" placeholder="e.g. 7"/>
                  <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">${
                    Number(check.rental_duration) === 1 ? 'month' : 'months'
                  }</span>
                </div>
                <p class="mt-1 text-xs text-slate-400">Type any number of months (1\u201336).</p>
              </div>
              ${
                check.move_in_date
                  ? `<p class="text-xs text-slate-500">Estimated move-out: ${U.formatDate(
                      U.addMonths(check.move_in_date, check.rental_duration),
                    )}</p>`
                  : ''
              }
              <button type="submit" class="btn-secondary w-full">${icon(
                'calendar-days',
                'h-4 w-4',
              )}Check availability</button>

              ${
                availability
                  ? `<div class="rounded-xl border p-3 text-xs ${
                      availability.available
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }">
                      <p class="flex items-center gap-1.5 font-semibold">${icon(
                        availability.available ? 'circle-check' : 'clock-3',
                        'h-3.5 w-3.5',
                      )}${
                        availability.available
                          ? 'Available for the selected dates'
                          : 'Not available for the selected dates'
                      }</p>
                      <p class="mt-1">${U.formatDate(availability.move_in_date)} \u2014 ${U.formatDate(
                        availability.move_out_date,
                      )}</p>
                      <p class="mt-1 font-semibold">${availability.available_beds} of ${
                        availability.beds_count
                      } beds available</p>
                      ${
                        availability.beds && availability.beds.length
                          ? `<div class="mt-2 flex flex-wrap gap-1.5">${availability.beds
                              .map((bed) => {
                                const selected = String(selectedBedId) === String(bed.id);
                                return `<button type="button" data-detail-avail-bed="${bed.id}" ${
                                  bed.available ? '' : 'disabled'
                                } class="rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                                  !bed.available
                                    ? 'cursor-not-allowed bg-rose-100 text-rose-700 opacity-70'
                                    : selected
                                      ? 'bg-teal-600 text-white ring-1 ring-teal-700'
                                      : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                                }">${U.esc(U.deckLabel(bed.deck))}${
                                  selected ? ' \u00b7 selected' : bed.available ? '' : ' \u00b7 taken'
                                }</button>`;
                              })
                              .join('')}</div>`
                          : ''
                      }
                    </div>`
                  : ''
              }
            </form>

            <button type="button" data-detail-reserve ${
              isMaintenance || (ctx.user && ctx.user.role === 'admin') ? 'disabled' : ''
            } class="btn-teal mt-4 w-full py-3">Reserve this room</button>

            <div class="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">${icon(
              'shield-check',
              'mt-0.5 h-4 w-4 shrink-0 text-navy-600',
            )}<p class="text-[11px] leading-relaxed text-slate-500">Reservations are subject to administrator approval. You will be notified once your request has been reviewed.</p></div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function mountRoomDetails(root, ctx) {
    const detail = state.detail;
    const id = Number(ctx.params.id);

    root.querySelectorAll('[data-detail-image]').forEach((button) => {
      button.addEventListener('click', () => {
        detail.selectedImage = button.getAttribute('data-detail-image');
        ctx.rerender();
      });
    });

    root.querySelectorAll('[data-detail-bed]').forEach((button) => {
      button.addEventListener('click', () => {
        detail.selectedBedId = button.getAttribute('data-detail-bed');
        ctx.rerender();
      });
    });

    root.querySelectorAll('[data-detail-avail-bed]').forEach((button) => {
      button.addEventListener('click', () => {
        detail.selectedBedId = button.getAttribute('data-detail-avail-bed');
        ctx.rerender();
      });
    });

    const form = root.querySelector('[data-detail-check]');
    if (form) {
      form.addEventListener('input', (event) => {
        const name = event.target.name;
        if (name === 'rental_duration') {
          const digits = event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 2);
          detail.check.rental_duration = digits ? String(Math.min(36, Number(digits))) : '';
          event.target.value = detail.check.rental_duration;
        } else if (name) {
          detail.check[name] = event.target.value;
        }
      });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        detail.availability = null;
        if (!detail.check.move_in_date) {
          ui.toast.error('Choose a move-in date.');
          return;
        }
        try {
          detail.availability = window.BH.api.rooms.availability(
            id,
            detail.check.move_in_date,
            detail.check.rental_duration,
          );
          const available = (detail.availability.beds || []).filter((bed) => bed.available);
          if (!available.some((bed) => String(bed.id) === String(detail.selectedBedId))) {
            detail.selectedBedId = available[0] ? String(available[0].id) : '';
          }
        } catch (err) {
          ui.toast.error(ui.errorMessage(err));
        }
        ctx.rerender();
      });
    }

    const reserve = root.querySelector('[data-detail-reserve]');
    if (reserve) {
      reserve.addEventListener('click', () => {
        if (!ctx.user) {
          ctx.navigate(`/login?from=${encodeURIComponent(`/reserve/${id}`)}`);
          return;
        }
        if (ctx.user.role !== 'tenant') {
          ui.toast.error('Only tenant accounts can reserve rooms.');
          return;
        }
        const params = {};
        if (detail.availability && detail.availability.available) {
          params.move_in = detail.availability.move_in_date;
          params.duration = detail.check.rental_duration;
        }
        if (detail.selectedBedId) params.bed = detail.selectedBedId;
        const query = U.buildQuery(params);
        ctx.navigate(`/reserve/${id}${query ? `?${query}` : ''}`);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Reserve
  // ---------------------------------------------------------------------------
  function renderReserve(ctx) {
    const id = Number(ctx.params.roomId);
    const reserve = state.reserve;
    if (reserve.id !== id) {
      reserve.id = id;
      reserve.form = {
        contact_number: ctx.user ? ctx.user.phone || '' : '',
        move_in_date: ctx.query.move_in || U.todayISO(),
        rental_duration: ctx.query.duration || '6',
        notes: '',
      };
      reserve.bedId = ctx.query.bed ? String(ctx.query.bed) : '';
      reserve.deckPreference = 'any';
      reserve.bedInfo = null;
      reserve.errors = {};
      reserve.error = '';
    }

    let room = null;
    let error = '';
    try {
      room = window.BH.api.rooms.get(id).room;
    } catch (err) {
      error = ui.errorMessage(err);
    }

    if (!room) {
      return `<div class="page-shell py-16"><div class="card">${ui.emptyState({
        icon: 'building-2',
        title: 'Room unavailable',
        description: error || 'We could not load this room.',
        action: '<a href="#/rooms" class="btn-primary btn-sm">Browse rooms</a>',
      })}</div></div>`;
    }

    const form = reserve.form;
    const duration = Number(form.rental_duration);
    let bedInfo = null;
    if (form.move_in_date && duration >= 1) {
      try {
        bedInfo = window.BH.api.rooms.availability(id, form.move_in_date, duration);
      } catch (err) {
        bedInfo = null;
      }
    }
    reserve.bedInfo = bedInfo;

    const allBeds = (bedInfo && bedInfo.beds) || [];
    const visibleBeds =
      reserve.deckPreference === 'any'
        ? allBeds
        : allBeds.filter((bed) => bed.deck === reserve.deckPreference);

    const availableVisible = visibleBeds.filter((bed) => bed.available);
    if (!availableVisible.some((bed) => String(bed.id) === String(reserve.bedId))) {
      reserve.bedId = availableVisible[0] ? String(availableVisible[0].id) : '';
    }

    const moveOut = form.move_in_date ? U.addMonths(form.move_in_date, form.rental_duration) : '';
    const selectedBed = allBeds.find((bed) => String(bed.id) === String(reserve.bedId));

    return `<div class="page-shell py-8">
      <a href="#/rooms/${room.id}" class="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-navy-900">${icon(
        'arrow-left',
        'h-4 w-4',
      )}Back to room details</a>

      <div class="mb-6">
        <h1 class="text-2xl font-bold text-navy-900 sm:text-3xl">Reserve Room ${U.esc(room.room_number)}</h1>
        <p class="mt-1 text-sm text-slate-500">Complete the reservation form below. Your request will be reviewed by the administrator.</p>
      </div>

      <div class="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div class="card p-6">
          ${
            reserve.error && !Object.keys(reserve.errors || {}).length
              ? `<div class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
                  reserve.error,
                )}</div>`
              : ''
          }
          ${
            room.status === 'maintenance'
              ? '<div class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">This room is under maintenance and cannot be reserved at this time.</div>'
              : ''
          }

          <form data-reserve-form class="space-y-4">
            <div>
              <label class="label">Selected room</label>
              <div class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p class="text-sm font-semibold text-navy-900">Room ${U.esc(room.room_number)} \u00b7 ${U.esc(
                  room.title,
                )}</p>
                <p class="mt-0.5 text-xs text-slate-500">${U.formatCurrency(
                  room.monthly_price,
                )} per month \u00b7 ${U.esc(room.room_type)} \u00b7 up to ${room.capacity} ${
                  room.capacity === 1 ? 'person' : 'people'
                }</p>
              </div>
            </div>

            <div>
              <label for="full_name" class="label">Full name</label>
              <div class="relative">${icon(
                'user-round',
                'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
              )}<input id="full_name" type="text" value="${U.attr(
                ctx.user ? ctx.user.name : '',
              )}" readonly class="input bg-slate-50 pl-10"/></div>
              <p class="mt-1 text-xs text-slate-400">Reservations are filed under your registered account.</p>
            </div>

            <div>
              <label for="contact_number" class="label">Contact number</label>
              <div class="relative">${icon(
                'phone',
                'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
              )}<input id="contact_number" name="contact_number" type="tel" required value="${U.attr(
                form.contact_number,
              )}" class="input pl-10" placeholder="0917 123 4567"/></div>
              ${fieldError(reserve.errors.contact_number)}
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="move_in_date" class="label">Preferred move-in date</label>
                <div class="relative">${icon(
                  'calendar-days',
                  'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
                )}<input id="move_in_date" name="move_in_date" type="date" required min="${U.todayISO()}" value="${U.attr(
                  form.move_in_date,
                )}" class="input pl-10"/></div>
                ${fieldError(reserve.errors.move_in_date)}
              </div>
              <div>
                <label for="rental_duration" class="label">Rental duration</label>
                <div class="relative">
                  <input id="rental_duration" name="rental_duration" type="text" required inputmode="numeric" maxlength="2" value="${U.attr(
                    form.rental_duration,
                  )}" class="input pr-20" placeholder="e.g. 7"/>
                  <span class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">${
                    Number(form.rental_duration) === 1 ? 'month' : 'months'
                  }</span>
                </div>
                <p class="mt-1 text-xs text-slate-400">Type any number of months (1\u201336).</p>
                ${fieldError(reserve.errors.rental_duration)}
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between">
                <label class="label">Choose a bed</label>
                ${
                  bedInfo
                    ? `<span class="text-[11px] font-semibold ${
                        bedInfo.available ? 'text-emerald-600' : 'text-rose-600'
                      }">${bedInfo.available_beds} of ${bedInfo.beds_count} free</span>`
                    : ''
                }
              </div>
              <div class="mb-3">
                <label for="deck_preference" class="label">Preferred deck</label>
                <select id="deck_preference" data-reserve-deck class="select">
                  <option value="any" ${reserve.deckPreference === 'any' ? 'selected' : ''}>Any deck</option>
                  <option value="lower" ${reserve.deckPreference === 'lower' ? 'selected' : ''}>Lower deck</option>
                  <option value="upper" ${reserve.deckPreference === 'upper' ? 'selected' : ''}>Upper deck</option>
                  <option value="single" ${reserve.deckPreference === 'single' ? 'selected' : ''}>Single bed</option>
                </select>
              </div>

              ${
                visibleBeds.length
                  ? `<div class="space-y-2">${visibleBeds
                      .map((bed) => {
                        const selected = String(reserve.bedId) === String(bed.id);
                        return `<label class="flex items-center gap-3 rounded-xl border px-4 py-3 transition ${
                          bed.available
                            ? 'cursor-pointer border-slate-200 hover:border-teal-400'
                            : 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                        } ${selected ? 'border-teal-500 bg-teal-50/50 ring-1 ring-teal-500' : ''}">
                          <input type="radio" name="bed_id" value="${bed.id}" ${
                            selected ? 'checked' : ''
                          } ${bed.available ? '' : 'disabled'} data-reserve-bed class="h-4 w-4 accent-teal-600"/>
                          <span class="flex min-w-0 items-center gap-2">${icon(
                            'bed-double',
                            `h-4 w-4 shrink-0 ${bed.available ? 'text-teal-600' : 'text-slate-400'}`,
                          )}<span class="min-w-0">
                            <span class="block truncate text-sm font-semibold text-navy-900">${U.esc(
                              U.deckLabel(bed.deck),
                            )} <span class="font-normal text-slate-400">\u00b7 ${U.esc(bed.label)}</span></span>
                            <span class="block text-[11px] font-medium ${
                              bed.available ? 'text-emerald-600' : 'text-rose-600'
                            }">${
                              bed.available
                                ? 'Available'
                                : bed.status === 'maintenance'
                                  ? 'Under maintenance'
                                  : 'Booked for these dates'
                            }</span>
                          </span></span>
                        </label>`;
                      })
                      .join('')}</div>`
                  : `<p class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">${
                      reserve.deckPreference === 'any'
                        ? 'Select a move-in date and duration to see which beds are available.'
                        : 'No beds with this deck are available. Choose a different deck or dates.'
                    }</p>`
              }

              ${
                bedInfo && !bedInfo.available
                  ? '<p class="field-error">All beds are booked for the selected dates. Try a different date or duration.</p>'
                  : ''
              }
              ${fieldError(reserve.errors.bed_id)}
            </div>

            <div class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div class="flex items-center justify-between text-sm"><span class="text-slate-500">Move-in</span><span class="font-semibold text-navy-900">${
                form.move_in_date ? U.formatDate(form.move_in_date) : '\u2014'
              }</span></div>
              <div class="mt-1.5 flex items-center justify-between text-sm"><span class="text-slate-500">Estimated move-out</span><span class="font-semibold text-navy-900">${
                moveOut ? U.formatDate(moveOut) : '\u2014'
              }</span></div>
            </div>

            <div>
              <label for="notes" class="label">Additional notes <span class="font-normal text-slate-400">(optional)</span></label>
              <div class="relative">${icon(
                'message-square',
                'pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400',
              )}<textarea id="notes" name="notes" rows="3" maxlength="2000" class="input pl-10" placeholder="Anything the administrator should know about your stay?">${U.esc(
                form.notes,
              )}</textarea></div>
              ${fieldError(reserve.errors.notes)}
            </div>

            ${fieldError(reserve.errors.room_id)}

            <div class="flex items-start gap-2.5 rounded-xl border border-navy-100 bg-navy-50 p-3.5">${icon(
              'info',
              'mt-0.5 h-4 w-4 shrink-0 text-navy-600',
            )}<p class="text-xs leading-relaxed text-navy-700">Your reservation will be marked <strong>Pending</strong> until the administrator approves it. The bed is not held until approval.</p></div>

            <button type="submit" class="btn-teal w-full py-3" ${
              room.status === 'maintenance' || (bedInfo && !bedInfo.available) ? 'disabled' : ''
            }>${icon('circle-check', 'h-4 w-4')}Submit reservation request</button>
          </form>
        </div>

        <div>
          <div class="card sticky top-24 overflow-hidden">
            <div class="relative h-48 bg-navy-900">
              ${
                U.storageUrl(room.primary_image)
                  ? `<img src="${U.attr(U.storageUrl(room.primary_image))}" alt="${U.attr(
                      room.title,
                    )}" class="h-full w-full object-cover"/>`
                  : `<div class="flex h-full flex-col items-center justify-center bg-gradient-to-br from-navy-700 to-navy-950 text-navy-300">${icon(
                      'building-2',
                      'h-10 w-10 opacity-60',
                    )}<p class="mt-2 text-xs uppercase tracking-widest">Room ${U.esc(room.room_number)}</p></div>`
              }
              <div class="absolute left-3 top-3">${ui.statusBadge(room.status)}</div>
            </div>
            <div class="p-5">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Room summary</p>
              <h2 class="mt-1 text-lg font-semibold text-navy-900">${U.esc(room.title)}</h2>
              <p class="text-sm text-slate-500">Room ${U.esc(room.room_number)}</p>

              <div class="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div class="flex justify-between"><span class="text-slate-500">Monthly rent</span><span class="font-semibold text-navy-900">${U.formatCurrency(
                  room.monthly_price,
                )}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Room type</span><span class="font-medium text-navy-900">${U.esc(
                  room.room_type,
                )}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Capacity</span><span class="font-medium text-navy-900">${
                  room.capacity
                } ${room.capacity === 1 ? 'person' : 'people'}</span></div>
                <div class="flex justify-between"><span class="text-slate-500">Beds</span><span class="font-medium text-navy-900">${
                  bedInfo ? `${bedInfo.available_beds} of ${bedInfo.beds_count} free` : `${room.beds_count} total`
                }</span></div>
                ${
                  selectedBed
                    ? `<div class="flex justify-between"><span class="text-slate-500">Selected bed</span><span class="font-medium text-navy-900">${U.esc(
                        U.deckLabel(selectedBed.deck),
                      )} \u00b7 ${U.esc(selectedBed.label)}</span></div>`
                    : ''
                }
                ${
                  moveOut
                    ? `<div class="flex justify-between"><span class="text-slate-500">Move-out</span><span class="font-medium text-navy-900">${U.formatDate(
                        moveOut,
                      )}</span></div>`
                    : ''
                }
              </div>

              ${
                room.amenities && room.amenities.length
                  ? `<div class="mt-4 border-t border-slate-100 pt-4">
                      <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Amenities</p>
                      <div class="mt-2 flex flex-wrap gap-1.5">${room.amenities
                        .slice(0, 6)
                        .map(
                          (amenity) =>
                            `<span class="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">${U.esc(
                              amenity,
                            )}</span>`,
                        )
                        .join('')}</div>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function mountReserve(root, ctx) {
    const reserve = state.reserve;
    const form = root.querySelector('[data-reserve-form]');
    if (!form) return;

    form.addEventListener('input', (event) => {
      const name = event.target.name;
      if (name === 'rental_duration') {
        const digits = event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 2);
        reserve.form.rental_duration = digits ? String(Math.min(36, Number(digits))) : '';
        event.target.value = reserve.form.rental_duration;
      } else if (name === 'contact_number' || name === 'notes' || name === 'move_in_date') {
        reserve.form[name] = event.target.value;
      }
    });

    form.addEventListener('change', (event) => {
      const name = event.target.name;
      if (name === 'move_in_date') {
        reserve.form.move_in_date = event.target.value;
        ctx.rerender();
      } else if (name === 'rental_duration') {
        ctx.rerender();
      }
    });

    root.querySelectorAll('[data-reserve-bed]').forEach((radio) => {
      radio.addEventListener('change', () => {
        reserve.bedId = radio.value;
        ctx.rerender();
      });
    });

    const deck = root.querySelector('[data-reserve-deck]');
    if (deck) {
      deck.addEventListener('change', () => {
        reserve.deckPreference = deck.value;
        ctx.rerender();
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      reserve.errors = {};
      reserve.error = '';
      try {
        const result = window.BH.api.reservations.create({
          room_id: Number(ctx.params.roomId),
          bed_id: reserve.bedId ? Number(reserve.bedId) : null,
          contact_number: reserve.form.contact_number,
          move_in_date: reserve.form.move_in_date,
          rental_duration: Number(reserve.form.rental_duration),
          notes: reserve.form.notes || null,
        });
        ui.toast.success(result.message);
        ctx.navigate('/my-reservations', true);
      } catch (err) {
        reserve.error = ui.errorMessage(err);
        reserve.errors = err.errors || {};
        ctx.rerender();
      }
    });
  }

  window.BH.pages.public = {
    home: { render: renderHome, mount: function () {} },
    rooms: { render: renderRooms, mount: mountRooms },
    roomDetails: { render: renderRoomDetails, mount: mountRoomDetails },
    reserve: { render: renderReserve, mount: mountReserve },
  };
})();
