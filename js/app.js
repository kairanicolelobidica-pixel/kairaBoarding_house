(function () {
  'use strict';

  const BH = window.BH;
  const U = BH.utils;
  const ui = BH.ui;
  const icon = BH.icon;
  const root = document.getElementById('app');
  let cleanups = [];
  let rendering = false;

  function setCleanup(fn) {
    cleanups.push(fn);
  }

  function runCleanups() {
    cleanups.forEach((fn) => {
      try {
        fn();
      } catch (error) {
        // Ignore cleanup errors from replaced views.
      }
    });
    cleanups = [];
  }

  function currentLocation() {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const question = raw.indexOf('?');
    const path = question === -1 ? raw : raw.slice(0, question);
    const search = question === -1 ? '' : raw.slice(question);
    return {
      path: path || '/',
      query: U.parseQuery(search),
    };
  }

  function navigate(to, replace) {
    const hash = `#${to.startsWith('/') ? to : `/${to}`}`;
    if (replace) {
      window.history.replaceState(null, '', hash);
      render();
    } else if (window.location.hash === hash) {
      render();
    } else {
      window.location.hash = hash;
    }
  }

  function navClass(active) {
    return `rounded-xl px-3 py-2 text-sm font-medium transition ${
      active ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
    }`;
  }

  function userLayout(content, ctx) {
    const user = ctx.user;
    const isTenant = user && user.role === 'tenant';
    const isAdmin = user && user.role === 'admin';
    const settings = ctx.settings || {};
    const links = [
      { label: 'Home', to: '/', iconName: 'home', end: true },
      { label: 'Available Rooms', to: '/rooms', iconName: 'building-2' },
    ];
    if (isTenant) {
      links.push(
        { label: 'My Dashboard', to: '/dashboard', iconName: 'layout-dashboard' },
        { label: 'My Reservations', to: '/my-reservations', iconName: 'calendar-check-2' },
        { label: 'My Payments', to: '/my-payments', iconName: 'wallet' },
      );
    }

    const isActive = (link) =>
      link.end ? ctx.path === link.to : ctx.path === link.to || ctx.path.startsWith(`${link.to}/`);

    const desktopLinks = links
      .map(
        (link) =>
          `<a href="#${link.to}" class="${navClass(isActive(link))}">${U.esc(link.label)}</a>`,
      )
      .join('');

    const mobileLinks = links
      .map(
        (link) =>
          `<a href="#${link.to}" data-user-menu-close class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
            isActive(link) ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }">${icon(link.iconName, 'h-4 w-4')}${U.esc(link.label)}</a>`,
      )
      .join('');

    return `<div class="flex min-h-screen flex-col bg-slate-50">
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div class="page-shell flex h-16 items-center justify-between gap-4">
          <a href="#/" class="flex min-w-0 items-center gap-2.5">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-teal-300 shadow-sm ring-1 ring-teal-300/20">${icon(
              'building-2',
              'h-5 w-5',
            )}</div>
            <div class="min-w-0 leading-tight">
              <p class="truncate text-sm font-bold text-navy-900 sm:text-base">${U.esc(
                settings.boarding_house_name || 'Boarding House',
              )}</p>
              <p class="hidden text-[11px] text-slate-500 sm:block">Boarding House</p>
            </div>
          </a>

          <nav class="hidden items-center gap-1 lg:flex">${desktopLinks}</nav>

          <div class="flex items-center gap-2">
            ${user ? ui.notificationsWidget() : ''}
            ${
              !user
                ? `<div class="hidden items-center gap-2 sm:flex">
                    <a href="#/login" class="btn-ghost btn-sm">${icon('log-in', 'h-4 w-4')}Login</a>
                    <a href="#/register" class="btn-teal btn-sm">Create account</a>
                  </div>`
                : ''
            }
            ${
              isTenant
                ? `<a href="#/profile" class="hidden items-center gap-2 rounded-xl border border-slate-200 py-1.5 pl-1.5 pr-3 transition hover:bg-slate-50 sm:flex">
                    ${ui.avatar(user.name, 'sm')}
                    <span class="max-w-[120px] truncate text-xs font-semibold text-navy-900">${U.esc(
                      user.name,
                    )}</span>
                  </a>`
                : ''
            }
            ${
              isAdmin
                ? `<a href="#/admin" class="btn-primary btn-sm hidden sm:inline-flex">${icon(
                    'layout-dashboard',
                    'h-4 w-4',
                  )}Admin Panel</a>`
                : ''
            }
            ${
              user
                ? `<button type="button" data-logout class="hidden rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 sm:block" title="Logout" aria-label="Logout">${icon(
                    'log-out',
                    'h-4 w-4',
                  )}</button>`
                : ''
            }
            <button type="button" data-user-menu-toggle class="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Toggle navigation">${icon(
              'menu',
              'h-5 w-5',
            )}</button>
          </div>
        </div>

        <div id="user-mobile-nav" class="animate-fade-in hidden border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav class="space-y-1">
            ${mobileLinks}
            ${
              isTenant
                ? `<a href="#/profile" data-user-menu-close class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    ctx.path === '/profile' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }">${icon('user-round', 'h-4 w-4')}My Profile</a>`
                : ''
            }
            ${
              isAdmin
                ? `<a href="#/admin" data-user-menu-close class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">${icon(
                    'layout-dashboard',
                    'h-4 w-4',
                  )}Admin Panel</a>`
                : ''
            }
            ${
              !user
                ? `<div class="grid grid-cols-2 gap-2 pt-2"><a href="#/login" data-user-menu-close class="btn-secondary btn-sm">Login</a><a href="#/register" data-user-menu-close class="btn-teal btn-sm">Create account</a></div>`
                : ''
            }
            ${
              user
                ? `<button type="button" data-logout class="btn-danger btn-sm mt-2 w-full">${icon(
                    'log-out',
                    'h-4 w-4',
                  )}Logout</button>`
                : ''
            }
          </nav>
        </div>
      </header>

      <main class="flex-1">${content}</main>

      <footer class="mt-auto bg-navy-900 text-navy-200">
        <div class="page-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div class="lg:col-span-2">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-navy-950">${icon(
                'building-2',
                'h-5 w-5',
              )}</div>
              <div>
                <p class="text-base font-bold text-white">${U.esc(
                  settings.boarding_house_name || 'Boarding House',
                )}</p>
                <p class="text-xs text-navy-300">${U.esc(settings.tagline || '')}</p>
              </div>
            </div>
            <p class="mt-4 max-w-md text-sm leading-relaxed text-navy-300">${U.esc(
              settings.description || '',
            )}</p>
          </div>
          <div>
            <h3 class="text-sm font-semibold uppercase tracking-wider text-white">Explore</h3>
            <ul class="mt-4 space-y-2.5 text-sm">
              <li><a href="#/" class="transition hover:text-teal-300">Home</a></li>
              <li><a href="#/rooms" class="transition hover:text-teal-300">Available Rooms</a></li>
              ${
                isTenant
                  ? `<li><a href="#/my-reservations" class="transition hover:text-teal-300">My Reservations</a></li>
                     <li><a href="#/my-payments" class="transition hover:text-teal-300">My Payments</a></li>`
                  : ''
              }
            </ul>
          </div>
          <div>
            <h3 class="text-sm font-semibold uppercase tracking-wider text-white">Contact</h3>
            <ul class="mt-4 space-y-3 text-sm">
              <li class="flex items-start gap-2.5">${icon(
                'map-pin',
                'mt-0.5 h-4 w-4 shrink-0 text-teal-400',
              )}<span>${U.esc(settings.address || 'Address not set')}</span></li>
              <li class="flex items-center gap-2.5">${icon(
                'phone',
                'h-4 w-4 shrink-0 text-teal-400',
              )}<span>${U.esc(settings.contact_phone || 'Phone not set')}</span></li>
              <li class="flex items-center gap-2.5">${icon(
                'mail',
                'h-4 w-4 shrink-0 text-teal-400',
              )}<span>${U.esc(settings.contact_email || 'Email not set')}</span></li>
            </ul>
          </div>
        </div>
        <div class="border-t border-white/10">
          <div class="page-shell flex flex-col items-center justify-between gap-2 py-5 text-xs text-navy-400 sm:flex-row">
            <p>\u00a9 ${new Date().getFullYear()} ${U.esc(
              settings.boarding_house_name || 'Boarding House',
            )}. All rights reserved.</p>
            <p>Boarding House Management System</p>
          </div>
        </div>
      </footer>
    </div>`;
  }

  function adminLayout(content, ctx) {
    const user = ctx.user;
    const settings = ctx.settings || {};
    const navigation = [
      { label: 'Dashboard', to: '/admin', iconName: 'layout-dashboard', end: true },
      { label: 'Room Management', to: '/admin/rooms', iconName: 'bed-double' },
      { label: 'Reservations', to: '/admin/reservations', iconName: 'calendar-check-2' },
      { label: 'Tenants', to: '/admin/tenants', iconName: 'users' },
      { label: 'Payments', to: '/admin/payments', iconName: 'wallet' },
      { label: 'Reports', to: '/admin/reports', iconName: 'bar-chart-3' },
      { label: 'Settings', to: '/admin/settings', iconName: 'settings' },
    ];
    const titles = [
      { pattern: /^\/admin\/rooms/, title: 'Room Management' },
      { pattern: /^\/admin\/reservations/, title: 'Reservations' },
      { pattern: /^\/admin\/tenants/, title: 'Tenants' },
      { pattern: /^\/admin\/payments/, title: 'Payments' },
      { pattern: /^\/admin\/reports/, title: 'Reports' },
      { pattern: /^\/admin\/settings/, title: 'Settings' },
      { pattern: /^\/admin/, title: 'Dashboard' },
    ];
    const pageTitle = (titles.find((item) => item.pattern.test(ctx.path)) || {}).title || 'Dashboard';

    const sidebar = `<div class="flex h-full flex-col bg-navy-900">
      <div class="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <a href="#/admin" class="flex min-w-0 items-center gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-navy-950">${icon(
            'building-2',
            'h-5 w-5',
          )}</div>
          <div class="min-w-0">
            <p class="truncate text-[13px] font-bold text-white" title="${U.attr(
              settings.boarding_house_name || '',
            )}">${U.esc(settings.boarding_house_name || 'Boarding House')}</p>
            <p class="text-[11px] text-navy-300">Admin Console</p>
          </div>
        </a>
        <button type="button" data-sidebar-close class="rounded-lg p-1.5 text-navy-200 hover:bg-white/10 lg:hidden" aria-label="Close sidebar">${icon(
          'x',
          'h-5 w-5',
        )}</button>
      </div>
      <div class="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
        <p class="px-3.5 pb-2 text-[10px] font-semibold uppercase tracking-widest text-navy-400">Management</p>
        <nav class="space-y-1">
          ${navigation
            .map((item) => {
              const active = item.end ? ctx.path === item.to : ctx.path === item.to || ctx.path.startsWith(`${item.to}/`);
              return `<a href="#${item.to}" class="nav-link ${active ? 'nav-link-active' : ''}">${icon(
                item.iconName,
                'h-[18px] w-[18px]',
              )}${U.esc(item.label)}</a>`;
            })
            .join('')}
        </nav>
        <div class="mt-6 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <p class="text-xs font-semibold text-white">Room availability</p>
          <p class="mt-1 text-[11px] leading-relaxed text-navy-300">Room statuses update automatically from approved reservations and lease dates.</p>
          <a href="#/admin/rooms" class="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200">Review rooms ${icon(
            'external-link',
            'h-3 w-3',
          )}</a>
        </div>
      </div>
      <div class="border-t border-white/10 p-3">
        <div class="flex items-center gap-3 rounded-xl px-2 py-2">
          ${ui.avatar(user ? user.name : '', 'sm')}
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-white">${U.esc(user ? user.name : '')}</p>
            <p class="truncate text-[11px] text-navy-300">Administrator</p>
          </div>
        </div>
        <button type="button" data-logout class="mt-1 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200">${icon(
          'log-out',
          'h-[18px] w-[18px]',
        )}Logout</button>
      </div>
    </div>`;

    return `<div class="min-h-screen bg-slate-100">
      <aside class="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">${sidebar}</aside>
      <div id="admin-sidebar-mobile" class="fixed inset-0 z-40 hidden lg:hidden">
        <div data-sidebar-close class="absolute inset-0 bg-navy-950/60 backdrop-blur-sm"></div>
        <aside class="animate-fade-in absolute inset-y-0 left-0 w-72 shadow-2xl">${sidebar}</aside>
      </div>
      <div class="lg:pl-64">
        <header class="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div class="flex items-center gap-3">
            <button type="button" data-sidebar-open class="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Open sidebar">${icon(
              'menu',
              'h-5 w-5',
            )}</button>
            <div>
              <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Administration</p>
              <p class="text-sm font-semibold text-navy-900">${U.esc(pageTitle)}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 sm:gap-3">
            <a href="#/" class="hidden items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:inline-flex">${icon(
              'external-link',
              'h-3.5 w-3.5',
            )}View site</a>
            ${ui.notificationsWidget()}
            <div class="hidden h-8 w-px bg-slate-200 sm:block"></div>
            <div class="hidden items-center gap-2.5 sm:flex">
              ${ui.avatar(user ? user.name : '', 'sm')}
              <div class="leading-tight">
                <p class="max-w-[140px] truncate text-xs font-semibold text-navy-900">${U.esc(
                  user ? user.name : '',
                )}</p>
                <p class="text-[11px] text-slate-500">Administrator</p>
              </div>
            </div>
          </div>
        </header>
        <main class="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">${content}</main>
      </div>
    </div>`;
  }

  function authLayout(content, ctx) {
    const settings = ctx.settings || {};
    const features = [
      'Browse verified room listings with photos',
      'Reserve your preferred room in minutes',
      'Track your reservations and monthly bills',
    ];
    return `<div class="grid min-h-screen bg-slate-50 lg:grid-cols-[1.05fr_1fr]">
      <div class="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between">
        <div class="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"></div>
        <div class="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-navy-500/30 blur-3xl"></div>
        <div class="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.06),transparent_45%)]"></div>
        <div class="relative z-10 p-10 xl:p-14">
          <a href="#/" class="inline-flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500 text-navy-950 shadow-lg">${icon(
              'building-2',
              'h-6 w-6',
            )}</div>
            <div>
              <p class="text-base font-bold text-white">${U.esc(
                settings.boarding_house_name || 'Boarding House',
              )}</p>
              <p class="text-xs text-navy-200">Property Management System</p>
            </div>
          </a>
        </div>
        <div class="relative z-10 px-10 pb-10 xl:px-14 xl:pb-14">
          <span class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-teal-200">${icon(
            'sparkles',
            'h-3.5 w-3.5',
          )}Your next home starts here</span>
          <h1 class="mt-6 max-w-md text-4xl font-bold leading-tight text-white xl:text-[2.75rem]">Comfortable rooms, simple reservations, stress-free living.</h1>
          <p class="mt-4 max-w-md text-sm leading-relaxed text-navy-200">${U.esc(
            settings.tagline ||
              'Find a room that fits your budget and lifestyle, then reserve it online in just a few clicks.',
          )}</p>
          <ul class="mt-8 space-y-3">
            ${features
              .map(
                (feature) =>
                  `<li class="flex items-center gap-3 text-sm text-navy-100">${icon(
                    'circle-check',
                    'h-4 w-4 shrink-0 text-teal-400',
                  )}${U.esc(feature)}</li>`,
              )
              .join('')}
          </ul>
        </div>
        <div class="relative z-10 border-t border-white/10 px-10 py-5 text-xs text-navy-300 xl:px-14">\u00a9 ${new Date().getFullYear()} ${U.esc(
          settings.boarding_house_name || 'Boarding House',
        )}. All rights reserved.</div>
      </div>
      <div class="flex flex-col">
        <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 lg:hidden">
          <a href="#/" class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">${icon(
              'building-2',
              'h-5 w-5',
            )}</div>
            <span class="text-sm font-bold text-navy-900">${U.esc(
              settings.boarding_house_name || 'Boarding House',
            )}</span>
          </a>
          <a href="#/" class="text-xs font-semibold text-teal-700">Back to site</a>
        </div>
        <div class="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div class="w-full max-w-md">${content}</div>
        </div>
      </div>
    </div>`;
  }

  function notFoundPage() {
    return `<div class="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-6 text-center">
      <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-white">${icon(
        'building-2',
        'h-8 w-8',
      )}</div>
      <p class="mt-6 text-sm font-semibold uppercase tracking-widest text-teal-600">Error 404</p>
      <h1 class="mt-2 text-3xl font-bold text-navy-900 sm:text-4xl">Page not found</h1>
      <p class="mt-3 max-w-md text-sm text-slate-500">The page you are looking for does not exist or may have been moved.</p>
      <a href="#/" class="btn-primary mt-7">${icon('home', 'h-4 w-4')}Back to home</a>
    </div>`;
  }

  function resolveRoute(path) {
    const pages = BH.pages;
    if (path === '/') return { page: pages.public.home, layout: 'user', title: 'Home' };
    if (path === '/rooms') return { page: pages.public.rooms, layout: 'user', title: 'Available Rooms' };
    let match = path.match(/^\/rooms\/(\d+)$/);
    if (match) {
      return {
        page: pages.public.roomDetails,
        layout: 'user',
        title: 'Room Details',
        params: { id: match[1] },
      };
    }
    if (path === '/login') return { page: pages.auth.login, layout: 'auth', title: 'Sign In' };
    if (path === '/register') return { page: pages.auth.register, layout: 'auth', title: 'Create Account' };
    if (path === '/admin/login') return { page: pages.auth.adminLogin, layout: 'plain', title: 'Administrator Login' };

    match = path.match(/^\/reserve\/(\d+)$/);
    if (match) {
      return {
        page: pages.public.reserve,
        layout: 'user',
        title: 'Reserve Room',
        guard: 'tenant',
        params: { roomId: match[1] },
      };
    }
    if (path === '/dashboard') return { page: pages.tenant.dashboard, layout: 'user', title: 'My Dashboard', guard: 'tenant' };
    if (path === '/my-reservations')
      return { page: pages.tenant.myReservations, layout: 'user', title: 'My Reservations', guard: 'tenant' };
    if (path === '/my-payments')
      return { page: pages.tenant.myPayments, layout: 'user', title: 'My Payments', guard: 'tenant' };
    if (path === '/profile') return { page: pages.tenant.profile, layout: 'user', title: 'My Profile', guard: 'tenant' };

    if (path === '/admin') return { page: pages.admin.dashboard, layout: 'admin', title: 'Dashboard', guard: 'admin' };
    match = path.match(/^\/admin\/(rooms|reservations|tenants|payments|reports|settings)$/);
    if (match) {
      return {
        page: pages.admin[match[1]],
        layout: 'admin',
        title: {
          rooms: 'Room Management',
          reservations: 'Reservations',
          tenants: 'Tenants',
          payments: 'Payments',
          reports: 'Reports',
          settings: 'Settings',
        }[match[1]],
        guard: 'admin',
      };
    }

    return { page: null, layout: 'plain', title: 'Page not found' };
  }

  function render() {
    if (rendering) return;
    rendering = true;
    runCleanups();

    const location = currentLocation();
    const user = BH.api.currentUser();
    let settings = {};
    try {
      settings = BH.api.settings.public().settings;
    } catch (error) {
      settings = {};
    }

    const route = resolveRoute(location.path);
    const fullPath = `${location.path}${location.query && Object.keys(location.query).length ? `?${U.buildQuery(location.query)}` : ''}`;

    if (route.guard === 'tenant') {
      if (!user) {
        rendering = false;
        navigate(`/login?from=${encodeURIComponent(fullPath)}`, true);
        return;
      }
      if (user.role !== 'tenant') {
        rendering = false;
        navigate(user.role === 'admin' ? '/admin' : '/', true);
        return;
      }
    }

    if (route.guard === 'admin') {
      if (!user) {
        rendering = false;
        navigate('/admin/login', true);
        return;
      }
      if (user.role !== 'admin') {
        rendering = false;
        navigate(user.role === 'tenant' ? '/dashboard' : '/', true);
        return;
      }
    }

    if (user && (location.path === '/login' || location.path === '/register')) {
      rendering = false;
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', true);
      return;
    }
    if (user && user.role === 'admin' && location.path === '/admin/login') {
      rendering = false;
      navigate('/admin', true);
      return;
    }

    const ctx = {
      path: location.path,
      params: route.params || {},
      query: location.query,
      user: user,
      settings: settings,
      navigate: navigate,
      rerender: render,
      onCleanup: setCleanup,
      setTitle: (title) => {
        document.title = `${title} | ${settings.boarding_house_name || 'Boarding House'}`;
      },
    };

    let pageHtml;
    let pageModule;

    if (!route.page) {
      pageHtml = notFoundPage();
      pageModule = null;
    } else {
      pageModule = route.page;
      pageHtml = pageModule.render(ctx);
    }

    if (route.layout === 'user') {
      root.innerHTML = userLayout(pageHtml, ctx);
    } else if (route.layout === 'admin') {
      root.innerHTML = adminLayout(pageHtml, ctx);
    } else if (route.layout === 'auth') {
      root.innerHTML = authLayout(pageHtml, ctx);
    } else {
      root.innerHTML = pageHtml;
    }

    if (pageModule && typeof pageModule.mount === 'function') {
      pageModule.mount(root, ctx);
    }

    if (user) {
      ui.mountNotifications(root, ctx);
    }

    document.title = `${route.title} | ${settings.boarding_house_name || 'Boarding House'}`;
    window.scrollTo({ top: 0, behavior: 'auto' });
    rendering = false;
  }

  root.addEventListener('click', (event) => {
    const logoutButton = event.target.closest('[data-logout]');
    if (logoutButton) {
      event.preventDefault();
      const adminArea = currentLocation().path.startsWith('/admin');
      BH.api.auth.logout();
      ui.toast.success('You have been logged out.');
      navigate(adminArea ? '/admin/login' : '/', true);
      return;
    }

    const userToggle = event.target.closest('[data-user-menu-toggle]');
    if (userToggle) {
      const panel = document.getElementById('user-mobile-nav');
      if (panel) panel.classList.toggle('hidden');
      return;
    }

    if (event.target.closest('[data-user-menu-close]')) {
      const panel = document.getElementById('user-mobile-nav');
      if (panel) panel.classList.add('hidden');
      return;
    }

    const openSidebar = event.target.closest('[data-sidebar-open]');
    if (openSidebar) {
      const panel = document.getElementById('admin-sidebar-mobile');
      if (panel) panel.classList.remove('hidden');
      return;
    }

    const closeSidebar = event.target.closest('[data-sidebar-close]');
    if (closeSidebar) {
      const panel = document.getElementById('admin-sidebar-mobile');
      if (panel) panel.classList.add('hidden');
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
