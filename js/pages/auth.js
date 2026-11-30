(function () {
  'use strict';

  window.BH = window.BH || {};
  window.BH.pages = window.BH.pages || {};

  const U = window.BH.utils;
  const ui = window.BH.ui;
  const icon = window.BH.icon;

  const state = {
    login: { form: { email: '', password: '' }, showPassword: false, error: '' },
    register: {
      form: { name: '', email: '', phone: '', password: '', password_confirmation: '' },
      showPassword: false,
      errors: {},
      error: '',
    },
    adminLogin: { form: { email: '', password: '' }, showPassword: false, error: '' },
  };

  function renderLogin() {
    const current = state.login;
    return `<div class="animate-fade-up">
      <div class="mb-8">
        <p class="text-sm font-semibold text-teal-600">Tenant portal</p>
        <h1 class="mt-2 text-3xl font-bold text-navy-900">Welcome back</h1>
        <p class="mt-2 text-sm text-slate-500">Sign in to manage your reservations and monthly payments.</p>
      </div>

      ${
        current.error
          ? `<div class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
              current.error,
            )}</div>`
          : ''
      }

      <form data-login-form class="space-y-4">
        <div>
          <label for="email" class="label">Email address</label>
          <div class="relative">
            ${icon('mail', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input id="email" name="email" type="email" autocomplete="email" required value="${U.attr(
              current.form.email,
            )}" class="input pl-10" placeholder="you@example.com"/>
          </div>
        </div>

        <div>
          <label for="password" class="label">Password</label>
          <div class="relative">
            ${icon('lock', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input id="password" name="password" type="${
              current.showPassword ? 'text' : 'password'
            }" autocomplete="current-password" required value="${U.attr(
              current.form.password,
            )}" class="input px-10" placeholder="Enter your password"/>
            <button type="button" data-login-toggle class="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600" aria-label="${
              current.showPassword ? 'Hide password' : 'Show password'
            }">${icon(current.showPassword ? 'eye-off' : 'eye', 'h-4 w-4')}</button>
          </div>
        </div>

        <button type="submit" class="btn-teal w-full py-3">Sign in ${icon('arrow-right', 'h-4 w-4')}</button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-500">Don't have an account? <a href="#/register" class="font-semibold text-teal-700 hover:text-teal-800">Create one now</a></p>

      <div class="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div class="flex items-start gap-3">
          ${icon('shield-check', 'mt-0.5 h-5 w-5 shrink-0 text-navy-600')}
          <div>
            <p class="text-xs font-semibold text-navy-900">Administrator?</p>
            <p class="mt-0.5 text-xs text-slate-500">Use the secure admin portal to manage the property. <a href="#/admin/login" class="font-semibold text-teal-700 hover:text-teal-800">Go to admin login</a></p>
          </div>
        </div>
      </div>
    </div>`;
  }

  function mountLogin(root, ctx) {
    const current = state.login;
    const form = root.querySelector('[data-login-form]');
    if (form) {
      form.addEventListener('input', (event) => {
        if (event.target.name) current.form[event.target.name] = event.target.value;
      });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.error = '';
        try {
          const result = window.BH.api.auth.login(current.form.email, current.form.password);
          ui.toast.success(`Welcome back, ${result.user.name.split(' ')[0]}!`);
          const from = ctx.query.from || '';
          ctx.navigate(result.user.role === 'admin' ? '/admin' : from || '/dashboard', true);
        } catch (err) {
          current.error = ui.errorMessage(err);
          ctx.rerender();
        }
      });
    }
    const toggle = root.querySelector('[data-login-toggle]');
    if (toggle) {
      toggle.addEventListener('click', () => {
        current.showPassword = !current.showPassword;
        ctx.rerender();
      });
    }
  }

  function renderRegister() {
    const current = state.register;
    const form = current.form;
    return `<div class="animate-fade-up">
      <div class="mb-7">
        <p class="text-sm font-semibold text-teal-600">Join the community</p>
        <h1 class="mt-2 text-3xl font-bold text-navy-900">Create your account</h1>
        <p class="mt-2 text-sm text-slate-500">Register to browse rooms and submit reservation requests.</p>
      </div>

      ${
        current.error && !Object.keys(current.errors || {}).length
          ? `<div class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
              current.error,
            )}</div>`
          : ''
      }

      <form data-register-form class="space-y-4">
        <div>
          <label for="name" class="label">Full name</label>
          <div class="relative">
            ${icon('user-round', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input id="name" name="name" type="text" required value="${U.attr(
              form.name,
            )}" class="input pl-10" placeholder="Juan Dela Cruz"/>
          </div>
          ${current.errors.name ? ui.fieldError(current.errors.name[0]) : ''}
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="email" class="label">Email address</label>
            <div class="relative">
              ${icon('mail', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
              <input id="email" name="email" type="email" required value="${U.attr(
                form.email,
              )}" class="input pl-10" placeholder="you@example.com"/>
            </div>
            ${current.errors.email ? ui.fieldError(current.errors.email[0]) : ''}
          </div>
          <div>
            <label for="phone" class="label">Phone number</label>
            <div class="relative">
              ${icon('phone', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
              <input id="phone" name="phone" type="tel" required value="${U.attr(
                form.phone,
              )}" class="input pl-10" placeholder="0917 123 4567"/>
            </div>
            ${current.errors.phone ? ui.fieldError(current.errors.phone[0]) : ''}
          </div>
        </div>

        <div>
          <label for="password" class="label">Password</label>
          <div class="relative">
            ${icon('lock', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input id="password" name="password" type="${
              current.showPassword ? 'text' : 'password'
            }" required minlength="8" value="${U.attr(
              form.password,
            )}" class="input px-10" placeholder="At least 8 characters"/>
            <button type="button" data-register-toggle class="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600" aria-label="${
              current.showPassword ? 'Hide password' : 'Show password'
            }">${icon(current.showPassword ? 'eye-off' : 'eye', 'h-4 w-4')}</button>
          </div>
          ${current.errors.password ? ui.fieldError(current.errors.password[0]) : ''}
          <p class="mt-1.5 text-xs text-slate-400">Use at least 8 characters with letters and numbers.</p>
        </div>

        <div>
          <label for="password_confirmation" class="label">Confirm password</label>
          <div class="relative">
            ${icon('lock', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
            <input id="password_confirmation" name="password_confirmation" type="${
              current.showPassword ? 'text' : 'password'
            }" required value="${U.attr(form.password_confirmation)}" class="input pl-10" placeholder="Re-enter your password"/>
          </div>
        </div>

        <button type="submit" class="btn-teal w-full py-3">Create account ${icon('arrow-right', 'h-4 w-4')}</button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-500">Already have an account? <a href="#/login" class="font-semibold text-teal-700 hover:text-teal-800">Sign in</a></p>
    </div>`;
  }

  function mountRegister(root, ctx) {
    const current = state.register;
    const form = root.querySelector('[data-register-form]');
    if (form) {
      form.addEventListener('input', (event) => {
        if (event.target.name) current.form[event.target.name] = event.target.value;
      });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.errors = {};
        current.error = '';
        try {
          window.BH.api.auth.register(current.form);
          ui.toast.success('Your account has been created. Welcome!');
          ctx.navigate('/dashboard', true);
        } catch (err) {
          current.error = ui.errorMessage(err);
          current.errors = err.errors || {};
          ctx.rerender();
        }
      });
    }
    const toggle = root.querySelector('[data-register-toggle]');
    if (toggle) {
      toggle.addEventListener('click', () => {
        current.showPassword = !current.showPassword;
        ctx.rerender();
      });
    }
  }

  function renderAdminLogin() {
    const current = state.adminLogin;
    return `<div class="flex min-h-screen items-center justify-center bg-navy-900 px-4 py-10">
      <div class="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(200,145,47,0.2),transparent_35%),radial-gradient(circle_at_85%_80%,rgba(109,154,131,0.22),transparent_40%)]"></div>

      <div class="relative z-10 w-full max-w-md">
        <div class="mb-6 flex items-center justify-between">
          <a href="#/" class="inline-flex items-center gap-2 text-sm font-medium text-navy-200 transition hover:text-white">${icon(
            'arrow-left',
            'h-4 w-4',
          )}Back to site</a>
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-teal-200">${icon(
            'shield-check',
            'h-3.5 w-3.5',
          )}Secure portal</span>
        </div>

        <div class="animate-fade-up rounded-2xl border border-white/10 bg-white p-7 shadow-2xl sm:p-8">
          <div class="mb-7 flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-teal-300">${icon(
              'shield-check',
              'h-5 w-5',
            )}</div>
            <div>
              <h1 class="text-xl font-bold text-navy-900">Administrator Login</h1>
              <p class="text-xs text-slate-500">Authorized personnel only</p>
            </div>
          </div>

          ${
            current.error
              ? `<div class="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${U.esc(
                  current.error,
                )}</div>`
              : ''
          }

          <form data-admin-login-form class="space-y-4">
            <div>
              <label for="admin-email" class="label">Email address</label>
              <div class="relative">
                ${icon('mail', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
                <input id="admin-email" name="email" type="email" autocomplete="email" required value="${U.attr(
                  current.form.email,
                )}" class="input pl-10" placeholder="admin@example.com"/>
              </div>
            </div>
            <div>
              <label for="admin-password" class="label">Password</label>
              <div class="relative">
                ${icon('lock', 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400')}
                <input id="admin-password" name="password" type="${
                  current.showPassword ? 'text' : 'password'
                }" autocomplete="current-password" required value="${U.attr(
                  current.form.password,
                )}" class="input px-10" placeholder="Enter your password"/>
                <button type="button" data-admin-toggle class="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600" aria-label="${
                  current.showPassword ? 'Hide password' : 'Show password'
                }">${icon(current.showPassword ? 'eye-off' : 'eye', 'h-4 w-4')}</button>
              </div>
            </div>
            <button type="submit" class="btn-primary w-full py-3">Sign in to console ${icon(
              'arrow-right',
              'h-4 w-4',
            )}</button>
          </form>

          <div class="mt-6 border-t border-slate-200 pt-5 text-center">
            <p class="text-xs text-slate-500">Are you a tenant? <a href="#/login" class="font-semibold text-teal-700 hover:text-teal-800">Use the tenant login</a></p>
          </div>
        </div>

        <p class="mt-5 text-center text-xs text-navy-400">Access is restricted to administrator accounts. All activity is recorded.</p>
      </div>
    </div>`;
  }

  function mountAdminLogin(root, ctx) {
    const current = state.adminLogin;
    const form = root.querySelector('[data-admin-login-form]');
    if (form) {
      form.addEventListener('input', (event) => {
        if (event.target.name) current.form[event.target.name] = event.target.value;
      });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        current.error = '';
        try {
          window.BH.api.auth.loginAdmin(current.form.email, current.form.password);
          ui.toast.success('Welcome to the administrator console.');
          ctx.navigate('/admin', true);
        } catch (err) {
          current.error = ui.errorMessage(err);
          ctx.rerender();
        }
      });
    }
    const toggle = root.querySelector('[data-admin-toggle]');
    if (toggle) {
      toggle.addEventListener('click', () => {
        current.showPassword = !current.showPassword;
        ctx.rerender();
      });
    }
  }

  window.BH.pages.auth = {
    login: { render: renderLogin, mount: mountLogin },
    register: { render: renderRegister, mount: mountRegister },
    adminLogin: { render: renderAdminLogin, mount: mountAdminLogin },
  };
})();
