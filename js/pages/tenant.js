(function () {
  'use strict';

  window.BH = window.BH || {};
  window.BH.pages = window.BH.pages || {};

  const U = window.BH.utils;
  const ui = window.BH.ui;
  const icon = window.BH.icon;

  const state = {
    reservations: { status: '', page: 1, selected: null },
    payments: { status: '', page: 1 },
    profile: {
      initializedFor: null,
      profile: { name: '', email: '', phone: '' },
      profileErrors: {},
      passwords: { current_password: '', password: '', password_confirmation: '' },
      passwordErrors: {},
    },
  };

  function bindPagination(root, ctx, onPage) {
    root.querySelectorAll('[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        const page = Number(button.getAttribute('data-page'));
        if (!page || button.disabled) return;
        onPage(page);
        ctx.rerender();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Tenant dashboard
  // ---------------------------------------------------------------------------
  function renderDashboard(ctx) {
    let dashboard;
    try {
      dashboard = window.BH.api.tenantDashboard();
    } catch (err) {
      return `<div class="page-shell py-8"><div class="card p-8 text-center"><p class="text-sm text-slate-600">${U.esc(
        ui.errorMessage(err),
      )}</p><button type="button" data-dashboard-retry class="btn-primary btn-sm mt-4">Try again</button></div></div>`;
    }

    const summary = dashboard.summary;
    const lease = dashboard.lease;
    const nextDue = dashboard.next_due;
    const currentBill = dashboard.current_bill;

    const stats = [
      {
        label: 'Outstanding balance',
        value: U.formatCurrency(summary.outstanding_total),
        caption: `${summary.unpaid_count} unpaid bill${summary.unpaid_count === 1 ? '' : 's'}`,
        icon: 'wallet',
        tone: 'teal',
      },
      {
        label: 'Overdue amount',
        value: U.formatCurrency(summary.overdue_total),
        caption: `${summary.overdue_count} overdue bill${summary.overdue_count === 1 ? '' : 's'}`,
        icon: 'clock-3',
        tone: summary.overdue_count ? 'rose' : 'emerald',
      },
      {
        label: 'Total paid',
        value: U.formatCurrency(summary.paid_total),
        caption: 'Recorded rent payments',
        icon: 'circle-check',
        tone: 'emerald',
      },
      {
        label: 'Reservations',
        value: Number((dashboard.reservations.counts && dashboard.reservations.counts.pending) || 0),
        caption: 'Requests awaiting approval',
        icon: 'calendar-days',
        tone: 'navy',
      },
    ];

    return `<div class="page-shell py-8">
      ${ui.pageHeader({
        title: `Welcome, ${ctx.user ? ctx.user.name.split(' ')[0] : 'Tenant'}`,
        subtitle: 'Your room, reservation updates, and rent details in one place.',
        actions: '<button type="button" data-dashboard-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') + 'Refresh</button>',
      })}

      <section class="relative mb-6 overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-[var(--shadow-luxe)] sm:p-8">
        <div class="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl"></div>
        <div class="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-navy-500/25 blur-3xl"></div>
        <div class="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-300">${U.esc(
              dashboard.settings.boarding_house_name || 'Tenant portal',
            )}</p>
            ${
              lease
                ? `<h2 class="mt-2 font-display text-2xl font-semibold text-white sm:text-3xl">${
                    dashboard.lease_state === 'active' ? 'Your current room' : 'Your upcoming stay'
                  }</h2>
                   <p class="mt-2 text-sm text-navy-200">Room ${U.esc(
                     lease.room ? lease.room.room_number : '\u2014',
                   )} \u00b7 ${U.esc(lease.room ? lease.room.title : '')}${
                     lease.bed
                       ? ` \u00b7 ${U.esc(U.deckLabel(lease.bed.deck))} (${U.esc(lease.bed.label)})`
                       : ''
                   }</p>
                   <p class="mt-1 text-sm text-navy-200">${U.formatDate(lease.move_in_date)} \u2014 ${U.formatDate(
                     lease.move_out_date,
                   )}</p>`
                : `<h2 class="mt-2 font-display text-2xl font-semibold text-white sm:text-3xl">Find your next home</h2>
                   <p class="mt-2 max-w-xl text-sm text-navy-200">Reserve a room to see your approved lease and rent schedule here.</p>`
            }
          </div>
          <div class="flex flex-wrap items-center gap-3">
            ${
              lease
                ? `<div class="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 backdrop-blur-sm">
                    <p class="text-[10px] font-semibold uppercase tracking-wider text-navy-200">Monthly rent</p>
                    <p class="mt-1 font-display text-2xl font-semibold text-white">${U.formatCurrency(
                      lease.room ? lease.room.monthly_price : 0,
                    )}</p>
                  </div>`
                : ''
            }
            <a href="#/rooms" class="btn-teal">Browse rooms ${icon('arrow-right', 'h-4 w-4')}</a>
          </div>
        </div>
      </section>

      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">${stats
        .map((stat) => ui.statCard(stat))
        .join('')}</div>

      <div class="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="section-title">Rent due</h2><p class="mt-0.5 text-xs text-slate-500">Rent is due on day ${
              dashboard.settings.default_due_day
            } of the month.</p></div>
            ${icon('calendar-clock', 'h-5 w-5 text-teal-700')}
          </div>
          ${
            nextDue
              ? `<div class="p-5">
                  <div class="rounded-2xl border p-5 ${
                    nextDue.is_overdue ? 'border-rose-200 bg-rose-50' : 'border-teal-200 bg-teal-50'
                  }">
                    <div class="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">${U.esc(
                          nextDue.month_label,
                        )}</p>
                        <p class="mt-1 font-display text-3xl font-semibold text-navy-900">${U.formatCurrency(
                          nextDue.amount,
                        )}</p>
                        <p class="mt-2 text-sm text-slate-600">Due ${U.formatDate(nextDue.date)}${
                          nextDue.is_overdue
                            ? ` \u00b7 ${Math.abs(nextDue.days_until_due)} day(s) overdue`
                            : ''
                        }</p>
                      </div>
                      ${ui.statusBadge(nextDue.status)}
                    </div>
                  </div>
                  ${
                    dashboard.settings.late_fee_note
                      ? `<p class="mt-3 text-xs leading-relaxed text-slate-500">${U.esc(
                          dashboard.settings.late_fee_note,
                        )}</p>`
                      : ''
                  }
                  <a href="#/my-payments" class="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800">View payment details ${icon(
                    'arrow-right',
                    'h-4 w-4',
                  )}</a>
                </div>`
              : ui.emptyState({
                  icon: 'wallet',
                  title: 'No rent due yet',
                  description: 'Your rent schedule will appear here after your reservation is approved and a bill is created.',
                })
          }
        </section>

        <section class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="section-title">This month</h2><p class="mt-0.5 text-xs text-slate-500">Current rent bill status</p></div>
            ${icon('wallet', 'h-5 w-5 text-teal-700')}
          </div>
          ${
            currentBill
              ? `<div class="p-5">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p class="text-sm font-semibold text-navy-900">${U.formatMonth(currentBill.payment_month)}</p>
                      <p class="mt-1 text-sm text-slate-500">Room ${
                        currentBill.room ? currentBill.room.room_number : '\u2014'
                      } \u00b7 ${U.esc(currentBill.room ? currentBill.room.title : '')}</p>
                    </div>
                    ${ui.statusBadge(currentBill.status)}
                  </div>
                  <p class="mt-5 font-display text-3xl font-semibold text-navy-900">${U.formatCurrency(
                    currentBill.balance,
                  )} remaining</p>
                  <p class="mt-1 text-xs text-slate-500">Bill ${U.formatCurrency(
                    currentBill.amount,
                  )} \u00b7 Paid ${U.formatCurrency(currentBill.paid_amount)}</p>
                  <a href="#/my-payments" class="btn-secondary btn-sm mt-5">Open payment history ${icon(
                    'arrow-right',
                    'h-4 w-4',
                  )}</a>
                </div>`
              : ui.emptyState({
                  icon: 'circle-check',
                  title: 'No bill for this month',
                  description: 'If you have an active lease, your administrator will add your monthly bill here.',
                })
          }
        </section>
      </div>

      <div class="mt-5 grid gap-5 xl:grid-cols-2">
        <section class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="section-title">Reservation updates</h2><p class="mt-0.5 text-xs text-slate-500">Approval decisions from the administrator appear here.</p></div>
            ${
              dashboard.unread_notifications > 0
                ? `<span class="badge bg-teal-50 text-teal-800">${icon(
                    'bell',
                    'h-3.5 w-3.5',
                  )}${dashboard.unread_notifications} new</span>`
                : ''
            }
          </div>
          ${
            dashboard.reservations.recent.length
              ? `<ul class="divide-y divide-slate-100">${dashboard.reservations.recent
                  .map(
                    (reservation) => `<li class="flex items-center justify-between gap-4 px-5 py-4">
                      <div class="min-w-0">
                        <p class="truncate text-sm font-semibold text-navy-900">Room ${
                          reservation.room ? reservation.room.room_number : '\u2014'
                        } \u00b7 ${U.esc(reservation.room ? reservation.room.title : '')}</p>
                        <p class="mt-1 text-xs text-slate-500">${U.formatDate(
                          reservation.move_in_date,
                        )} \u2014 ${U.formatDate(reservation.move_out_date)}${
                          reservation.bed
                            ? ` \u00b7 ${U.esc(U.deckLabel(reservation.bed.deck))} (${U.esc(reservation.bed.label)})`
                            : ''
                        }</p>
                        ${
                          reservation.admin_note
                            ? `<p class="mt-1 line-clamp-1 text-xs text-slate-500">Admin: ${U.esc(
                                reservation.admin_note,
                              )}</p>`
                            : ''
                        }
                      </div>
                      ${ui.statusBadge(reservation.status)}
                    </li>`,
                  )
                  .join('')}</ul>`
              : ui.emptyState({
                  icon: 'calendar-days',
                  title: 'No reservations yet',
                  description: 'Choose an available room and send a reservation request to get started.',
                  action: '<a href="#/rooms" class="btn-teal btn-sm">Browse available rooms</a>',
                })
          }
          <div class="border-t border-slate-100 px-5 py-3"><a href="#/my-reservations" class="text-xs font-semibold text-teal-700 hover:text-teal-800">All reservations \u2192</a></div>
        </section>

        <section class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div><h2 class="section-title">Recent payments</h2><p class="mt-0.5 text-xs text-slate-500">Your latest rent records</p></div>
            ${icon('wallet', 'h-5 w-5 text-teal-700')}
          </div>
          ${
            dashboard.payments.length
              ? `<ul class="divide-y divide-slate-100">${dashboard.payments
                  .map(
                    (payment) => `<li class="flex items-center justify-between gap-4 px-5 py-4">
                      <div>
                        <p class="text-sm font-semibold text-navy-900">${U.formatMonth(payment.payment_month)}</p>
                        <p class="mt-1 text-xs text-slate-500">Room ${
                          payment.room ? payment.room.room_number : '\u2014'
                        } \u00b7 ${U.esc(payment.room ? payment.room.title : '')}</p>
                      </div>
                      <div class="text-right">
                        <p class="text-sm font-semibold text-navy-900">${U.formatCurrency(payment.balance)} due</p>
                        <p class="mt-0.5 text-[11px] text-slate-500">of ${U.formatCurrency(payment.amount)} bill</p>
                        <div class="mt-1">${ui.statusBadge(payment.status)}</div>
                      </div>
                    </li>`,
                  )
                  .join('')}</ul>`
              : ui.emptyState({
                  icon: 'wallet',
                  title: 'No payment records yet',
                  description: 'Your bills and payment history will show up here.',
                })
          }
          <div class="border-t border-slate-100 px-5 py-3"><a href="#/my-payments" class="text-xs font-semibold text-teal-700 hover:text-teal-800">All payments \u2192</a></div>
        </section>
      </div>
    </div>`;
  }

  function mountDashboard(root, ctx) {
    root.querySelectorAll('[data-dashboard-refresh], [data-dashboard-retry]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
  }

  // ---------------------------------------------------------------------------
  // My reservations
  // ---------------------------------------------------------------------------
  function renderMyReservations() {
    const current = state.reservations;
    const params = { page: current.page, per_page: 8 };
    if (current.status) params.status = current.status;
    let data;
    try {
      data = window.BH.api.reservations.mine(params);
    } catch (err) {
      return `<div class="page-shell py-8"><div class="card p-8 text-center">${U.esc(
        ui.errorMessage(err),
      )}</div></div>`;
    }
    const counts = data.counts || {};
    const total = Object.keys(counts).reduce((sum, key) => sum + Number(counts[key] || 0), 0);
    const selected = current.selected;

    const canCancel = (reservation) =>
      reservation.status === 'pending' ||
      (reservation.status === 'approved' && reservation.move_in_date >= U.todayISO());

    const modal = selected
      ? ui.modalMarkup({
          title: `Reservation #${selected.id}`,
          body: `<div class="space-y-4">
            <div class="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Room</p>
                <p class="mt-1 text-sm font-semibold text-navy-900">Room ${
                  selected.room ? selected.room.room_number : '\u2014'
                } \u00b7 ${U.esc(selected.room ? selected.room.title : '')}</p>
                <p class="text-xs text-slate-500">${U.formatCurrency(
                  selected.room ? selected.room.monthly_price : 0,
                )} per month</p>
                <p class="mt-0.5 text-xs font-medium text-slate-600">${
                  selected.bed
                    ? `${U.esc(U.deckLabel(selected.bed.deck))} \u00b7 ${U.esc(selected.bed.label)}`
                    : 'Bed will be assigned on approval'
                }</p>
              </div>
              ${ui.statusBadge(selected.status)}
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Move-in date</p><p class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">${icon(
                'calendar-days',
                'h-4 w-4 text-slate-400',
              )}${U.formatDate(selected.move_in_date)}</p></div>
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Move-out date</p><p class="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">${icon(
                'calendar-days',
                'h-4 w-4 text-slate-400',
              )}${U.formatDate(selected.move_out_date)}</p></div>
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Rental duration</p><p class="mt-1 text-sm font-semibold text-navy-900">${
                selected.rental_duration
              } months</p></div>
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Submitted on</p><p class="mt-1 text-sm font-semibold text-navy-900">${U.formatDateTime(
                selected.created_at,
              )}</p></div>
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Contact number</p><p class="mt-1 text-sm font-semibold text-navy-900">${U.esc(
                selected.contact_number || '\u2014',
              )}</p></div>
              <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Decision date</p><p class="mt-1 text-sm font-semibold text-navy-900">${
                selected.approved_at ? U.formatDateTime(selected.approved_at) : 'Awaiting review'
              }</p></div>
            </div>
            <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Your notes</p><p class="mt-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">${U.esc(
              selected.notes || 'No notes provided.',
            )}</p></div>
            <div><p class="text-xs font-medium uppercase tracking-wider text-slate-400">Administrator note</p><p class="mt-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">${U.esc(
              selected.admin_note || 'No administrator note.',
            )}</p></div>
          </div>`,
          footer: `<button type="button" class="btn-secondary" data-modal-close>Close</button>${
            canCancel(selected)
              ? '<button type="button" class="btn-danger" data-res-cancel>Cancel reservation</button>'
              : ''
          }`,
        })
      : '';

    return `<div class="page-shell py-8">
      ${ui.pageHeader({
        title: 'My Reservations',
        subtitle: 'Track your room reservation requests and administrator decisions.',
        actions:
          '<a href="#/rooms" class="btn-teal btn-sm">' +
          icon('building-2', 'h-4 w-4') +
          'Browse rooms</a><button type="button" data-res-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') +
          'Refresh</button>',
      })}

      <div class="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        ${[
          { label: 'Total', value: total, tone: 'text-navy-900' },
          { label: 'Pending', value: counts.pending || 0, tone: 'text-amber-600' },
          { label: 'Approved', value: counts.approved || 0, tone: 'text-emerald-600' },
          { label: 'Completed', value: counts.completed || 0, tone: 'text-blue-600' },
        ]
          .map(
            (item) => `<div class="card p-4"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">${
              item.label
            }</p><p class="mt-1 text-2xl font-bold ${item.tone}">${item.value}</p></div>`,
          )
          .join('')}
      </div>

      <div class="card overflow-hidden">
        <div class="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-sm font-semibold text-navy-900">Reservation history</p>
          <div class="flex items-center gap-2">
            <label for="status-filter" class="text-xs font-medium text-slate-500">Filter</label>
            <select id="status-filter" data-res-status class="select w-40 py-2 text-xs">
              ${['', 'pending', 'approved', 'completed', 'rejected', 'cancelled']
                .map(
                  (option) =>
                    `<option value="${option}" ${current.status === option ? 'selected' : ''}>${
                      option ? U.titleCase(option) : 'All statuses'
                    }</option>`,
                )
                .join('')}
            </select>
          </div>
        </div>

        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Room</th><th>Rental period</th><th>Duration</th><th>Submitted</th><th>Status</th><th class="text-right">Actions</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (reservation) => `<tr>
                      <td><div class="flex items-center gap-3">
                        <div class="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-navy-100">${
                          U.storageUrl(reservation.room ? reservation.room.primary_image : null)
                            ? `<img src="${U.attr(
                                U.storageUrl(reservation.room.primary_image),
                              )}" alt="" class="h-full w-full object-cover"/>`
                            : `<div class="flex h-full w-full items-center justify-center text-navy-400">${icon(
                                'building-2',
                                'h-5 w-5',
                              )}</div>`
                        }</div>
                        <div>
                          <p class="text-sm font-semibold text-navy-900">Room ${
                            reservation.room ? reservation.room.room_number : '\u2014'
                          }</p>
                          <p class="text-xs text-slate-500">${U.esc(
                            reservation.room ? reservation.room.title : '',
                          )}</p>
                          <p class="text-[11px] font-medium text-slate-500">${
                            reservation.bed
                              ? `${U.esc(U.deckLabel(reservation.bed.deck))} \u00b7 ${U.esc(reservation.bed.label)}`
                              : 'Bed unassigned'
                          }</p>
                          <p class="mt-0.5 text-[11px] font-medium text-teal-700">${U.formatCurrency(
                            reservation.room ? reservation.room.monthly_price : 0,
                          )}/mo</p>
                        </div>
                      </div></td>
                      <td><p class="text-sm text-slate-700">${U.formatDate(
                        reservation.move_in_date,
                      )}</p><p class="text-xs text-slate-400">to ${U.formatDate(
                        reservation.move_out_date,
                      )}</p></td>
                      <td class="whitespace-nowrap text-sm">${reservation.rental_duration} months</td>
                      <td class="whitespace-nowrap text-xs text-slate-500">${U.formatDate(
                        reservation.created_at,
                      )}</td>
                      <td>${ui.statusBadge(reservation.status)}</td>
                      <td><div class="flex items-center justify-end gap-1.5">
                        <button type="button" data-res-view="${reservation.id}" class="btn-ghost btn-sm" title="View details">${icon(
                          'eye',
                          'h-4 w-4',
                        )}</button>
                        ${
                          canCancel(reservation)
                            ? `<button type="button" data-res-cancel-id="${
                                reservation.id
                              }" class="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700" title="Cancel reservation">${icon(
                                'x-circle',
                                'h-4 w-4',
                              )}<span class="hidden md:inline">Cancel</span></button>`
                            : ''
                        }
                      </div></td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${
                data.meta
                  ? `<div class="border-t border-slate-200">${ui.pagination(data.meta)}</div>`
                  : ''
              }`
            : ui.emptyState({
                icon: 'calendar-check-2',
                title: 'No reservations found',
                description: current.status
                  ? `You have no ${current.status} reservations. Try a different filter.`
                  : 'You have not submitted any reservation requests yet.',
                action: '<a href="#/rooms" class="btn-teal btn-sm">Find a room</a>',
              })
        }
      </div>
      ${modal}
    </div>`;
  }

  function mountMyReservations(root, ctx) {
    const current = state.reservations;
    const filter = root.querySelector('[data-res-status]');
    if (filter) {
      filter.addEventListener('change', () => {
        current.status = filter.value;
        current.page = 1;
        ctx.rerender();
      });
    }
    root.querySelectorAll('[data-dashboard-refresh], [data-res-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
    bindPagination(root, ctx, (page) => {
      current.page = page;
    });

    root.querySelectorAll('[data-res-view]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = Number(button.getAttribute('data-res-view'));
        const data = window.BH.api.reservations.mine({ per_page: 50 });
        current.selected = data.data.find((row) => row.id === id) || null;
        ctx.rerender();
      });
    });

    const cancel = async (reservation) => {
      if (!reservation) return;
      const confirmed = await ui.confirmDialog({
        title: 'Cancel reservation',
        message: `Are you sure you want to cancel your reservation for Room ${
          reservation.room ? reservation.room.room_number : '\u2014'
        }? This action cannot be undone.`,
        confirmLabel: 'Yes, cancel reservation',
      });
      if (!confirmed) return;
      try {
        const result = window.BH.api.reservations.cancel(reservation.id);
        ui.toast.success(result.message);
        current.selected = null;
        ctx.rerender();
      } catch (err) {
        ui.toast.error(ui.errorMessage(err));
      }
    };

    root.querySelectorAll('[data-res-cancel-id]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = Number(button.getAttribute('data-res-cancel-id'));
        const data = window.BH.api.reservations.mine({ per_page: 50 });
        cancel(data.data.find((row) => row.id === id));
      });
    });

    const modalCancel = root.querySelector('[data-res-cancel]');
    if (modalCancel) {
      modalCancel.addEventListener('click', () => cancel(current.selected));
    }

    if (current.selected) {
      ui.bindModal(root, () => {
        current.selected = null;
        ctx.rerender();
      }, ctx);
    }
  }

  // ---------------------------------------------------------------------------
  // My payments
  // ---------------------------------------------------------------------------
  function renderMyPayments() {
    const current = state.payments;
    const params = { page: current.page, per_page: 8 };
    if (current.status) params.status = current.status;
    let data;
    try {
      data = window.BH.api.payments.mine(params);
    } catch (err) {
      return `<div class="page-shell py-8"><div class="card p-8 text-center">${U.esc(
        ui.errorMessage(err),
      )}</div></div>`;
    }
    const summary = data.summary;

    return `<div class="page-shell py-8">
      ${ui.pageHeader({
        title: 'My Payments',
        subtitle: 'View your monthly rent, payment history, and outstanding balances.',
        actions: '<button type="button" data-pay-refresh class="btn-secondary btn-sm">' +
          icon('refresh-cw', 'h-4 w-4') + 'Refresh</button>',
      })}

      <div class="mb-5 grid gap-3 sm:grid-cols-3">
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total paid</p><p class="mt-1 text-2xl font-bold text-emerald-600">${U.formatCurrency(
          summary.paid_total,
        )}</p></div>
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Outstanding balance</p><p class="mt-1 text-2xl font-bold text-amber-600">${U.formatCurrency(
          summary.outstanding_total,
        )}</p></div>
        <div class="card p-5"><p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Overdue amount</p><p class="mt-1 text-2xl font-bold text-rose-600">${U.formatCurrency(
          summary.overdue_total,
        )}</p></div>
      </div>

      <div class="mb-4 flex items-start gap-2.5 rounded-xl border border-navy-100 bg-navy-50 p-4">${icon(
        'info',
        'mt-0.5 h-4 w-4 shrink-0 text-navy-600',
      )}<p class="text-xs leading-relaxed text-navy-700">Payment records are managed by the administrator. If you believe a payment is missing or incorrect, please contact the boarding house office. You cannot modify payment records from this page.</p></div>

      <div class="card overflow-hidden">
        <div class="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-sm font-semibold text-navy-900">Payment history</p>
          <div class="flex items-center gap-2">
            <label for="payment-status" class="text-xs font-medium text-slate-500">Filter</label>
            <select id="payment-status" data-pay-status class="select w-40 py-2 text-xs">
              ${['', 'paid', 'partial', 'unpaid', 'overdue']
                .map(
                  (option) =>
                    `<option value="${option}" ${
                      current.status === option ? 'selected' : ''
                    }>${option ? U.titleCase(option) : 'All payments'}</option>`,
                )
                .join('')}
            </select>
          </div>
        </div>
        ${
          data.data.length
            ? `<div class="table-wrap rounded-none border-0"><table class="table">
                <thead><tr><th>Room</th><th>Payment month</th><th>Bill</th><th>Paid</th><th>Remaining</th><th>Last payment</th><th>Status</th></tr></thead>
                <tbody>${data.data
                  .map(
                    (payment) => `<tr>
                      <td><div class="flex items-center gap-2.5"><div class="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-600">${icon(
                        'building-2',
                        'h-4 w-4',
                      )}</div><div>
                        <p class="text-sm font-semibold text-navy-900">Room ${
                          payment.room ? payment.room.room_number : '\u2014'
                        }</p><p class="text-xs text-slate-500">${U.esc(
                          payment.room ? payment.room.title : '',
                        )}</p>
                      </div></div></td>
                      <td class="text-sm">${U.formatMonth(payment.payment_month)}</td>
                      <td class="text-sm font-semibold text-navy-900">${U.formatCurrency(payment.amount)}</td>
                      <td class="text-sm font-medium text-emerald-700">${U.formatCurrency(payment.paid_amount)}</td>
                      <td class="text-sm font-semibold text-amber-700">${U.formatCurrency(payment.balance)}</td>
                      <td class="text-sm">${
                        payment.payment_date ? U.formatDate(payment.payment_date) : '\u2014'
                      }</td>
                      <td>${ui.statusBadge(payment.status)}</td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>
              ${
                data.meta
                  ? `<div class="border-t border-slate-200">${ui.pagination(data.meta)}</div>`
                  : ''
              }`
            : ui.emptyState({
                icon: 'wallet',
                title: 'No payment records',
                description: current.status
                  ? `You have no ${current.status} payments.`
                  : 'Your monthly rent records will appear here once the administrator adds them.',
                action: '<a href="#/rooms" class="btn-secondary btn-sm">Browse rooms</a>',
              })
        }
      </div>
    </div>`;
  }

  function mountMyPayments(root, ctx) {
    const current = state.payments;
    const filter = root.querySelector('[data-pay-status]');
    if (filter) {
      filter.addEventListener('change', () => {
        current.status = filter.value;
        current.page = 1;
        ctx.rerender();
      });
    }
    root.querySelectorAll('[data-pay-refresh]').forEach((button) => {
      button.addEventListener('click', () => ctx.rerender());
    });
    bindPagination(root, ctx, (page) => {
      current.page = page;
    });
  }

  // ---------------------------------------------------------------------------
  // Profile
  // ---------------------------------------------------------------------------
  function renderProfile(ctx) {
    const current = state.profile;
    if (current.initializedFor !== ctx.user.id) {
      current.initializedFor = ctx.user.id;
      current.profile = {
        name: ctx.user.name || '',
        email: ctx.user.email || '',
        phone: ctx.user.phone || '',
      };
      current.profileErrors = {};
      current.passwords = { current_password: '', password: '', password_confirmation: '' };
      current.passwordErrors = {};
    }

    let activeReservation = null;
    try {
      activeReservation = window.BH.api.auth.me().user.active_reservation;
    } catch (error) {
      activeReservation = null;
    }

    return `<div class="page-shell py-8">
      ${ui.pageHeader({ title: 'My Profile', subtitle: 'Manage your personal details and account security.' })}

      <div class="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <div class="space-y-5">
          <div class="card p-6 text-center">
            <div class="flex justify-center">${ui.avatar(ctx.user.name, 'lg')}</div>
            <h2 class="mt-3 text-lg font-semibold text-navy-900">${U.esc(ctx.user.name)}</h2>
            <p class="text-sm text-slate-500">${U.esc(ctx.user.email)}</p>
            <span class="badge mt-3 bg-teal-50 text-teal-700">${icon(
              'shield-check',
              'h-3.5 w-3.5',
            )}Tenant account</span>
            <div class="mt-5 space-y-2 border-t border-slate-100 pt-4 text-left text-sm">
              <div class="flex items-center gap-2.5 text-slate-600">${icon(
                'phone',
                'h-4 w-4 text-slate-400',
              )}${U.esc(ctx.user.phone || 'No phone number')}</div>
              <div class="flex items-center gap-2.5 text-slate-600">${icon(
                'calendar-days',
                'h-4 w-4 text-slate-400',
              )}Member since ${U.formatDate(ctx.user.created_at)}</div>
            </div>
          </div>

          <div class="card p-6">
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Current lease</p>
            ${
              activeReservation
                ? `<div class="mt-3 space-y-2 text-sm">
                    <p class="font-semibold text-navy-900">Room ${
                      activeReservation.room ? activeReservation.room.room_number : '\u2014'
                    } \u00b7 ${U.esc(activeReservation.room ? activeReservation.room.title : '')}</p>
                    <p class="text-slate-500">${U.formatDate(
                      activeReservation.move_in_date,
                    )} \u2014 ${U.formatDate(activeReservation.move_out_date)}</p>
                    <span class="badge-approved">Active tenant</span>
                  </div>`
                : '<p class="mt-2 text-sm leading-relaxed text-slate-500">You do not have an active lease right now. Browse available rooms to get started.</p>'
            }
          </div>
        </div>

        <div class="space-y-6">
          <form data-profile-form class="card p-6">
            <div class="mb-5 flex items-center gap-2.5">
              <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-700">${icon(
                'user-round',
                'h-4 w-4',
              )}</div>
              <div><h2 class="text-base font-semibold text-navy-900">Personal information</h2><p class="text-xs text-slate-500">Keep your contact details up to date.</p></div>
            </div>
            <div class="space-y-4">
              <div>
                <label for="name" class="label">Full name</label>
                <input id="name" type="text" required value="${U.attr(
                  current.profile.name,
                )}" data-profile-name class="input"/>
                ${current.profileErrors.name ? ui.fieldError(current.profileErrors.name[0]) : ''}
              </div>
              <div>
                <label for="email" class="label">Email address</label>
                <div class="relative">${icon(
                  'mail',
                  'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
                )}<input id="email" type="email" required value="${U.attr(
                  current.profile.email,
                )}" data-profile-email class="input pl-10"/></div>
                ${current.profileErrors.email ? ui.fieldError(current.profileErrors.email[0]) : ''}
              </div>
              <div>
                <label for="phone" class="label">Phone number</label>
                <div class="relative">${icon(
                  'phone',
                  'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400',
                )}<input id="phone" type="tel" value="${U.attr(
                  current.profile.phone,
                )}" data-profile-phone class="input pl-10" placeholder="0917 123 4567"/></div>
                ${current.profileErrors.phone ? ui.fieldError(current.profileErrors.phone[0]) : ''}
              </div>
              <button type="submit" class="btn-primary">Save changes</button>
            </div>
          </form>

          <form data-password-form class="card p-6">
            <div class="mb-5 flex items-center gap-2.5">
              <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">${icon(
                'key-round',
                'h-4 w-4',
              )}</div>
              <div><h2 class="text-base font-semibold text-navy-900">Change password</h2><p class="text-xs text-slate-500">Use a strong password with letters and numbers.</p></div>
            </div>
            <div class="space-y-4">
              <div>
                <label for="current_password" class="label">Current password</label>
                <input id="current_password" type="password" required autocomplete="current-password" value="${U.attr(
                  current.passwords.current_password,
                )}" data-pass-current class="input"/>
                ${
                  current.passwordErrors.current_password
                    ? ui.fieldError(current.passwordErrors.current_password[0])
                    : ''
                }
              </div>
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label for="new_password" class="label">New password</label>
                  <input id="new_password" type="password" required minlength="8" autocomplete="new-password" value="${U.attr(
                    current.passwords.password,
                  )}" data-pass-new class="input"/>
                  ${current.passwordErrors.password ? ui.fieldError(current.passwordErrors.password[0]) : ''}
                </div>
                <div>
                  <label for="password_confirmation" class="label">Confirm new password</label>
                  <input id="password_confirmation" type="password" required autocomplete="new-password" value="${U.attr(
                    current.passwords.password_confirmation,
                  )}" data-pass-confirm class="input"/>
                </div>
              </div>
              <button type="submit" class="btn-teal">Update password</button>
            </div>
          </form>
        </div>
      </div>
    </div>`;
  }

  function mountProfile(root, ctx) {
    const current = state.profile;
    const profileForm = root.querySelector('[data-profile-form]');
    if (profileForm) {
      profileForm.addEventListener('input', (event) => {
        if (event.target.hasAttribute('data-profile-name')) current.profile.name = event.target.value;
        if (event.target.hasAttribute('data-profile-email')) current.profile.email = event.target.value;
        if (event.target.hasAttribute('data-profile-phone')) current.profile.phone = event.target.value;
      });
      profileForm.addEventListener('submit', (event) => {
        event.preventDefault();
        current.profileErrors = {};
        try {
          const result = window.BH.api.auth.updateProfile(current.profile);
          ui.toast.success(result.message);
          ctx.rerender();
        } catch (err) {
          current.profileErrors = err.errors || {};
          ui.toast.error(ui.errorMessage(err));
          ctx.rerender();
        }
      });
    }

    const passwordForm = root.querySelector('[data-password-form]');
    if (passwordForm) {
      passwordForm.addEventListener('input', (event) => {
        if (event.target.hasAttribute('data-pass-current')) current.passwords.current_password = event.target.value;
        if (event.target.hasAttribute('data-pass-new')) current.passwords.password = event.target.value;
        if (event.target.hasAttribute('data-pass-confirm')) current.passwords.password_confirmation = event.target.value;
      });
      passwordForm.addEventListener('submit', (event) => {
        event.preventDefault();
        current.passwordErrors = {};
        try {
          const result = window.BH.api.auth.changePassword(current.passwords);
          ui.toast.success(result.message);
          current.passwords = { current_password: '', password: '', password_confirmation: '' };
          ctx.rerender();
        } catch (err) {
          current.passwordErrors = err.errors || {};
          ui.toast.error(ui.errorMessage(err));
          ctx.rerender();
        }
      });
    }
  }

  window.BH.pages.tenant = {
    dashboard: { render: renderDashboard, mount: mountDashboard },
    myReservations: { render: renderMyReservations, mount: mountMyReservations },
    myPayments: { render: renderMyPayments, mount: mountMyPayments },
    profile: { render: renderProfile, mount: mountProfile },
  };
})();
