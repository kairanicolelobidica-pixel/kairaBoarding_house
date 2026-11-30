(function () {
  'use strict';

  window.BH = window.BH || {};

  const U = window.BH.utils;
  const icon = window.BH.icon;

  const statusStyles = {
    available: 'badge-available',
    reserved: 'badge-reserved',
    occupied: 'badge-occupied',
    maintenance: 'badge-maintenance',
    pending: 'badge-pending',
    approved: 'badge-approved',
    rejected: 'badge-rejected',
    cancelled: 'badge-cancelled',
    completed: 'badge-completed',
    paid: 'badge-paid',
    partial: 'badge-partial',
    unpaid: 'badge-unpaid',
    overdue: 'badge-overdue',
    active: 'badge-approved',
    upcoming: 'badge-reserved',
    inactive: 'badge-cancelled',
  };

  const statusDots = {
    available: 'bg-emerald-500',
    reserved: 'bg-amber-500',
    occupied: 'bg-blue-500',
    maintenance: 'bg-rose-500',
    pending: 'bg-amber-500',
    approved: 'bg-emerald-500',
    rejected: 'bg-rose-500',
    cancelled: 'bg-slate-400',
    completed: 'bg-navy-500',
    paid: 'bg-emerald-500',
    partial: 'bg-teal-500',
    unpaid: 'bg-amber-500',
    overdue: 'bg-rose-500',
    active: 'bg-emerald-500',
    upcoming: 'bg-amber-500',
    inactive: 'bg-slate-400',
  };

  const statTones = {
    navy: 'bg-navy-50 text-navy-700',
    teal: 'bg-teal-50 text-teal-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  function statusBadge(status) {
    const normalized = String(status || '').toLowerCase();
    const style = statusStyles[normalized] || 'badge bg-slate-100 text-slate-600';
    const dot = statusDots[normalized] || 'bg-slate-400';
    return `<span class="${style}"><span class="h-1.5 w-1.5 rounded-full ${dot}"></span>${U.esc(
      U.titleCase(normalized) || 'Unknown',
    )}</span>`;
  }

  function avatar(name, size) {
    const sizes = {
      sm: 'h-8 w-8 text-[11px]',
      md: 'h-10 w-10 text-sm',
      lg: 'h-14 w-14 text-lg',
    };
    const cls = sizes[size] || sizes.md;
    return `<div class="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-700 to-navy-900 font-bold text-white ${cls}" title="${U.attr(
      name || '',
    )}">${U.esc(U.initials(name) || 'U')}</div>`;
  }

  function statCard(opts) {
    const options = opts || {};
    const tone = statTones[options.tone] || statTones.navy;
    return `<div class="card animate-fade-up p-5">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">${U.esc(
            options.label || '',
          )}</p>
          <p class="font-display mt-2 text-[1.75rem] font-semibold leading-none text-navy-900">${options.value}</p>
          ${options.caption ? `<p class="mt-1.5 text-xs text-slate-500">${U.esc(options.caption)}</p>` : ''}
        </div>
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-black/5 ${tone}">
          ${icon(options.icon || 'info', 'h-5 w-5')}
        </div>
      </div>
    </div>`;
  }

  function pageHeader(opts) {
    const options = opts || {};
    return `<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-navy-900 sm:text-[1.7rem]">${U.esc(options.title || '')}</h1>
        ${options.subtitle ? `<p class="mt-1 text-sm text-slate-500">${U.esc(options.subtitle)}</p>` : ''}
      </div>
      ${options.actions ? `<div class="flex flex-wrap items-center gap-2">${options.actions}</div>` : ''}
    </div>`;
  }

  function spinner(label, size) {
    const cls = size || 'h-5 w-5';
    if (label) {
      return `<div class="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
        <svg class="${cls} animate-spin text-teal-600" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
        <p class="text-sm font-medium">${U.esc(label)}</p>
      </div>`;
    }
    return `<svg class="${cls} animate-spin" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;
  }

  function emptyState(opts) {
    const options = opts || {};
    return `<div class="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        ${icon(options.icon || 'inbox', 'h-7 w-7')}
      </div>
      <h3 class="mt-4 text-base font-semibold text-navy-900">${U.esc(options.title || 'Nothing here yet')}</h3>
      ${options.description ? `<p class="mt-1.5 max-w-sm text-sm text-slate-500">${U.esc(options.description)}</p>` : ''}
      ${options.action ? `<div class="mt-5">${options.action}</div>` : ''}
    </div>`;
  }

  function pagination(meta) {
    if (!meta || meta.last_page <= 1) return '';
    const current = meta.current_page;
    const last = meta.last_page;
    const pages = [];
    for (let page = Math.max(1, current - 2); page <= Math.min(last, current + 2); page += 1) {
      pages.push(page);
    }
    return `<div class="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row">
      <p class="text-xs text-slate-500">Showing page <span class="font-semibold text-slate-700">${current}</span> of <span class="font-semibold text-slate-700">${last}</span> \u00b7 ${U.esc(
        String(meta.total),
      )} record${meta.total === 1 ? '' : 's'}</p>
      <div class="flex items-center gap-1">
        <button type="button" class="btn-secondary btn-sm" data-page="${current - 1}" ${
          current <= 1 ? 'disabled' : ''
        }>${icon('chevron-left', 'h-4 w-4')}Previous</button>
        ${pages
          .map(
            (page) =>
              `<button type="button" data-page="${page}" class="h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition ${
                page === current ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }">${page}</button>`,
          )
          .join('')}
        <button type="button" class="btn-secondary btn-sm" data-page="${current + 1}" ${
          current >= last ? 'disabled' : ''
        }>Next${icon('chevron-right', 'h-4 w-4')}</button>
      </div>
    </div>`;
  }

  function fieldError(message) {
    if (!message) return '';
    return `<p class="field-error">${icon('alert-circle', 'h-3.5 w-3.5')}${U.esc(message)}</p>`;
  }

  let chartId = 0;

  function donutChart(data, centerLabel) {
    const items = data || [];
    const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0);
    let offset = 0;
    const segments = items.map((item) => {
      const value = Number(item.value || 0);
      const percentage = total > 0 ? (value / total) * 100 : 0;
      const segment = `${item.color} ${offset}% ${offset + percentage}%`;
      offset += percentage;
      return segment;
    });
    const background = total > 0 ? `conic-gradient(${segments.join(', ')})` : 'conic-gradient(#e7dccd 0% 100%)';

    return `<div class="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <div class="relative h-44 w-44 shrink-0">
        <div class="h-full w-full rounded-full" style="background:${background}"></div>
        <div class="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-white shadow-inner">
          <span class="text-2xl font-bold text-navy-900">${U.formatNumber(total)}</span>
          <span class="text-xs font-medium text-slate-500">${U.esc(centerLabel || 'Rooms')}</span>
        </div>
      </div>
      <div class="w-full max-w-xs space-y-2.5">
        ${items
          .map(
            (item) => `<div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="h-2.5 w-2.5 rounded-full" style="background-color:${item.color}"></span>
                <span class="text-sm text-slate-600">${U.esc(item.label)}</span>
              </div>
              <span class="text-sm font-semibold text-navy-900">${U.formatNumber(item.value)}</span>
            </div>`,
          )
          .join('')}
      </div>
    </div>`;
  }

  function lineChart(data, height) {
    const items = data || [];
    const h = height || 240;
    const width = 680;
    const padding = { top: 24, right: 18, bottom: 36, left: 64 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = h - padding.top - padding.bottom;
    const values = items.map((item) => Number(item.total || 0));
    const max = Math.max.apply(null, values.concat([1]));
    const stepX = items.length > 1 ? chartWidth / (items.length - 1) : 0;
    const points = items.map((item, index) => {
      const x = padding.left + stepX * index;
      const y = padding.top + chartHeight - (Number(item.total || 0) / max) * chartHeight;
      return Object.assign({}, item, { x: x, y: y });
    });
    const line = points.map((point) => `${point.x},${point.y}`).join(' ');
    const area = points.length
      ? `M ${points[0].x} ${padding.top + chartHeight} L ${points
          .map((point) => `${point.x} ${point.y}`)
          .join(' L ')} L ${points[points.length - 1].x} ${padding.top + chartHeight} Z`
      : '';
    const gridValues = [0, 0.25, 0.5, 0.75, 1];
    chartId += 1;
    const gradientId = `income-area-${chartId}`;

    const grid = gridValues
      .map((ratio) => {
        const y = padding.top + chartHeight - ratio * chartHeight;
        const value = max * ratio;
        return `<g>
          <line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="#e7dccd" stroke-width="1" stroke-dasharray="${
            ratio === 0 ? '0' : '4 4'
          }"/>
          <text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" class="fill-slate-400 text-[10px]">${
            value >= 1000 ? `${Math.round(value / 1000)}k` : Math.round(value)
          }</text>
        </g>`;
      })
      .join('');

    const circles = points
      .map(
        (point) => `<g>
          <circle cx="${point.x}" cy="${point.y}" r="4.5" fill="#ffffff" stroke="#a87426" stroke-width="2.5"><title>${U.esc(
            `${point.label}: ${U.formatCurrency(point.total)}`,
          )}</title></circle>
          <text x="${point.x}" y="${h - 12}" text-anchor="middle" class="fill-slate-500 text-[10px] font-medium">${U.esc(
            point.label || '',
          )}</text>
        </g>`,
      )
      .join('');

    return `<div class="w-full"><svg viewBox="0 0 ${width} ${h}" class="w-full" role="img" aria-label="Monthly income chart">
      <defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#a87426" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#a87426" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}
      ${area ? `<path d="${area}" fill="url(#${gradientId})"/>` : ''}
      ${points.length > 1 ? `<polyline points="${line}" fill="none" stroke="#a87426" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${circles}
    </svg></div>`;
  }

  function roomCard(room) {
    const image = U.storageUrl(room.primary_image);
    const bedsCount = room.beds_count || room.capacity || 1;
    const availableBeds = room.available_beds === undefined ? bedsCount : room.available_beds;
    const bedChips = (room.beds || [])
      .map((bed) => {
        const cls =
          bed.status === 'available'
            ? 'bg-emerald-50 text-emerald-700'
            : bed.status === 'maintenance'
              ? 'bg-slate-100 text-slate-500'
              : 'bg-amber-50 text-amber-700';
        return `<span class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${cls}">${icon(
          'bed-double',
          'h-3 w-3',
        )}${U.esc(U.deckLabel(bed.deck))} <span class="opacity-70">\u00b7 ${U.esc(bed.status)}</span></span>`;
      })
      .join('');
    const amenityChips = (room.amenities || [])
      .slice(0, 3)
      .map(
        (amenity) =>
          `<span class="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">${U.esc(amenity)}</span>`,
      )
      .join('');
    const extraAmenities =
      (room.amenities || []).length > 3
        ? `<span class="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">+${
            room.amenities.length - 3
          }</span>`
        : '';

    return `<article class="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_rgba(12,35,27,0.4)]">
      <div class="relative h-52 overflow-hidden bg-navy-900">
        ${
          image
            ? `<img src="${U.attr(image)}" alt="${U.attr(`${room.title} - Room ${room.room_number}`)}" class="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy"/>`
            : `<div class="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 text-navy-300">${icon(
                'building-2',
                'h-10 w-10 opacity-60',
              )}<p class="mt-2 text-xs font-medium uppercase tracking-widest">Room ${U.esc(room.room_number)}</p></div>`
        }
        <div class="absolute inset-x-0 top-0 flex items-start justify-between p-3.5">
          <span class="rounded-lg bg-navy-950/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Room ${U.esc(
            room.room_number,
          )}</span>
          ${statusBadge(room.status)}
        </div>
        <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/80 to-transparent px-4 pb-3.5 pt-10">
          <p class="text-xs font-medium text-navy-100">${U.esc(room.room_type)} room</p>
        </div>
      </div>
      <div class="p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 class="line-clamp-1 font-display text-[1.05rem] font-semibold text-navy-900">${U.esc(room.title)}</h3>
          <p class="shrink-0 font-display text-lg font-semibold text-teal-700">${U.formatCurrency(
            room.monthly_price,
          )}<span class="font-sans text-[11px] font-medium text-slate-400">/mo</span></p>
        </div>
        <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">${U.esc(
          room.description || 'Comfortable and well-maintained room.',
        )}</p>
        <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500">
          <span class="inline-flex items-center gap-1.5">${icon('users', 'h-3.5 w-3.5 text-slate-400')}Up to ${
            room.capacity
          } ${room.capacity === 1 ? 'person' : 'people'}</span>
          <span class="inline-flex items-center gap-1.5">${icon(
            'bed-double',
            'h-3.5 w-3.5 text-slate-400',
          )}${availableBeds} of ${bedsCount} ${bedsCount === 1 ? 'bed' : 'beds'} available</span>
          <span class="inline-flex items-center gap-1.5">${U.esc(room.room_type)}</span>
        </div>
        ${bedChips ? `<div class="mt-3 flex flex-wrap gap-1.5">${bedChips}</div>` : ''}
        ${amenityChips ? `<div class="mt-3 flex flex-wrap gap-1.5">${amenityChips}${extraAmenities}</div>` : ''}
        <a href="#/rooms/${room.id}" class="mt-4 flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-navy-900 transition group-hover:border-navy-900 group-hover:bg-navy-900 group-hover:text-white">View room details ${icon(
          'arrow-up-right',
          'h-4 w-4',
        )}</a>
      </div>
    </article>`;
  }

  // ---------------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------------
  function toast(type, message) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const tone =
      type === 'error'
        ? { cls: 'toast-error', icon: 'alert-circle' }
        : type === 'info'
          ? { cls: 'toast-info', icon: 'info' }
          : { cls: 'toast-success', icon: 'circle-check' };
    const node = document.createElement('div');
    node.className = `toast ${tone.cls}`;
    node.innerHTML = `<span class="toast-icon">${icon(tone.icon, 'h-5 w-5')}</span><p class="toast-message">${U.esc(
      message,
    )}</p>`;
    node.addEventListener('click', () => node.remove());
    root.appendChild(node);
    window.setTimeout(() => node.remove(), 4500);
  }

  // ---------------------------------------------------------------------------
  // Modals
  // ---------------------------------------------------------------------------
  function modalMarkup(opts) {
    const options = opts || {};
    return `<div class="modal-backdrop" data-modal-backdrop>
      <div class="modal-panel modal-${options.size || 'md'}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div>
            <h2 class="text-lg font-semibold text-navy-900">${U.esc(options.title || '')}</h2>
            ${
              options.description
                ? `<p class="mt-1 text-sm text-slate-500">${U.esc(options.description)}</p>`
                : ''
            }
          </div>
          <button type="button" class="modal-close" data-modal-close aria-label="Close dialog">${icon(
            'x',
            'h-5 w-5',
          )}</button>
        </div>
        <div class="modal-body scrollbar-thin">${options.body || ''}</div>
        ${options.footer ? `<div class="modal-foot">${options.footer}</div>` : ''}
      </div>
    </div>`;
  }

  function bindModal(root, onClose, ctx) {
    const close = () => {
      if (typeof onClose === 'function') onClose();
    };
    root.querySelectorAll('[data-modal-close]').forEach((button) => {
      button.addEventListener('click', close);
    });
    const backdrop = root.querySelector('[data-modal-backdrop]');
    if (backdrop) {
      backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) close();
      });
    }
    const onKey = (event) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    if (ctx && typeof ctx.onCleanup === 'function') {
      ctx.onCleanup(() => {
        document.removeEventListener('keydown', onKey);
        document.body.classList.remove('modal-open');
      });
    }
  }

  function confirmDialog(opts) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) {
        resolve(window.confirm((opts && opts.message) || 'Are you sure?'));
        return;
      }
      const options = opts || {};
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        root.innerHTML = '';
        document.body.classList.remove('modal-open');
        document.removeEventListener('keydown', onKey);
        resolve(value);
      };
      const onKey = (event) => {
        if (event.key === 'Escape') finish(false);
      };
      root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-panel modal-sm" role="dialog" aria-modal="true">
          <div class="modal-head">
            <div><h2 class="text-lg font-semibold text-navy-900">${U.esc(options.title || 'Are you sure?')}</h2></div>
            <button type="button" class="modal-close" data-confirm-cancel aria-label="Close dialog">${icon(
              'x',
              'h-5 w-5',
            )}</button>
          </div>
          <div class="modal-body">
            <div class="flex gap-4">
              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">${icon(
                'alert-triangle',
                'h-5 w-5',
              )}</div>
              <p class="pt-1 text-sm leading-relaxed text-slate-600">${U.esc(options.message || '')}</p>
            </div>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn-secondary" data-confirm-cancel>${U.esc(
              options.cancelLabel || 'Cancel',
            )}</button>
            <button type="button" class="${
              options.variant === 'teal' ? 'btn-teal' : 'btn-danger'
            }" data-confirm-ok>${U.esc(options.confirmLabel || 'Confirm')}</button>
          </div>
        </div>
      </div>`;
      const backdrop = root.querySelector('[data-modal-backdrop]');
      backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) finish(false);
      });
      root.querySelectorAll('[data-confirm-cancel]').forEach((button) => {
        button.addEventListener('click', () => finish(false));
      });
      root.querySelector('[data-confirm-ok]').addEventListener('click', () => finish(true));
      document.addEventListener('keydown', onKey);
      document.body.classList.add('modal-open');
    });
  }

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------
  function notificationsWidget() {
    return `<div class="notif-wrap" data-notif>
      <button type="button" class="notif-button" data-notif-toggle aria-label="Notifications">
        ${icon('bell', 'h-5 w-5')}
        <span class="notif-count hidden" data-notif-count></span>
      </button>
      <div class="notif-panel hidden" data-notif-panel></div>
    </div>`;
  }

  function mountNotifications(scope, ctx) {
    const wrap = scope.querySelector('[data-notif]');
    if (!wrap) return;
    const toggle = wrap.querySelector('[data-notif-toggle]');
    const panel = wrap.querySelector('[data-notif-panel]');
    const countEl = wrap.querySelector('[data-notif-count]');
    let open = false;
    let data = { data: [], unread_count: 0 };

    function refreshCount() {
      try {
        const unread = window.BH.api.notifications.unreadCount();
        countEl.textContent = unread > 9 ? '9+' : String(unread);
        countEl.classList.toggle('hidden', unread <= 0);
      } catch (error) {
        countEl.classList.add('hidden');
      }
    }

    function renderPanel() {
      const unread = data.unread_count || 0;
      panel.innerHTML = `<div class="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <p class="text-sm font-semibold text-navy-900">Notifications</p>
          <p class="text-xs text-slate-500">${unread} unread</p>
        </div>
        ${
          unread > 0
            ? `<button type="button" class="btn-ghost btn-sm text-teal-700" data-notif-readall>${icon(
                'check-check',
                'h-4 w-4',
              )}Mark all read</button>`
            : ''
        }
      </div>
      <div class="scrollbar-thin max-h-96 overflow-y-auto">
        ${
          data.data.length === 0
            ? '<p class="px-4 py-10 text-center text-sm text-slate-500">You have no notifications yet.</p>'
            : data.data
                .map(
                  (notification) => `<button type="button" class="block w-full border-b border-slate-100 px-4 py-3 text-left transition last:border-b-0 hover:bg-slate-50 ${
                    notification.read_at ? 'opacity-70' : ''
                  }" data-notif-read="${notification.id}">
                    <div class="flex items-start gap-2">
                      ${
                        notification.read_at
                          ? ''
                          : '<span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-500"></span>'
                      }
                      <div class="min-w-0">
                        <p class="truncate text-sm font-semibold text-navy-900">${U.esc(notification.title)}</p>
                        <p class="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">${U.esc(
                          notification.message,
                        )}</p>
                        <p class="mt-1 text-[11px] text-slate-400">${U.formatDateTime(notification.created_at)}</p>
                      </div>
                    </div>
                  </button>`,
                )
                .join('')
        }
      </div>`;
      const readAll = panel.querySelector('[data-notif-readall]');
      if (readAll) {
        readAll.addEventListener('click', () => {
          try {
            window.BH.api.notifications.markAllRead();
            load();
          } catch (error) {
            toast('error', error.message || 'Could not update notifications.');
          }
        });
      }
      panel.querySelectorAll('[data-notif-read]').forEach((button) => {
        button.addEventListener('click', () => {
          const id = button.getAttribute('data-notif-read');
          const item = data.data.find((notification) => String(notification.id) === String(id));
          if (!item || item.read_at) return;
          try {
            window.BH.api.notifications.markRead(id);
            load();
          } catch (error) {
            toast('error', error.message || 'Could not update notification.');
          }
        });
      });
    }

    function load() {
      try {
        data = window.BH.api.notifications.list();
      } catch (error) {
        data = { data: [], unread_count: 0 };
      }
      renderPanel();
      refreshCount();
    }

    function closePanel() {
      open = false;
      panel.classList.add('hidden');
    }

    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      open = !open;
      if (open) {
        load();
        panel.classList.remove('hidden');
      } else {
        closePanel();
      }
    });

    const onDocClick = (event) => {
      if (!wrap.contains(event.target)) closePanel();
    };
    document.addEventListener('mousedown', onDocClick);
    if (ctx && typeof ctx.onCleanup === 'function') {
      ctx.onCleanup(() => document.removeEventListener('mousedown', onDocClick));
    }

    load();
  }

  function errorMessage(error) {
    if (!error) return 'Something went wrong.';
    return error.message || 'Something went wrong.';
  }

  window.BH.ui = {
    statusBadge,
    avatar,
    statCard,
    pageHeader,
    spinner,
    emptyState,
    pagination,
    fieldError,
    donutChart,
    lineChart,
    roomCard,
    toast: {
      success: (message) => toast('success', message),
      error: (message) => toast('error', message),
      info: (message) => toast('info', message),
    },
    modalMarkup,
    bindModal,
    confirmDialog,
    notificationsWidget,
    mountNotifications,
    errorMessage,
  };
})();
