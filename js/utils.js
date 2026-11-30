(function () {
  'use strict';

  window.BH = window.BH || {};

  const currencyFormatter = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  });

  const numberFormatter = new Intl.NumberFormat('en-PH');

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function attr(value) {
    return esc(value);
  }

  function toDate(value) {
    if (!value) return null;
    if (value instanceof Date) return new Date(value.getTime());

    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function iso(date) {
    const d = date instanceof Date ? date : toDate(date);
    if (!d) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function todayISO() {
    return iso(new Date());
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function addDays(dateValue, days) {
    const d = toDate(dateValue);
    if (!d) return '';
    d.setDate(d.getDate() + Number(days || 0));
    return iso(d);
  }

  function addMonths(dateValue, months) {
    const d = toDate(dateValue);
    if (!d) return '';

    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + Number(months || 0));
    const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, daysInMonth));
    return iso(d);
  }

  function startOfMonth(dateValue) {
    const d = toDate(dateValue || new Date());
    if (!d) return '';
    return iso(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  function endOfMonth(dateValue) {
    const d = toDate(dateValue || new Date());
    if (!d) return '';
    return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  }

  function monthKey(dateValue) {
    const d = toDate(dateValue);
    if (!d) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }

  function monthStartFromKey(key) {
    return `${key}-01`;
  }

  function diffDays(fromValue, toValue) {
    const from = toDate(fromValue);
    const to = toDate(toValue);
    if (!from || !to) return 0;
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function formatCurrency(value) {
    return currencyFormatter.format(Number(value) || 0);
  }

  function formatNumber(value) {
    return numberFormatter.format(Number(value) || 0);
  }

  function formatDate(value, options) {
    const date = toDate(value);
    if (!date) return '—';
    return date.toLocaleDateString('en-US', Object.assign({ month: 'short', day: 'numeric', year: 'numeric' }, options || {}));
  }

  function formatDateTime(value) {
    const date = toDate(value);
    if (!date) return '—';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function formatMonth(value) {
    const date = toDate(value);
    if (!date) return '—';
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  function formatShortMonth(value) {
    const date = toDate(value);
    if (!date) return '—';
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  function timeAgo(value) {
    const date = toDate(value);
    if (!date) return '';
    const seconds = Math.round((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days}d ago`;
    return formatDate(value);
  }

  function titleCase(value) {
    if (!value) return '';
    return String(value)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function deckLabel(deck) {
    if (deck === 'upper') return 'Upper deck';
    if (deck === 'lower') return 'Lower deck';
    return 'Single bed';
  }

  function initials(name) {
    return String(name || '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  function storageUrl(path) {
    if (!path) return null;
    if (/^(https?:|data:|blob:)/.test(path)) return path;
    if (path.startsWith('assets/')) return path;
    return path.replace(/^\/+/, '');
  }

  function parseQuery(search) {
    const source = search === undefined ? window.location.hash.split('?')[1] || '' : search;
    const params = new URLSearchParams(source.startsWith('?') ? source.slice(1) : source);
    const result = {};
    params.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  function buildQuery(params) {
    const search = new URLSearchParams();
    Object.keys(params || {}).forEach((key) => {
      const value = params[key];
      if (value === null || value === undefined || value === '' || value === 'all') return;
      search.set(key, value);
    });
    return search.toString();
  }

  function toNumber(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback === undefined ? 0 : fallback;
  }

  function downloadCSV(filename, headers, rows) {
    const escapeCell = (cell) => {
      const text = cell === null || cell === undefined ? '' : String(cell);
      if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
      return text;
    };

    const lines = [headers.map(escapeCell).join(',')];
    rows.forEach((row) => lines.push(row.map(escapeCell).join(',')));

    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
  }

  async function readFilesAsDataURLs(files) {
    const list = Array.from(files || []).filter((file) => file && file.type.startsWith('image/'));
    const results = [];
    for (const file of list) {
      results.push(await readFileAsDataURL(file));
    }
    return results;
  }

  function uniqueBy(list, keyFn) {
    const seen = new Set();
    return (list || []).filter((item) => {
      const key = keyFn(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function groupCount(list, keyFn) {
    return (list || []).reduce((acc, item) => {
      const key = keyFn(item);
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }

  function sortBy(list, keyFn, direction) {
    const dir = direction === 'desc' ? -1 : 1;
    return (list || []).slice().sort((a, b) => {
      const av = keyFn(a);
      const bv = keyFn(b);
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });
  }

  function monthRange(count, includeCurrent) {
    const result = [];
    const today = new Date();
    const startOffset = includeCurrent === false ? 1 : 0;
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth() - i - startOffset, 1);
      result.push({
        key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`,
        label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      });
    }
    return result;
  }

  function debounce(fn, wait) {
    let timer;
    return function debounced() {
      const args = arguments;
      const context = this;
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(context, args), wait);
    };
  }

  function monthInputValue(dateValue) {
    const d = toDate(dateValue || new Date());
    if (!d) return '';
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }

  function dateInMonth(monthValue, dateValue) {
    if (!monthValue) return dateValue || todayISO();
    const parts = String(monthValue).split('-').map(Number);
    const year = parts[0];
    const month = parts[1];
    if (!year || !month) return dateValue || todayISO();
    const daysInMonth = new Date(year, month, 0).getDate();
    const requestedDay = dateValue ? Number(String(dateValue).slice(8, 10)) : new Date().getDate();
    const day = Math.min(Math.max(1, requestedDay || 1), daysInMonth);
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  function compressImage(file, maxSize, quality) {
    const limit = maxSize || 1280;
    const q = quality === undefined ? 0.82 : quality;

    return readFileAsDataURL(file).then(
      (original) =>
        new Promise((resolve) => {
          const image = new Image();
          image.onload = () => {
            let width = image.naturalWidth || image.width;
            let height = image.naturalHeight || image.height;
            if (!width || !height) {
              resolve(original);
              return;
            }
            const scale = Math.min(1, limit / Math.max(width, height));
            width = Math.round(width * scale);
            height = Math.round(height * scale);

            try {
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const context = canvas.getContext('2d');
              if (!context) {
                resolve(original);
                return;
              }
              context.fillStyle = '#ffffff';
              context.fillRect(0, 0, width, height);
              context.drawImage(image, 0, 0, width, height);
              resolve(canvas.toDataURL('image/jpeg', q));
            } catch (error) {
              resolve(original);
            }
          };
          image.onerror = () => resolve(original);
          image.src = original;
        }),
    );
  }

  window.BH.utils = {
    esc,
    attr,
    iso,
    toDate,
    todayISO,
    nowISO,
    addDays,
    addMonths,
    startOfMonth,
    endOfMonth,
    monthKey,
    monthStartFromKey,
    diffDays,
    formatCurrency,
    formatNumber,
    formatDate,
    formatDateTime,
    formatMonth,
    formatShortMonth,
    timeAgo,
    titleCase,
    deckLabel,
    initials,
    storageUrl,
    parseQuery,
    buildQuery,
    toNumber,
    downloadCSV,
    readFileAsDataURL,
    readFilesAsDataURLs,
    uniqueBy,
    groupCount,
    sortBy,
    monthRange,
    debounce,
    monthInputValue,
    dateInMonth,
    compressImage,
  };
})();
