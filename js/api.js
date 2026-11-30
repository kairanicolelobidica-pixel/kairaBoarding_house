(function () {
  'use strict';

  window.BH = window.BH || {};

  const U = window.BH.utils;
  const DB = window.BH.db;
  const TOKEN_KEY = 'bh_token';
  const USER_KEY = 'bh_user';

  class ApiError extends Error {
    constructor(message, errors) {
      super(message);
      this.name = 'ApiError';
      this.errors = errors || {};
    }
  }

  function fail(message, errors) {
    throw new ApiError(message, errors);
  }

  function state() {
    return DB.getState();
  }

  function save() {
    DB.save();
  }

  function round2(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at,
    };
  }

  function setSession(user) {
    const clean = sanitizeUser(user);
    DB.storage.set(TOKEN_KEY, `static-token-${clean.id}-${Date.now()}`);
    DB.storage.set(USER_KEY, JSON.stringify(clean));
  }

  function clearSession() {
    DB.storage.remove(TOKEN_KEY);
    DB.storage.remove(USER_KEY);
  }

  function currentUser() {
    const raw = DB.storage.get(USER_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      const found = state().users.find((user) => user.id === Number(parsed.id));
      if (!found) {
        clearSession();
        return null;
      }
      return sanitizeUser(found);
    } catch (error) {
      clearSession();
      return null;
    }
  }

  function requireUser(role) {
    const user = currentUser();
    if (!user) fail('Please sign in to continue.');
    if (role && user.role !== role) fail('You do not have permission to perform this action.');
    return state().users.find((row) => row.id === user.id);
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ''));
  }

  function passwordProblem(password) {
    const value = String(password || '');
    if (value.length < 8) return 'The password must be at least 8 characters.';
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
      return 'The password must contain at least one letter and one number.';
    }
    return null;
  }

  function dueDay() {
    const value = Number(state().settings.default_due_day || 5);
    return Math.min(28, Math.max(1, value));
  }

  function dueDateForMonth(monthValue) {
    return U.addDays(U.startOfMonth(monthValue), dueDay() - 1);
  }

  function isOverdue(monthValue) {
    return dueDateForMonth(monthValue) < U.todayISO();
  }

  function refreshOverdueForUser(userId) {
    const today = U.todayISO();
    const currentMonth = U.startOfMonth(today);
    let changed = false;

    state()
      .payments.filter((payment) => payment.user_id === Number(userId) && payment.status === 'unpaid')
      .forEach((payment) => {
        const month = U.startOfMonth(payment.payment_month);
        const monthPassed = month < currentMonth;
        const currentMonthLate = month === currentMonth && U.toDate(today).getDate() > dueDay();
        if (monthPassed || currentMonthLate) {
          payment.status = 'overdue';
          changed = true;
        }
      });

    if (changed) save();
  }

  function refreshOverdueAll() {
    const today = U.todayISO();
    const currentMonth = U.startOfMonth(today);
    let changed = false;

    state()
      .payments.filter((payment) => payment.status === 'unpaid')
      .forEach((payment) => {
        const month = U.startOfMonth(payment.payment_month);
        const monthPassed = month < currentMonth;
        const currentMonthLate = month === currentMonth && U.toDate(today).getDate() > dueDay();
        if (monthPassed || currentMonthLate) {
          payment.status = 'overdue';
          changed = true;
        }
      });

    if (changed) save();
  }

  function paidAmountFor(paymentId) {
    return round2(
      state()
        .payment_transactions.filter((transaction) => transaction.payment_id === Number(paymentId))
        .reduce((total, transaction) => total + Number(transaction.amount || 0), 0),
    );
  }

  function transactionsFor(paymentId) {
    return state()
      .payment_transactions.filter((transaction) => transaction.payment_id === Number(paymentId))
      .sort((a, b) => {
        if (a.payment_date === b.payment_date) return Number(b.id) - Number(a.id);
        return a.payment_date < b.payment_date ? 1 : -1;
      })
      .map((transaction) => ({
        id: transaction.id,
        amount: Number(transaction.amount),
        payment_date: transaction.payment_date,
        payment_method: transaction.payment_method,
        reference_number: transaction.reference_number,
        notes: transaction.notes,
      }));
  }

  function paymentView(payment) {
    if (!payment) return null;
    const data = state();
    const amount = Number(payment.amount);
    const paidAmount = Math.min(amount, Math.max(0, paidAmountFor(payment.id)));
    const balance = Math.max(0, round2(amount - paidAmount));
    const status =
      balance <= 0
        ? 'paid'
        : payment.status === 'overdue'
          ? 'overdue'
          : paidAmount > 0
            ? 'partial'
            : 'unpaid';
    const user = data.users.find((row) => row.id === payment.user_id);
    const room = data.rooms.find((row) => row.id === payment.room_id);
    const reservation = data.reservations.find((row) => row.id === payment.reservation_id);

    return {
      id: payment.id,
      user_id: payment.user_id,
      room_id: payment.room_id,
      reservation_id: payment.reservation_id,
      amount,
      paid_amount: paidAmount,
      balance,
      payment_month: payment.payment_month,
      payment_date: payment.payment_date,
      payment_method: payment.payment_method,
      reference_number: payment.reference_number,
      status,
      billing_status: payment.status,
      notes: payment.notes,
      created_at: payment.created_at,
      user: user
        ? { id: user.id, name: user.name, email: user.email, phone: user.phone }
        : null,
      room: room ? { id: room.id, room_number: room.room_number, title: room.title } : null,
      reservation: reservation
        ? {
            id: reservation.id,
            move_in_date: reservation.move_in_date,
            move_out_date: reservation.move_out_date,
            status: reservation.status,
          }
        : null,
      transactions: transactionsFor(payment.id),
    };
  }

  function reservationView(reservation) {
    if (!reservation) return null;
    const data = state();
    const user = data.users.find((row) => row.id === reservation.user_id);
    const room = data.rooms.find((row) => row.id === reservation.room_id);
    const bed = data.beds.find((row) => row.id === reservation.bed_id);
    const primaryImage = room
      ? data.room_images.find((image) => image.room_id === room.id && image.is_primary) ||
        data.room_images.find((image) => image.room_id === room.id)
      : null;

    return {
      id: reservation.id,
      user_id: reservation.user_id,
      room_id: reservation.room_id,
      bed_id: reservation.bed_id,
      bed: bed
        ? {
            id: bed.id,
            bed_number: bed.bed_number,
            label: bed.label,
            deck: bed.deck,
          }
        : null,
      contact_number: reservation.contact_number,
      move_in_date: reservation.move_in_date,
      move_out_date: reservation.move_out_date,
      rental_duration: Number(reservation.rental_duration),
      notes: reservation.notes,
      status: reservation.status,
      admin_note: reservation.admin_note,
      approved_at: reservation.approved_at,
      created_at: reservation.created_at,
      user: user
        ? { id: user.id, name: user.name, email: user.email, phone: user.phone }
        : null,
      room: room
        ? {
            id: room.id,
            room_number: room.room_number,
            title: room.title,
            monthly_price: Number(room.monthly_price),
            room_type: room.room_type,
            status: room.status,
            primary_image: primaryImage ? primaryImage.url : null,
          }
        : null,
    };
  }

  function bedsForRoom(roomId) {
    return state()
      .beds.filter((bed) => bed.room_id === Number(roomId))
      .sort((a, b) => Number(a.bed_number) - Number(b.bed_number));
  }

  function bedStatus(bed, dateValue, overrideIds) {
    if (bed.status === 'maintenance') return 'maintenance';
    if (Array.isArray(overrideIds)) {
      return overrideIds.map(Number).includes(Number(bed.id)) ? 'available' : 'booked';
    }

    const date = dateValue || U.todayISO();
    const reservations = state().reservations.filter(
      (reservation) => reservation.bed_id === bed.id && reservation.status === 'approved',
    );

    const current = reservations.find(
      (reservation) =>
        reservation.move_in_date <= date && reservation.move_out_date > date,
    );
    if (current) return 'occupied';

    const upcoming = reservations.find((reservation) => reservation.move_in_date > date);
    return upcoming ? 'reserved' : 'available';
  }

  function roomView(room, overrides) {
    if (!room) return null;
    const options = overrides || {};
    const data = state();
    const beds = bedsForRoom(room.id);
    const images = data.room_images.filter((image) => image.room_id === room.id);
    const primary = images.find((image) => image.is_primary) || images[0] || null;
    const bedViews = beds.map((bed) => ({
      id: bed.id,
      bed_number: Number(bed.bed_number),
      label: bed.label,
      deck: bed.deck,
      status: bedStatus(bed, U.todayISO(), options.availableBedIds),
    }));

    const availableBeds =
      options.availableBeds !== undefined
        ? Number(options.availableBeds)
        : bedViews.filter((bed) => bed.status === 'available').length;

    return {
      id: room.id,
      room_number: room.room_number,
      title: room.title,
      description: room.description,
      monthly_price: Number(room.monthly_price),
      capacity: Number(room.capacity),
      beds_count: Math.max(1, Number(room.beds_count || room.capacity || 1)),
      available_beds: availableBeds,
      room_type: room.room_type,
      amenities: room.amenities || [],
      status: room.status,
      images: images.map((image) => ({
        id: image.id,
        url: image.url,
        is_primary: Boolean(image.is_primary),
      })),
      beds: bedViews,
      primary_image: primary ? primary.url : null,
      reservations_count: data.reservations.filter(
        (reservation) => reservation.room_id === room.id,
      ).length,
      created_at: room.created_at,
      updated_at: room.updated_at,
    };
  }

  function syncBeds(room) {
    const data = state();
    const desired = Math.max(1, Number(room.beds_count || room.capacity || 1));
    const existing = bedsForRoom(room.id);
    const existingNumbers = existing.map((bed) => Number(bed.bed_number));

    if (Number(room.beds_count) !== desired) {
      room.beds_count = desired;
    }

    for (let number = 1; number <= desired; number += 1) {
      if (!existingNumbers.includes(number)) {
        data.beds.push({
          id: DB.nextId('beds'),
          room_id: room.id,
          bed_number: number,
          label: `Bed ${number}`,
          deck: desired <= 1 ? 'single' : number % 2 === 1 ? 'lower' : 'upper',
          status: 'available',
        });
      }
    }

    const extra = existing.filter((bed) => Number(bed.bed_number) > desired);
    if (extra.length) {
      const inUse = extra.some((bed) =>
        data.reservations.some(
          (reservation) =>
            reservation.bed_id === bed.id &&
            (reservation.status === 'pending' || reservation.status === 'approved'),
        ),
      );
      if (inUse) {
        fail('Cannot reduce the number of beds while some beds still have active reservations.', {
          beds_count: ['Cannot reduce the number of beds while some beds still have active reservations.'],
        });
      }
      data.beds = data.beds.filter((bed) => !extra.some((item) => item.id === bed.id));
    }

    bedsForRoom(room.id).forEach((bed) => {
      const number = Number(bed.bed_number);
      const deck = desired <= 1 ? 'single' : number % 2 === 1 ? 'lower' : 'upper';
      if (bed.deck !== deck) bed.deck = deck;
    });

    save();
  }

  function syncRoom(room) {
    if (!room || room.status === 'maintenance') return room;
    const data = state();
    if (!data.beds.some((bed) => bed.room_id === room.id)) syncBeds(room);

    const bedsCount = Math.max(1, Number(room.beds_count || room.capacity || 1));
    const today = U.todayISO();
    const approved = data.reservations.filter(
      (reservation) => reservation.room_id === room.id && reservation.status === 'approved',
    );

    const occupiedBedIds = new Set(
      approved
        .filter(
          (reservation) =>
            reservation.bed_id &&
            reservation.move_in_date <= today &&
            reservation.move_out_date > today,
        )
        .map((reservation) => reservation.bed_id),
    );
    const legacyOccupied = approved.filter(
      (reservation) =>
        !reservation.bed_id &&
        reservation.move_in_date <= today &&
        reservation.move_out_date > today,
    ).length;
    const occupiedNow = occupiedBedIds.size + legacyOccupied;

    const bookedAheadBedIds = new Set(
      approved
        .filter((reservation) => reservation.bed_id && reservation.move_out_date > today)
        .map((reservation) => reservation.bed_id),
    );
    const legacyAhead = approved.filter(
      (reservation) => !reservation.bed_id && reservation.move_out_date > today,
    ).length;
    const bookedAhead = bookedAheadBedIds.size + legacyAhead;

    let status;
    if (occupiedNow >= bedsCount) status = 'occupied';
    else if (occupiedNow > 0) status = 'available';
    else if (bookedAhead >= bedsCount) status = 'reserved';
    else status = 'available';

    if (room.status !== status) {
      room.status = status;
      room.updated_at = U.nowISO();
    }
    return room;
  }

  function completeExpiredReservations() {
    const today = U.todayISO();
    let changed = false;
    state()
      .reservations.filter(
        (reservation) => reservation.status === 'approved' && reservation.move_out_date <= today,
      )
      .forEach((reservation) => {
        reservation.status = 'completed';
        changed = true;
      });
    if (changed) save();
  }

  function syncAll() {
    completeExpiredReservations();
    state().rooms.forEach((room) => syncRoom(room));
    save();
  }

  function notify(userId, title, message) {
    state().notifications.push({
      id: DB.nextId('notifications'),
      user_id: Number(userId),
      title,
      message,
      read_at: null,
      created_at: U.nowISO(),
    });
  }

  function notifyAdmins(title, message) {
    state()
      .users.filter((user) => user.role === 'admin')
      .forEach((admin) => notify(admin.id, title, message));
  }

  function overlaps(startA, endA, startB, endB) {
    return startA < endB && endA > startB;
  }

  function availableBedsForDates(room, moveIn, moveOut) {
    if (room.status === 'maintenance') return [];
    const approved = state().reservations.filter(
      (reservation) =>
        reservation.room_id === room.id &&
        reservation.status === 'approved' &&
        reservation.bed_id,
    );

    return bedsForRoom(room.id).filter((bed) => {
      if (bed.status === 'maintenance') return false;
      return !approved.some(
        (reservation) =>
          reservation.bed_id === bed.id &&
          overlaps(moveIn, moveOut, reservation.move_in_date, reservation.move_out_date),
      );
    });
  }

  function activeReservationForBed(bedId, moveIn, moveOut, ignoreId) {
    return state().reservations.find(
      (reservation) =>
        reservation.bed_id === bedId &&
        reservation.id !== ignoreId &&
        (reservation.status === 'pending' || reservation.status === 'approved') &&
        overlaps(moveIn, moveOut, reservation.move_in_date, reservation.move_out_date),
    );
  }

  function normalizeAmenities(value) {
    if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
    if (!value) return [];
    const text = String(value).trim();
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim()).filter(Boolean);
      } catch (error) {
        // Fall through to comma splitting.
      }
    }
    return text
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function addRoomImages(roomId, urls) {
    if (!urls || !urls.length) return;
    const data = state();
    const existing = data.room_images.filter((image) => image.room_id === roomId);
    let hasPrimary = existing.some((image) => image.is_primary);
    urls.slice(0, 8).forEach((url) => {
      data.room_images.push({
        id: DB.nextId('room_images'),
        room_id: roomId,
        url,
        is_primary: !hasPrimary,
      });
      hasPrimary = true;
    });
  }

  function removeRoomImages(roomId, imageIds) {
    if (!imageIds || !imageIds.length) return;
    const data = state();
    const ids = imageIds.map(Number);
    const removed = data.room_images.filter(
      (image) => image.room_id === roomId && ids.includes(Number(image.id)),
    );
    const hadPrimary = removed.some((image) => image.is_primary);
    data.room_images = data.room_images.filter(
      (image) => !(image.room_id === roomId && ids.includes(Number(image.id))),
    );
    if (hadPrimary) {
      const next = data.room_images
        .filter((image) => image.room_id === roomId)
        .sort((a, b) => Number(a.id) - Number(b.id))[0];
      if (next) next.is_primary = true;
    }
  }

  function validateRoomPayload(data, ignoreId) {
    const errors = {};
    if (!String(data.room_number || '').trim()) errors.room_number = ['The room number is required.'];
    if (!String(data.title || '').trim()) errors.title = ['The room title is required.'];

    const price = Number(data.monthly_price);
    if (!Number.isFinite(price) || price < 0) errors.monthly_price = ['Enter a valid monthly price.'];

    const capacity = Number(data.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      errors.capacity = ['Capacity must be between 1 and 20.'];
    }

    const bedsCount = Number(data.beds_count || data.capacity);
    if (!Number.isInteger(bedsCount) || bedsCount < 1 || bedsCount > 20) {
      errors.beds_count = ['Bed count must be between 1 and 20.'];
    }

    if (!String(data.room_type || '').trim()) errors.room_type = ['The room type is required.'];

    const duplicate = state().rooms.find(
      (room) =>
        room.id !== Number(ignoreId) &&
        String(room.room_number).toLowerCase() === String(data.room_number).trim().toLowerCase(),
    );
    if (duplicate) errors.room_number = ['This room number is already in use.'];

    if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);
  }

  function paymentSummary(userId) {
    const payments = state().payments.filter(
      (payment) => !userId || payment.user_id === Number(userId),
    );
    let paid_total = 0;
    let outstanding_total = 0;
    let overdue_total = 0;
    let overdue_count = 0;
    let unpaid_count = 0;

    payments.forEach((payment) => {
      const amount = Number(payment.amount);
      const paid = paidAmountFor(payment.id);
      paid_total += paid;
      const balance = Math.max(0, round2(amount - paid));
      if ((payment.status === 'unpaid' || payment.status === 'overdue') && amount > paid) {
        outstanding_total += balance;
        if (payment.status === 'overdue') {
          overdue_total += balance;
          overdue_count += 1;
        } else {
          unpaid_count += 1;
        }
      }
    });

    return {
      paid_total: round2(paid_total),
      outstanding_total: round2(outstanding_total),
      overdue_total: round2(overdue_total),
      overdue_count,
      unpaid_count,
    };
  }

  function paginate(list, page, perPage) {
    const total = list.length;
    const current = Math.max(1, Number(page) || 1);
    const last = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(current, last);
    const start = (safePage - 1) * perPage;
    return {
      items: list.slice(start, start + perPage),
      meta: {
        current_page: safePage,
        last_page: last,
        per_page: perPage,
        total,
      },
    };
  }

  function sortReservationsNewest(list) {
    return list.slice().sort((a, b) => {
      if (a.created_at === b.created_at) return Number(b.id) - Number(a.id);
      return a.created_at < b.created_at ? 1 : -1;
    });
  }

  function sortPaymentsNewest(list) {
    return list.slice().sort((a, b) => {
      if (a.payment_month === b.payment_month) return Number(b.id) - Number(a.id);
      return a.payment_month < b.payment_month ? 1 : -1;
    });
  }

  function isActiveReservation(reservation, today) {
    const date = today || U.todayISO();
    return (
      reservation.status === 'approved' &&
      reservation.move_in_date <= date &&
      reservation.move_out_date > date
    );
  }

  // ---------------------------------------------------------------------------
  // Authentication
  // ---------------------------------------------------------------------------
  const auth = {
    register(payload) {
      const errors = {};
      const name = String(payload.name || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const phone = String(payload.phone || '').trim();
      const password = String(payload.password || '');

      if (!name) errors.name = ['The full name is required.'];
      if (!isEmail(email)) errors.email = ['Enter a valid email address.'];
      if (state().users.some((user) => user.email.toLowerCase() === email)) {
        errors.email = ['This email address is already registered.'];
      }
      if (!phone) errors.phone = ['The phone number is required.'];
      const problem = passwordProblem(password);
      if (problem) errors.password = [problem];
      if (password !== String(payload.password_confirmation || '')) {
        errors.password = ['The password confirmation does not match.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      const user = {
        id: DB.nextId('users'),
        name,
        email,
        phone,
        password,
        role: 'tenant',
        created_at: U.nowISO(),
      };
      state().users.push(user);
      save();
      setSession(user);
      notify(user.id, 'Welcome to Mabuhay Boarding House', 'Your account is ready. Browse rooms and reserve online.');
      save();
      return { message: 'Account registered successfully.', user: sanitizeUser(user) };
    },

    login(email, password) {
      const normalized = String(email || '').trim().toLowerCase();
      const user = state().users.find((row) => row.email.toLowerCase() === normalized);
      if (!user || user.password !== String(password || '')) {
        fail('The provided credentials are incorrect.', {
          email: ['The provided credentials are incorrect.'],
        });
      }
      setSession(user);
      return { message: 'Logged in successfully.', user: sanitizeUser(user) };
    },

    loginAdmin(email, password) {
      const normalized = String(email || '').trim().toLowerCase();
      const user = state().users.find((row) => row.email.toLowerCase() === normalized);
      if (!user || user.password !== String(password || '') || user.role !== 'admin') {
        fail('Invalid administrator credentials.', {
          email: ['Invalid administrator credentials.'],
        });
      }
      setSession(user);
      return { message: 'Administrator logged in successfully.', user: sanitizeUser(user) };
    },

    logout() {
      clearSession();
      return { message: 'Logged out successfully.' };
    },

    me() {
      const user = requireUser();
      const data = state();
      const reservations = sortReservationsNewest(
        data.reservations.filter((reservation) => reservation.user_id === user.id),
      ).map(reservationView);
      const today = U.todayISO();
      const active = data.reservations.find(
        (reservation) => reservation.user_id === user.id && isActiveReservation(reservation, today),
      );
      return {
        user: Object.assign({}, sanitizeUser(user), {
          reservations,
          active_reservation: active ? reservationView(active) : null,
        }),
      };
    },

    updateProfile(payload) {
      const user = requireUser();
      const errors = {};
      const name = String(payload.name || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const phone = String(payload.phone || '').trim();

      if (!name) errors.name = ['The full name is required.'];
      if (!isEmail(email)) errors.email = ['Enter a valid email address.'];
      if (
        state().users.some(
          (row) => row.id !== user.id && row.email.toLowerCase() === email,
        )
      ) {
        errors.email = ['This email address is already registered.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      user.name = name;
      user.email = email;
      user.phone = phone;
      save();
      setSession(user);
      return { message: 'Profile updated successfully.', user: sanitizeUser(user) };
    },

    changePassword(payload) {
      const user = requireUser();
      const errors = {};
      if (user.password !== String(payload.current_password || '')) {
        errors.current_password = ['The current password is incorrect.'];
      }
      const problem = passwordProblem(payload.password);
      if (problem) errors.password = [problem];
      if (String(payload.password || '') !== String(payload.password_confirmation || '')) {
        errors.password = ['The password confirmation does not match.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      user.password = String(payload.password);
      save();
      return { message: 'Password changed successfully.' };
    },
  };

  // ---------------------------------------------------------------------------
  // Rooms
  // ---------------------------------------------------------------------------
  const rooms = {
    list(params) {
      syncAll();
      const query = params || {};
      const data = state();
      let list = data.rooms.slice();

      const search = String(query.search || '').trim().toLowerCase();
      if (search) {
        list = list.filter(
          (room) =>
            room.room_number.toLowerCase().includes(search) ||
            room.title.toLowerCase().includes(search) ||
            String(room.description || '').toLowerCase().includes(search),
        );
      }
      if (query.room_type) {
        list = list.filter((room) => room.room_type === query.room_type);
      }
      if (query.min_price !== undefined && query.min_price !== '') {
        list = list.filter((room) => Number(room.monthly_price) >= Number(query.min_price));
      }
      if (query.max_price !== undefined && query.max_price !== '') {
        list = list.filter((room) => Number(room.monthly_price) <= Number(query.max_price));
      }
      if (query.capacity !== undefined && query.capacity !== '') {
        list = list.filter((room) => Number(room.capacity) >= Number(query.capacity));
      }

      let period = null;
      let statusFilter = query.status || '';
      if (query.move_in_date) {
        if (query.move_in_date < U.todayISO()) {
          fail('The move-in date must be today or later.', {
            move_in_date: ['The move-in date must be today or later.'],
          });
        }
        const duration = Math.min(36, Math.max(1, Number(query.rental_duration || 1)));
        const moveOut = U.addMonths(query.move_in_date, duration);
        period = [query.move_in_date, moveOut];
        if (statusFilter === 'available') statusFilter = '';
        list = list.filter(
          (room) =>
            room.status !== 'maintenance' &&
            availableBedsForDates(room, period[0], period[1]).length > 0,
        );
      }

      if (statusFilter) {
        list = list.filter((room) => room.status === statusFilter);
      }

      list.sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }));

      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 12)));
      const page = Math.max(1, Number(query.page || 1));
      const paged = paginate(list, page, perPage);

      const views = paged.items.map((room) => {
        if (!period) return roomView(room);
        const available = availableBedsForDates(room, period[0], period[1]);
        return roomView(room, {
          availableBedIds: available.map((bed) => bed.id),
          availableBeds: available.length,
        });
      });

      const roomTypes = Array.from(new Set(data.rooms.map((room) => room.room_type))).sort();

      return {
        data: views,
        meta: paged.meta,
        room_types: roomTypes,
      };
    },

    get(id) {
      const room = state().rooms.find((row) => row.id === Number(id));
      if (!room) fail('Room not found.');
      syncRoom(room);
      save();
      const today = U.todayISO();
      const reservedPeriods = state()
        .reservations.filter(
          (reservation) =>
            reservation.room_id === room.id &&
            reservation.status === 'approved' &&
            reservation.move_out_date >= today,
        )
        .sort((a, b) => (a.move_in_date > b.move_in_date ? 1 : -1))
        .map((reservation) => {
          const bed = state().beds.find((row) => row.id === reservation.bed_id);
          return {
            move_in_date: reservation.move_in_date,
            move_out_date: reservation.move_out_date,
            bed: bed
              ? { id: bed.id, bed_number: bed.bed_number, label: bed.label, deck: bed.deck }
              : null,
          };
        });

      return { room: roomView(room), reserved_periods: reservedPeriods };
    },

    availability(roomId, moveIn, duration) {
      const room = state().rooms.find((row) => row.id === Number(roomId));
      if (!room) fail('Room not found.');
      if (!moveIn || moveIn < U.todayISO()) {
        fail('The move-in date must be today or later.', {
          move_in_date: ['The move-in date must be today or later.'],
        });
      }
      const months = Number(duration);
      if (!Number.isInteger(months) || months < 1 || months > 36) {
        fail('Rental duration must be between 1 and 36 months.', {
          rental_duration: ['Rental duration must be between 1 and 36 months.'],
        });
      }

      const moveOut = U.addMonths(moveIn, months);
      const available = availableBedsForDates(room, moveIn, moveOut);
      const availableIds = available.map((bed) => bed.id);
      const beds = bedsForRoom(room.id).map((bed) => {
        const isAvailable = availableIds.includes(bed.id);
        return {
          id: bed.id,
          bed_number: Number(bed.bed_number),
          label: bed.label,
          deck: bed.deck,
          available: isAvailable,
          status:
            bed.status === 'maintenance' ? 'maintenance' : isAvailable ? 'available' : 'booked',
        };
      });

      return {
        available: available.length > 0,
        available_beds: available.length,
        beds_count: Math.max(1, Number(room.beds_count || room.capacity || 1)),
        beds,
        move_in_date: moveIn,
        move_out_date: moveOut,
        message:
          available.length > 0
            ? `${available.length} of ${Math.max(1, Number(room.beds_count || room.capacity || 1))} beds are available for the selected period.`
            : 'All beds in this room are already booked for the selected period.',
      };
    },

    create(payload, images) {
      requireUser('admin');
      validateRoomPayload(payload);
      const data = state();
      const room = {
        id: DB.nextId('rooms'),
        room_number: String(payload.room_number).trim(),
        title: String(payload.title).trim(),
        description: String(payload.description || '').trim() || null,
        monthly_price: Number(payload.monthly_price),
        capacity: Number(payload.capacity),
        beds_count: Number(payload.beds_count || payload.capacity),
        room_type: String(payload.room_type).trim(),
        amenities: normalizeAmenities(payload.amenities),
        status: payload.status || 'available',
        created_at: U.nowISO(),
        updated_at: U.nowISO(),
      };
      data.rooms.push(room);
      syncBeds(room);
      addRoomImages(room.id, images);
      syncRoom(room);
      save();
      return { message: 'Room created successfully.', room: roomView(room) };
    },

    update(id, payload, images, removeImageIds) {
      requireUser('admin');
      const room = state().rooms.find((row) => row.id === Number(id));
      if (!room) fail('Room not found.');
      validateRoomPayload(payload, room.id);

      const previousBedsCount = Number(room.beds_count);
      room.room_number = String(payload.room_number).trim();
      room.title = String(payload.title).trim();
      room.description = String(payload.description || '').trim() || null;
      room.monthly_price = Number(payload.monthly_price);
      room.capacity = Number(payload.capacity);
      room.beds_count = Number(payload.beds_count || payload.capacity);
      room.room_type = String(payload.room_type).trim();
      room.amenities = normalizeAmenities(payload.amenities);
      if (payload.status) room.status = payload.status;
      room.updated_at = U.nowISO();

      if (Number(room.beds_count) !== previousBedsCount) {
        syncBeds(room);
      }

      (payload.beds || []).forEach((bedData) => {
        const bed = state().beds.find(
          (row) => row.id === Number(bedData.id) && row.room_id === room.id,
        );
        if (bed && ['single', 'lower', 'upper'].includes(bedData.deck)) {
          bed.deck = bedData.deck;
        }
      });

      removeRoomImages(room.id, removeImageIds || []);
      addRoomImages(room.id, images);
      syncRoom(room);
      save();
      return { message: 'Room updated successfully.', room: roomView(room) };
    },

    remove(id) {
      requireUser('admin');
      const room = state().rooms.find((row) => row.id === Number(id));
      if (!room) fail('Room not found.');
      const data = state();
      const reservationIds = data.reservations
        .filter((reservation) => reservation.room_id === room.id)
        .map((reservation) => reservation.id);
      const paymentIds = data.payments
        .filter((payment) => payment.room_id === room.id)
        .map((payment) => payment.id);

      data.payment_transactions = data.payment_transactions.filter(
        (transaction) => !paymentIds.includes(transaction.payment_id),
      );
      data.payments = data.payments.filter((payment) => payment.room_id !== room.id);
      data.reservations = data.reservations.filter(
        (reservation) => !reservationIds.includes(reservation.id),
      );
      data.beds = data.beds.filter((bed) => bed.room_id !== room.id);
      data.room_images = data.room_images.filter((image) => image.room_id !== room.id);
      data.rooms = data.rooms.filter((row) => row.id !== room.id);
      save();
      return { message: 'Room deleted successfully.' };
    },

    updateBed(roomId, bedId, deck) {
      requireUser('admin');
      const bed = state().beds.find(
        (row) => row.id === Number(bedId) && row.room_id === Number(roomId),
      );
      if (!bed) fail('Bed not found.');
      if (!['single', 'lower', 'upper'].includes(deck)) {
        fail('Choose a valid deck type.', { deck: ['Choose a valid deck type.'] });
      }
      bed.deck = deck;
      save();
      return {
        message: 'Bed deck updated successfully.',
        bed: { id: bed.id, bed_number: bed.bed_number, label: bed.label, deck: bed.deck },
      };
    },
  };

  // ---------------------------------------------------------------------------
  // Reservations
  // ---------------------------------------------------------------------------
  const reservations = {
    mine(params) {
      const user = requireUser('tenant');
      completeExpiredReservations();
      const query = params || {};
      const all = sortReservationsNewest(
        state().reservations.filter((reservation) => reservation.user_id === user.id),
      );
      const counts = {};
      all.forEach((reservation) => {
        counts[reservation.status] = (counts[reservation.status] || 0) + 1;
      });
      let filtered = all;
      if (query.status) filtered = all.filter((reservation) => reservation.status === query.status);
      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 10)));
      const paged = paginate(filtered, query.page, perPage);
      return { data: paged.items.map(reservationView), meta: paged.meta, counts };
    },

    create(payload) {
      const user = requireUser('tenant');
      const errors = {};
      const room = state().rooms.find((row) => row.id === Number(payload.room_id));
      if (!room) errors.room_id = ['The selected room does not exist.'];

      const contact = String(payload.contact_number || '').trim();
      if (!contact) errors.contact_number = ['The contact number is required.'];

      const moveIn = payload.move_in_date;
      if (!moveIn || moveIn < U.todayISO()) {
        errors.move_in_date = ['The move-in date must be today or later.'];
      }

      const duration = Number(payload.rental_duration);
      if (!Number.isInteger(duration) || duration < 1 || duration > 36) {
        errors.rental_duration = ['Rental duration must be between 1 and 36 months.'];
      }
      if (String(payload.notes || '').length > 2000) {
        errors.notes = ['Notes may not be longer than 2,000 characters.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      if (room.status === 'maintenance') {
        fail('This room is currently under maintenance and cannot be reserved.', {
          room_id: ['This room is currently under maintenance and cannot be reserved.'],
        });
      }

      const moveOut = U.addMonths(moveIn, duration);
      const available = bedsForRoom(room.id).filter((bed) => bed.status === 'available');
      if (!available.length) {
        fail('This room does not have any available beds.', {
          bed_id: ['This room does not have any available beds.'],
        });
      }

      let bed = null;
      if (payload.bed_id) {
        bed = available.find((row) => row.id === Number(payload.bed_id));
        if (!bed) {
          fail('The selected bed is not available for this room.', {
            bed_id: ['The selected bed is not available for this room.'],
          });
        }
        if (activeReservationForBed(bed.id, moveIn, moveOut)) {
          fail('The selected bed is already requested or booked for part of the selected period.', {
            bed_id: ['The selected bed is already requested or booked for part of the selected period.'],
          });
        }
      } else {
        bed = available.find((row) => !activeReservationForBed(row.id, moveIn, moveOut));
        if (!bed) {
          fail('All beds in this room are already requested or booked for the selected period.', {
            bed_id: ['All beds in this room are already requested or booked for the selected period.'],
          });
        }
      }

      const userConflict = state().reservations.some(
        (reservation) =>
          reservation.user_id === user.id &&
          reservation.status === 'approved' &&
          overlaps(moveIn, moveOut, reservation.move_in_date, reservation.move_out_date),
      );
      if (userConflict) {
        fail('You already have an approved reservation that overlaps these dates.', {
          move_in_date: ['You already have an approved reservation that overlaps these dates.'],
        });
      }

      const duplicate = state().reservations.some(
        (reservation) =>
          reservation.user_id === user.id &&
          reservation.bed_id === bed.id &&
          reservation.status === 'pending' &&
          overlaps(moveIn, moveOut, reservation.move_in_date, reservation.move_out_date),
      );
      if (duplicate) {
        fail('You already have a pending request for this bed and period.', {
          bed_id: ['You already have a pending request for this bed and period.'],
        });
      }

      const reservation = {
        id: DB.nextId('reservations'),
        user_id: user.id,
        room_id: room.id,
        bed_id: bed.id,
        contact_number: contact,
        move_in_date: moveIn,
        move_out_date: moveOut,
        rental_duration: duration,
        notes: String(payload.notes || '').trim() || null,
        status: 'pending',
        admin_note: null,
        approved_at: null,
        created_at: U.nowISO(),
      };
      state().reservations.push(reservation);
      notifyAdmins(
        'New reservation request',
        `${user.name} requested Room ${room.room_number} (${bed.label}) from ${U.formatDate(moveIn)} to ${U.formatDate(moveOut)}.`,
      );
      save();
      return {
        message: 'Reservation request submitted. Please wait for administrator approval.',
        reservation: reservationView(reservation),
      };
    },

    cancel(id) {
      const user = requireUser('tenant');
      const reservation = state().reservations.find((row) => row.id === Number(id));
      if (!reservation) fail('Reservation not found.');
      if (reservation.user_id !== user.id) {
        fail('You can only cancel your own reservations.');
      }
      if (!['pending', 'approved'].includes(reservation.status)) {
        fail('This reservation can no longer be cancelled.', {
          status: ['This reservation can no longer be cancelled.'],
        });
      }
      if (reservation.status === 'approved' && reservation.move_in_date < U.todayISO()) {
        fail('An active lease cannot be cancelled from this page. Please contact the administrator.', {
          status: ['An active lease cannot be cancelled from this page. Please contact the administrator.'],
        });
      }

      reservation.status = 'cancelled';
      const room = state().rooms.find((row) => row.id === reservation.room_id);
      if (room) syncRoom(room);
      notifyAdmins(
        'Reservation cancelled by tenant',
        `${user.name} cancelled the reservation for Room ${room ? room.room_number : '—'}.`,
      );
      save();
      return {
        message: 'Reservation cancelled successfully.',
        reservation: reservationView(reservation),
      };
    },

    adminList(params) {
      requireUser('admin');
      completeExpiredReservations();
      const query = params || {};
      let list = sortReservationsNewest(state().reservations);

      if (query.status) list = list.filter((reservation) => reservation.status === query.status);

      const search = String(query.search || '').trim().toLowerCase();
      if (search) {
        list = list.filter((reservation) => {
          const user = state().users.find((row) => row.id === reservation.user_id);
          const room = state().rooms.find((row) => row.id === reservation.room_id);
          return (
            (user && (user.name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search))) ||
            (room &&
              (room.room_number.toLowerCase().includes(search) ||
                room.title.toLowerCase().includes(search)))
          );
        });
      }
      if (query.date_from) list = list.filter((reservation) => reservation.move_in_date >= query.date_from);
      if (query.date_to) list = list.filter((reservation) => reservation.move_in_date <= query.date_to);

      const counts = {};
      state().reservations.forEach((reservation) => {
        counts[reservation.status] = (counts[reservation.status] || 0) + 1;
      });

      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 10)));
      const paged = paginate(list, query.page, perPage);
      return { data: paged.items.map(reservationView), meta: paged.meta, counts };
    },

    get(id) {
      requireUser('admin');
      const reservation = state().reservations.find((row) => row.id === Number(id));
      if (!reservation) fail('Reservation not found.');
      return { reservation: reservationView(reservation) };
    },

    approve(id, note) {
      requireUser('admin');
      const reservation = state().reservations.find((row) => row.id === Number(id));
      if (!reservation) fail('Reservation not found.');
      if (reservation.status !== 'pending') {
        fail('Only pending reservations can be approved.', {
          status: ['Only pending reservations can be approved.'],
        });
      }
      const room = state().rooms.find((row) => row.id === reservation.room_id);
      if (!room) fail('Room not found.');
      if (room.status === 'maintenance') {
        fail('This room is under maintenance and cannot be approved.', {
          room_id: ['This room is under maintenance and cannot be approved.'],
        });
      }

      const moveIn = reservation.move_in_date;
      const moveOut = reservation.move_out_date;
      const beds = bedsForRoom(room.id).filter((bed) => bed.status === 'available');
      const freeBeds = beds.filter(
        (bed) =>
          !state().reservations.some(
            (row) =>
              row.id !== reservation.id &&
              row.bed_id === bed.id &&
              row.status === 'approved' &&
              overlaps(moveIn, moveOut, row.move_in_date, row.move_out_date),
          ),
      );
      if (!freeBeds.length) {
        fail('All beds in this room are already booked for this rental period.', {
          bed_id: ['All beds in this room are already booked for this rental period.'],
        });
      }
      let bed = freeBeds.find((row) => row.id === reservation.bed_id) || freeBeds[0];

      const tenantConflict = state().reservations.some(
        (row) =>
          row.id !== reservation.id &&
          row.user_id === reservation.user_id &&
          row.status === 'approved' &&
          overlaps(moveIn, moveOut, row.move_in_date, row.move_out_date),
      );
      if (tenantConflict) {
        fail('The tenant already has an approved reservation for an overlapping period.', {
          user_id: ['The tenant already has an approved reservation for an overlapping period.'],
        });
      }

      reservation.bed_id = bed.id;
      reservation.status = 'approved';
      reservation.approved_at = U.nowISO();
      reservation.admin_note = String(note || '').trim() || null;
      syncRoom(room);

      const paymentMonth = U.startOfMonth(moveIn);
      const dueDate = dueDateForMonth(paymentMonth);
      const initialStatus = moveIn > U.todayISO() || dueDate >= U.todayISO() ? 'unpaid' : 'overdue';
      let initialBill = state().payments.find(
        (payment) =>
          payment.user_id === reservation.user_id &&
          payment.room_id === room.id &&
          U.startOfMonth(payment.payment_month) === paymentMonth,
      );

      if (!initialBill) {
        initialBill = {
          id: DB.nextId('payments'),
          user_id: reservation.user_id,
          room_id: room.id,
          reservation_id: reservation.id,
          amount: Number(room.monthly_price),
          payment_month: paymentMonth,
          payment_date: null,
          payment_method: null,
          reference_number: null,
          status: initialStatus,
          notes: 'Initial rent bill created when reservation was approved.',
          created_at: U.nowISO(),
        };
        state().payments.push(initialBill);
        notify(
          reservation.user_id,
          'Initial rent bill added',
          `Rent for Room ${room.room_number} for ${U.formatMonth(paymentMonth)} has been added to your account.`,
        );
      }

      notify(
        reservation.user_id,
        'Reservation approved',
        `Your reservation for Room ${room.room_number} (${bed.label}) from ${U.formatDate(moveIn)} to ${U.formatDate(moveOut)} has been approved.`,
      );
      save();
      return { message: 'Reservation approved successfully.', reservation: reservationView(reservation) };
    },

    reject(id, note) {
      requireUser('admin');
      const reservation = state().reservations.find((row) => row.id === Number(id));
      if (!reservation) fail('Reservation not found.');
      if (reservation.status !== 'pending') {
        fail('Only pending reservations can be rejected.', {
          status: ['Only pending reservations can be rejected.'],
        });
      }
      reservation.status = 'rejected';
      reservation.admin_note = String(note || '').trim() || null;
      const room = state().rooms.find((row) => row.id === reservation.room_id);
      notify(
        reservation.user_id,
        'Reservation rejected',
        `Your reservation for Room ${room ? room.room_number : '—'} was rejected.${reservation.admin_note ? ` Reason: ${reservation.admin_note}` : ''}`,
      );
      save();
      return { message: 'Reservation rejected.', reservation: reservationView(reservation) };
    },

    adminCancel(id, note) {
      requireUser('admin');
      const reservation = state().reservations.find((row) => row.id === Number(id));
      if (!reservation) fail('Reservation not found.');
      if (!['pending', 'approved'].includes(reservation.status)) {
        fail('Only pending or approved reservations can be cancelled.', {
          status: ['Only pending or approved reservations can be cancelled.'],
        });
      }
      reservation.status = 'cancelled';
      reservation.admin_note = String(note || '').trim() || reservation.admin_note;
      const room = state().rooms.find((row) => row.id === reservation.room_id);
      if (room) syncRoom(room);
      notify(
        reservation.user_id,
        'Reservation cancelled',
        `Your reservation for Room ${room ? room.room_number : '—'} was cancelled by the administrator.`,
      );
      save();
      return { message: 'Reservation cancelled.', reservation: reservationView(reservation) };
    },
  };

  // ---------------------------------------------------------------------------
  // Payments
  // ---------------------------------------------------------------------------
  const payments = {
    mine(params) {
      const user = requireUser('tenant');
      refreshOverdueForUser(user.id);
      const query = params || {};
      const all = sortPaymentsNewest(
        state().payments.filter((payment) => payment.user_id === user.id),
      );
      let filtered = all;
      if (query.status === 'partial') {
        filtered = all.filter(
          (payment) =>
            ['unpaid', 'overdue'].includes(payment.status) &&
            paidAmountFor(payment.id) > 0 &&
            Number(payment.amount) > paidAmountFor(payment.id),
        );
      } else if (query.status === 'unpaid') {
        filtered = all.filter(
          (payment) => payment.status === 'unpaid' && paidAmountFor(payment.id) === 0,
        );
      } else if (query.status) {
        filtered = all.filter((payment) => payment.status === query.status);
      }

      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 10)));
      const paged = paginate(filtered, query.page, perPage);
      return {
        data: paged.items.map(paymentView),
        meta: paged.meta,
        summary: paymentSummary(user.id),
      };
    },

    adminList(params) {
      requireUser('admin');
      refreshOverdueAll();
      const query = params || {};
      let list = sortPaymentsNewest(state().payments);

      if (query.status === 'partial') {
        list = list.filter(
          (payment) =>
            ['unpaid', 'overdue'].includes(payment.status) &&
            paidAmountFor(payment.id) > 0 &&
            Number(payment.amount) > paidAmountFor(payment.id),
        );
      } else if (query.status === 'unpaid') {
        list = list.filter(
          (payment) => payment.status === 'unpaid' && paidAmountFor(payment.id) === 0,
        );
      } else if (query.status) {
        list = list.filter((payment) => payment.status === query.status);
      }

      if (query.month) {
        list = list.filter(
          (payment) => U.monthKey(payment.payment_month) === String(query.month),
        );
      }

      const search = String(query.search || '').trim().toLowerCase();
      if (search) {
        list = list.filter((payment) => {
          const user = state().users.find((row) => row.id === payment.user_id);
          const room = state().rooms.find((row) => row.id === payment.room_id);
          return (
            (user && (user.name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search))) ||
            (room && room.room_number.toLowerCase().includes(search))
          );
        });
      }

      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 10)));
      const paged = paginate(list, query.page, perPage);
      return {
        data: paged.items.map(paymentView),
        meta: paged.meta,
        summary: paymentSummary(),
      };
    },

    create(payload) {
      const admin = requireUser('admin');
      const errors = {};
      const tenant = state().users.find(
        (user) => user.id === Number(payload.user_id) && user.role === 'tenant',
      );
      const room = state().rooms.find((row) => row.id === Number(payload.room_id));
      const amount = Number(payload.amount);
      const month = String(payload.payment_month || '');

      if (!tenant) errors.user_id = ['Select a valid tenant.'];
      if (!room) errors.room_id = ['Select a valid room.'];
      if (!/^\d{4}-\d{2}$/.test(month)) errors.payment_month = ['Select a valid billing month.'];
      if (!Number.isFinite(amount) || amount < 0) errors.amount = ['Enter a valid bill amount.'];
      if (!['paid', 'unpaid', 'overdue'].includes(payload.status)) {
        errors.status = ['Select a valid bill status.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      const exists = state().payments.some(
        (payment) =>
          payment.user_id === tenant.id &&
          payment.room_id === room.id &&
          U.startOfMonth(payment.payment_month) === U.monthStartFromKey(month),
      );
      if (exists) {
        fail('A payment for this tenant, room and month already exists.', {
          payment_month: ['A payment for this tenant, room and month already exists.'],
        });
      }

      const paymentMonth = U.monthStartFromKey(month);
      const paymentDate = payload.payment_date || U.todayISO();
      const payment = {
        id: DB.nextId('payments'),
        user_id: tenant.id,
        room_id: room.id,
        reservation_id: payload.reservation_id ? Number(payload.reservation_id) : null,
        amount,
        payment_month: paymentMonth,
        payment_date: null,
        payment_method: null,
        reference_number: null,
        status: 'unpaid',
        notes: String(payload.notes || '').trim() || null,
        created_at: U.nowISO(),
      };
      state().payments.push(payment);

      if (payload.status === 'paid') {
        state().payment_transactions.push({
          id: DB.nextId('payment_transactions'),
          payment_id: payment.id,
          received_by: admin.id,
          amount,
          payment_date: paymentDate,
          payment_method: payload.payment_method || null,
          reference_number: payload.reference_number || null,
          notes: payload.notes || null,
          created_at: U.nowISO(),
        });
        payment.status = 'paid';
        payment.payment_date = paymentDate;
        payment.payment_method = payload.payment_method || null;
        payment.reference_number = payload.reference_number || null;
      } else {
        payment.status = isOverdue(paymentMonth) ? 'overdue' : 'unpaid';
      }

      notify(
        tenant.id,
        payment.status === 'paid' ? 'Payment recorded' : 'Rent bill added',
        `${payment.status === 'paid' ? 'A full rental payment has been recorded on your account.' : 'A rent bill has been added to your account.'} Room ${room.room_number} | ${U.formatMonth(paymentMonth)}.`,
      );
      save();
      return {
        message: payment.status === 'paid' ? 'Payment recorded successfully.' : 'Rent bill created successfully.',
        payment: paymentView(payment),
      };
    },

    update(id, payload) {
      const admin = requireUser('admin');
      const payment = state().payments.find((row) => row.id === Number(id));
      if (!payment) fail('Payment record not found.');

      const errors = {};
      const tenant = state().users.find(
        (user) => user.id === Number(payload.user_id) && user.role === 'tenant',
      );
      const room = state().rooms.find((row) => row.id === Number(payload.room_id));
      const amount = Number(payload.amount);
      const month = String(payload.payment_month || '');

      if (!tenant) errors.user_id = ['Select a valid tenant.'];
      if (!room) errors.room_id = ['Select a valid room.'];
      if (!/^\d{4}-\d{2}$/.test(month)) errors.payment_month = ['Select a valid billing month.'];
      if (!Number.isFinite(amount) || amount < 0) errors.amount = ['Enter a valid bill amount.'];
      if (!['paid', 'unpaid', 'overdue'].includes(payload.status)) {
        errors.status = ['Select a valid bill status.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      const paymentMonth = U.monthStartFromKey(month);
      const duplicate = state().payments.some(
        (row) =>
          row.id !== payment.id &&
          row.user_id === tenant.id &&
          row.room_id === room.id &&
          U.startOfMonth(row.payment_month) === paymentMonth,
      );
      if (duplicate) {
        fail('A payment for this tenant, room and month already exists.', {
          payment_month: ['A payment for this tenant, room and month already exists.'],
        });
      }

      const paidAmount = paidAmountFor(payment.id);
      if (amount < paidAmount) {
        fail('The bill total cannot be lower than the amount already received.', {
          amount: ['The bill total cannot be lower than the amount already received.'],
        });
      }

      const wasPaid = payment.status === 'paid';
      payment.user_id = tenant.id;
      payment.room_id = room.id;
      payment.reservation_id = payload.reservation_id ? Number(payload.reservation_id) : null;
      payment.amount = amount;
      payment.payment_month = paymentMonth;
      payment.notes = String(payload.notes || '').trim() || null;

      let addedReceipt = false;
      let newPaidAmount = paidAmount;
      if (payload.status === 'paid' && !wasPaid && paidAmount < amount) {
        const receiptAmount = round2(amount - paidAmount);
        const paymentDate = payload.payment_date || U.todayISO();
        state().payment_transactions.push({
          id: DB.nextId('payment_transactions'),
          payment_id: payment.id,
          received_by: admin.id,
          amount: receiptAmount,
          payment_date: paymentDate,
          payment_method: payload.payment_method || null,
          reference_number: payload.reference_number || null,
          notes: payload.notes || null,
          created_at: U.nowISO(),
        });
        newPaidAmount += receiptAmount;
        addedReceipt = true;
        payment.payment_date = paymentDate;
        payment.payment_method = payload.payment_method || null;
        payment.reference_number = payload.reference_number || null;
      }

      payment.status =
        newPaidAmount >= amount ? 'paid' : isOverdue(paymentMonth) ? 'overdue' : 'unpaid';

      if (!addedReceipt) {
        const receipts = state()
          .payment_transactions.filter((transaction) => transaction.payment_id === payment.id)
          .sort((a, b) => {
            if (a.payment_date === b.payment_date) return Number(b.id) - Number(a.id);
            return a.payment_date < b.payment_date ? 1 : -1;
          });
        const lastReceipt = receipts[0];
        if (lastReceipt && payload.payment_date) {
          lastReceipt.payment_date = payload.payment_date;
        }
        payment.payment_date = lastReceipt ? lastReceipt.payment_date : null;
        payment.payment_method = lastReceipt ? lastReceipt.payment_method : null;
        payment.reference_number = lastReceipt ? lastReceipt.reference_number : null;
      }

      if (addedReceipt) {
        notify(
          payment.user_id,
          'Payment confirmed',
          `A payment has been recorded on your rent bill. Room ${room.room_number} | ${U.formatMonth(paymentMonth)}.`,
        );
      }
      save();
      return {
        message: addedReceipt ? 'Bill updated and payment recorded.' : 'Bill updated successfully.',
        payment: paymentView(payment),
      };
    },

    recordTransaction(id, payload) {
      const admin = requireUser('admin');
      const payment = state().payments.find((row) => row.id === Number(id));
      if (!payment) fail('Payment record not found.');

      const amount = Number(payload.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        fail('Enter a payment amount greater than zero.', {
          amount: ['Enter a payment amount greater than zero.'],
        });
      }

      const paidAmount = paidAmountFor(payment.id);
      const balance = round2(Number(payment.amount) - paidAmount);
      if (balance <= 0) {
        fail('This bill is already fully paid.', { amount: ['This bill is already fully paid.'] });
      }
      if (amount > balance) {
        fail(`The payment cannot be greater than the remaining balance of ${U.formatCurrency(balance)}.`, {
          amount: [`The payment cannot be greater than the remaining balance of ${U.formatCurrency(balance)}.`],
        });
      }

      const paymentDate = payload.payment_date || U.todayISO();
      state().payment_transactions.push({
        id: DB.nextId('payment_transactions'),
        payment_id: payment.id,
        received_by: admin.id,
        amount,
        payment_date: paymentDate,
        payment_method: payload.payment_method || null,
        reference_number: payload.reference_number || null,
        notes: payload.notes || null,
        created_at: U.nowISO(),
      });

      const newPaidAmount = paidAmount + amount;
      payment.status =
        newPaidAmount >= Number(payment.amount)
          ? 'paid'
          : isOverdue(payment.payment_month)
            ? 'overdue'
            : 'unpaid';
      payment.payment_date = paymentDate;
      payment.payment_method = payload.payment_method || null;
      payment.reference_number = payload.reference_number || null;

      const room = state().rooms.find((row) => row.id === payment.room_id);
      const remaining = round2(Number(payment.amount) - newPaidAmount);
      notify(
        payment.user_id,
        payment.status === 'paid' ? 'Rent bill fully paid' : 'Partial rent payment received',
        `Payment of ${U.formatCurrency(amount)} received for ${U.formatMonth(payment.payment_month)}. Room ${room ? room.room_number : '—'}. ${payment.status === 'paid' ? 'Your bill is now fully paid.' : `Remaining balance: ${U.formatCurrency(remaining)}.`}`,
      );
      save();

      return {
        message:
          payment.status === 'paid'
            ? 'The bill is fully paid. The tenant has been notified.'
            : `Partial payment recorded. The remaining balance is ${U.formatCurrency(remaining)}.`,
        payment: paymentView(payment),
      };
    },

    remove(id) {
      requireUser('admin');
      const payment = state().payments.find((row) => row.id === Number(id));
      if (!payment) fail('Payment record not found.');
      state().payment_transactions = state().payment_transactions.filter(
        (transaction) => transaction.payment_id !== payment.id,
      );
      state().payments = state().payments.filter((row) => row.id !== payment.id);
      save();
      return { message: 'Payment record deleted.' };
    },

    generate(month) {
      requireUser('admin');
      if (!/^\d{4}-\d{2}$/.test(String(month || ''))) {
        fail('Select a valid billing month.', { month: ['Select a valid billing month.'] });
      }
      const monthStart = U.monthStartFromKey(month);
      const monthEnd = U.endOfMonth(monthStart);
      const dueDate = dueDateForMonth(monthStart);
      let created = 0;
      let skipped = 0;

      state()
        .reservations.filter(
          (reservation) =>
            ['approved', 'completed'].includes(reservation.status) &&
            reservation.move_in_date <= monthEnd &&
            reservation.move_out_date >= monthStart,
        )
        .forEach((reservation) => {
          const room = state().rooms.find((row) => row.id === reservation.room_id);
          if (!room) return;
          const exists = state().payments.some(
            (payment) =>
              payment.user_id === reservation.user_id &&
              payment.room_id === reservation.room_id &&
              U.startOfMonth(payment.payment_month) === monthStart,
          );
          if (exists) {
            skipped += 1;
            return;
          }
          const payment = {
            id: DB.nextId('payments'),
            user_id: reservation.user_id,
            room_id: reservation.room_id,
            reservation_id: reservation.id,
            amount: Number(room.monthly_price),
            payment_month: monthStart,
            payment_date: null,
            payment_method: null,
            reference_number: null,
            status: dueDate < U.todayISO() ? 'overdue' : 'unpaid',
            notes: 'Monthly rent generated automatically.',
            created_at: U.nowISO(),
          };
          state().payments.push(payment);
          notify(
            reservation.user_id,
            'New monthly bill',
            `Rent for Room ${room.room_number} for ${U.formatMonth(monthStart)} is now on your account.`,
          );
          created += 1;
        });

      save();
      return {
        message: `${created} payment record(s) generated, ${skipped} already existed.`,
        created,
        skipped,
      };
    },

    tenantOptions() {
      requireUser('admin');
      return state()
        .users.filter((user) => user.role === 'tenant')
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
        }));
    },

    roomOptions() {
      requireUser('admin');
      return state()
        .rooms.slice()
        .sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }))
        .map((room) => ({
          id: room.id,
          room_number: room.room_number,
          title: room.title,
          monthly_price: Number(room.monthly_price),
          status: room.status,
        }));
    },
  };

  // ---------------------------------------------------------------------------
  // Tenants
  // ---------------------------------------------------------------------------
  const tenants = {
    list(params) {
      requireUser('admin');
      const query = params || {};
      const today = U.todayISO();
      let list = state().users.filter((user) => user.role === 'tenant');

      const search = String(query.search || '').trim().toLowerCase();
      if (search) {
        list = list.filter(
          (user) =>
            user.name.toLowerCase().includes(search) ||
            user.email.toLowerCase().includes(search) ||
            String(user.phone || '').toLowerCase().includes(search),
        );
      }

      if (query.rental_status === 'active') {
        list = list.filter((user) =>
          state().reservations.some(
            (reservation) =>
              reservation.user_id === user.id && isActiveReservation(reservation, today),
          ),
        );
      } else if (query.rental_status === 'upcoming') {
        list = list.filter((user) =>
          state().reservations.some(
            (reservation) =>
              reservation.user_id === user.id &&
              reservation.status === 'approved' &&
              reservation.move_in_date > today,
          ),
        );
      } else if (query.rental_status === 'inactive') {
        list = list.filter(
          (user) =>
            !state().reservations.some(
              (reservation) =>
                reservation.user_id === user.id &&
                reservation.status === 'approved' &&
                reservation.move_out_date > today,
            ),
        );
      }

      list = list
        .slice()
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

      const perPage = Math.min(50, Math.max(1, Number(query.per_page || 10)));
      const paged = paginate(list, query.page, perPage);

      const data = paged.items.map((tenant) => {
        const reservations = state().reservations.filter(
          (reservation) => reservation.user_id === tenant.id,
        );
        const active = reservations.find((reservation) => isActiveReservation(reservation, today));
        const upcoming = reservations.find(
          (reservation) =>
            reservation.status === 'approved' && reservation.move_in_date > today,
        );
        const room = active
          ? state().rooms.find((row) => row.id === active.room_id)
          : null;
        return {
          id: tenant.id,
          name: tenant.name,
          email: tenant.email,
          phone: tenant.phone,
          created_at: tenant.created_at,
          rental_status: active ? 'active' : upcoming ? 'upcoming' : 'inactive',
          current_room: room
            ? { id: room.id, room_number: room.room_number, title: room.title }
            : null,
          move_in_date: active ? active.move_in_date : null,
          move_out_date: active ? active.move_out_date : null,
          reservations_count: reservations.length,
        };
      });

      return { data, meta: paged.meta };
    },

    get(id) {
      requireUser('admin');
      const tenant = state().users.find(
        (user) => user.id === Number(id) && user.role === 'tenant',
      );
      if (!tenant) fail('Tenant not found.');
      const today = U.todayISO();
      const reservations = sortReservationsNewest(
        state().reservations.filter((reservation) => reservation.user_id === tenant.id),
      ).map(reservationView);
      const payments = sortPaymentsNewest(
        state().payments.filter((payment) => payment.user_id === tenant.id),
      ).map(paymentView);
      const active = state().reservations.find(
        (reservation) => reservation.user_id === tenant.id && isActiveReservation(reservation, today),
      );
      const room = active ? state().rooms.find((row) => row.id === active.room_id) : null;
      const totalBilled = payments.reduce((total, payment) => total + Number(payment.amount), 0);
      const totalPaid = payments.reduce((total, payment) => total + Number(payment.paid_amount), 0);
      const outstanding = payments
        .filter((payment) => ['unpaid', 'overdue'].includes(payment.billing_status))
        .reduce((total, payment) => total + Number(payment.balance), 0);
      const overdue = payments
        .filter((payment) => payment.billing_status === 'overdue')
        .reduce((total, payment) => total + Number(payment.balance), 0);

      return {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          email: tenant.email,
          phone: tenant.phone,
          created_at: tenant.created_at,
          rental_status: active ? 'active' : 'inactive',
          current_room: room
            ? {
                id: room.id,
                room_number: room.room_number,
                title: room.title,
                monthly_price: Number(room.monthly_price),
              }
            : null,
          move_in_date: active ? active.move_in_date : null,
          move_out_date: active ? active.move_out_date : null,
          total_billed: round2(totalBilled),
          total_paid: round2(totalPaid),
          outstanding: round2(outstanding),
          overdue: round2(overdue),
          reservations,
          payments,
        },
      };
    },
  };

  // ---------------------------------------------------------------------------
  // Dashboards
  // ---------------------------------------------------------------------------
  function tenantDashboard() {
    const user = requireUser('tenant');
    refreshOverdueForUser(user.id);
    const today = U.todayISO();
    const currentMonth = U.startOfMonth(today);
    const activeLease = state()
      .reservations.filter(
        (reservation) => reservation.user_id === user.id && isActiveReservation(reservation, today),
      )
      .sort((a, b) => (a.move_in_date < b.move_in_date ? 1 : -1))[0];
    const upcomingLease = state()
      .reservations.filter(
        (reservation) =>
          reservation.user_id === user.id &&
          reservation.status === 'approved' &&
          reservation.move_in_date > today,
      )
      .sort((a, b) => (a.move_in_date > b.move_in_date ? 1 : -1))[0];
    const lease = activeLease || upcomingLease || null;
    const summary = paymentSummary(user.id);

    const currentBill = state().payments.find(
      (payment) =>
        payment.user_id === user.id && U.startOfMonth(payment.payment_month) === currentMonth,
    );
    const outstanding = sortPaymentsNewest(
      state().payments.filter(
        (payment) =>
          payment.user_id === user.id && ['unpaid', 'overdue'].includes(payment.status),
      ),
    ).sort((a, b) => (a.payment_month > b.payment_month ? 1 : -1));

    let nextDue = null;
    if (outstanding.length) {
      const nextPayment = outstanding[0];
      const dueDate = dueDateForMonth(nextPayment.payment_month);
      const paid = paidAmountFor(nextPayment.id);
      const remaining = Math.max(0, round2(Number(nextPayment.amount) - paid));
      nextDue = {
        date: dueDate,
        amount: remaining,
        status:
          remaining <= 0
            ? 'paid'
            : dueDate < today
              ? 'overdue'
              : paid > 0
                ? 'partial'
                : 'unpaid',
        month_label: U.formatMonth(nextPayment.payment_month),
        days_until_due: U.diffDays(today, dueDate),
        is_overdue: dueDate < today,
      };
    } else if (lease) {
      let dueDate = dueDateForMonth(currentMonth);
      if ((currentBill && currentBill.status === 'paid') || dueDate < today) {
        dueDate = U.addMonths(dueDate, 1);
      }
      if (lease.move_in_date > dueDate) {
        let leaseDue = dueDateForMonth(lease.move_in_date);
        if (leaseDue < lease.move_in_date) leaseDue = U.addMonths(leaseDue, 1);
        dueDate = leaseDue;
      }
      nextDue = {
        date: dueDate,
        amount: Number(
          (state().rooms.find((room) => room.id === lease.room_id) || {}).monthly_price || 0,
        ),
        status: 'upcoming',
        month_label: U.formatMonth(dueDate),
        days_until_due: U.diffDays(today, dueDate),
        is_overdue: false,
      };
    }

    const reservationCounts = {};
    state()
      .reservations.filter((reservation) => reservation.user_id === user.id)
      .forEach((reservation) => {
        reservationCounts[reservation.status] = (reservationCounts[reservation.status] || 0) + 1;
      });

    const recentReservations = sortReservationsNewest(
      state().reservations.filter((reservation) => reservation.user_id === user.id),
    )
      .slice(0, 5)
      .map(reservationView);

    const recentPayments = sortPaymentsNewest(
      state().payments.filter((payment) => payment.user_id === user.id),
    )
      .slice(0, 5)
      .map(paymentView);

    const unread = state().notifications.filter(
      (notification) => notification.user_id === user.id && !notification.read_at,
    ).length;

    return {
      user: sanitizeUser(user),
      lease: lease ? reservationView(lease) : null,
      lease_state: activeLease ? 'active' : upcomingLease ? 'upcoming' : null,
      next_due: nextDue,
      current_bill: currentBill ? paymentView(currentBill) : null,
      summary,
      payments: recentPayments,
      reservations: { counts: reservationCounts, recent: recentReservations },
      unread_notifications: unread,
      settings: {
        boarding_house_name: state().settings.boarding_house_name,
        default_due_day: dueDay(),
        late_fee_note: state().settings.late_fee_note,
        currency: state().settings.currency,
      },
    };
  }

  function adminDashboard() {
    requireUser('admin');
    syncAll();
    refreshOverdueAll();
    const data = state();
    const today = U.todayISO();
    const currentMonth = U.startOfMonth(today);

    const occupancy = { available: 0, reserved: 0, occupied: 0, maintenance: 0 };
    data.rooms.forEach((room) => {
      occupancy[room.status] = (occupancy[room.status] || 0) + 1;
    });

    const monthlyRevenue = data.payment_transactions
      .filter(
        (transaction) =>
          transaction.payment_date >= currentMonth && transaction.payment_date <= U.endOfMonth(today),
      )
      .reduce((total, transaction) => total + Number(transaction.amount), 0);

    const monthlyIncome = U.monthRange(6).map((month) => {
      const total = data.payment_transactions
        .filter((transaction) => U.monthKey(transaction.payment_date) === month.key)
        .reduce((sum, transaction) => sum + Number(transaction.amount), 0);
      return { month: month.key, label: month.label, total: round2(total) };
    });

    const recentReservations = sortReservationsNewest(data.reservations)
      .slice(0, 6)
      .map(reservationView);

    const recentPayments = sortPaymentsNewest(data.payments).slice(0, 6).map(paymentView);

    const latestTenants = data.users
      .filter((user) => user.role === 'tenant')
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 5)
      .map((user) => {
        const active = data.reservations.find(
          (reservation) => reservation.user_id === user.id && isActiveReservation(reservation, today),
        );
        const room = active ? data.rooms.find((row) => row.id === active.room_id) : null;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          created_at: user.created_at,
          room_number: room ? room.room_number : null,
          lease_status: active ? 'active' : 'no_active_lease',
        };
      });

    return {
      stats: {
        total_rooms: data.rooms.length,
        available_rooms: occupancy.available || 0,
        reserved_rooms: occupancy.reserved || 0,
        occupied_rooms: occupancy.occupied || 0,
        maintenance_rooms: occupancy.maintenance || 0,
        pending_reservations: data.reservations.filter(
          (reservation) => reservation.status === 'pending',
        ).length,
        total_tenants: data.users.filter((user) => user.role === 'tenant').length,
        monthly_revenue: round2(monthlyRevenue),
      },
      occupancy: ['available', 'reserved', 'occupied', 'maintenance'].map((status) => ({
        status,
        total: occupancy[status] || 0,
      })),
      monthly_income: monthlyIncome,
      recent_reservations: recentReservations,
      recent_payments: recentPayments,
      latest_tenants: latestTenants,
    };
  }

  // ---------------------------------------------------------------------------
  // Reports
  // ---------------------------------------------------------------------------
  function report(params) {
    requireUser('admin');
    syncAll();
    refreshOverdueAll();
    const query = params || {};
    const data = state();
    const start = query.start_date || `${new Date().getFullYear()}-01-01`;
    const end = query.end_date || U.todayISO();
    if (start > end) {
      fail('The end date must be after or equal to the start date.', {
        end_date: ['The end date must be after or equal to the start date.'],
      });
    }

    const paymentsInRange = sortPaymentsNewest(
      data.payments.filter(
        (payment) =>
          U.startOfMonth(payment.payment_month) >= start &&
          U.startOfMonth(payment.payment_month) <= end,
      ),
    ).map(paymentView);

    const reservationsInRange = sortReservationsNewest(
      data.reservations.filter(
        (reservation) =>
          reservation.move_in_date >= start && reservation.move_in_date <= end,
      ),
    )
      .sort((a, b) => (a.move_in_date > b.move_in_date ? 1 : -1))
      .map(reservationView);

    const newTenants = data.users
      .filter(
        (user) =>
          user.role === 'tenant' &&
          String(user.created_at).slice(0, 10) >= start &&
          String(user.created_at).slice(0, 10) <= end,
      )
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        created_at: user.created_at,
      }));

    const unpaid = sortPaymentsNewest(
      data.payments.filter(
        (payment) =>
          ['unpaid', 'overdue'].includes(payment.status) &&
          Number(payment.amount) > paidAmountFor(payment.id),
      ),
    ).map(paymentView);

    const receivedTransactions = data.payment_transactions.filter(
      (transaction) => transaction.payment_date >= start && transaction.payment_date <= end,
    );

    const occupancy = { available: 0, reserved: 0, occupied: 0, maintenance: 0 };
    data.rooms.forEach((room) => {
      occupancy[room.status] = (occupancy[room.status] || 0) + 1;
    });

    const incomeMap = {};
    receivedTransactions.forEach((transaction) => {
      const key = U.monthKey(transaction.payment_date);
      incomeMap[key] = (incomeMap[key] || 0) + Number(transaction.amount);
    });
    const incomeByMonth = Object.keys(incomeMap)
      .sort()
      .map((key) => ({
        month: key,
        label: U.formatShortMonth(U.monthStartFromKey(key)),
        total: round2(incomeMap[key]),
      }));

    const reservationsByStatus = {};
    reservationsInRange.forEach((reservation) => {
      reservationsByStatus[reservation.status] =
        (reservationsByStatus[reservation.status] || 0) + 1;
    });

    return {
      range: { start_date: start, end_date: end },
      summary: {
        paid_total: round2(
          receivedTransactions.reduce((total, transaction) => total + Number(transaction.amount), 0),
        ),
        outstanding_total: round2(
          unpaid.reduce((total, payment) => total + Number(payment.balance), 0),
        ),
        overdue_total: round2(
          unpaid
            .filter((payment) => payment.billing_status === 'overdue')
            .reduce((total, payment) => total + Number(payment.balance), 0),
        ),
        reservations_total: reservationsInRange.length,
        reservations_by_status: reservationsByStatus,
        new_tenants: newTenants.length,
        total_tenants: data.users.filter((user) => user.role === 'tenant').length,
        total_rooms: data.rooms.length,
      },
      occupancy: ['available', 'reserved', 'occupied', 'maintenance'].map((status) => ({
        status,
        total: occupancy[status] || 0,
      })),
      income_by_month: incomeByMonth,
      payments: paymentsInRange,
      unpaid_payments: unpaid,
      reservations: reservationsInRange,
      rooms: data.rooms
        .slice()
        .sort((a, b) => a.room_number.localeCompare(b.room_number, undefined, { numeric: true }))
        .map((room) => ({
          id: room.id,
          room_number: room.room_number,
          title: room.title,
          room_type: room.room_type,
          monthly_price: Number(room.monthly_price),
          capacity: Number(room.capacity),
          status: room.status,
        })),
      new_tenants: newTenants,
    };
  }

  // ---------------------------------------------------------------------------
  // Settings and notifications
  // ---------------------------------------------------------------------------
  const settings = {
    public() {
      const data = state().settings;
      return {
        settings: {
          boarding_house_name: data.boarding_house_name,
          tagline: data.tagline,
          address: data.address,
          contact_email: data.contact_email,
          contact_phone: data.contact_phone,
          currency: data.currency,
          description: data.description,
        },
      };
    },

    admin() {
      requireUser('admin');
      const data = state().settings;
      return {
        settings: {
          boarding_house_name: data.boarding_house_name,
          tagline: data.tagline,
          address: data.address,
          contact_email: data.contact_email,
          contact_phone: data.contact_phone,
          currency: data.currency,
          description: data.description,
          default_due_day: data.default_due_day,
          late_fee_note: data.late_fee_note,
        },
      };
    },

    update(payload) {
      requireUser('admin');
      const errors = {};
      const name = String(payload.boarding_house_name || '').trim();
      if (!name) errors.boarding_house_name = ['The boarding house name is required.'];
      if (payload.contact_email && !isEmail(payload.contact_email)) {
        errors.contact_email = ['Enter a valid contact email address.'];
      }
      const due = Number(payload.default_due_day);
      if (!Number.isInteger(due) || due < 1 || due > 28) {
        errors.default_due_day = ['The due day must be between 1 and 28.'];
      }
      if (Object.keys(errors).length) fail('Please correct the highlighted fields.', errors);

      const data = state().settings;
      data.boarding_house_name = name;
      data.tagline = String(payload.tagline || '').trim();
      data.address = String(payload.address || '').trim();
      data.contact_email = String(payload.contact_email || '').trim();
      data.contact_phone = String(payload.contact_phone || '').trim();
      data.currency = String(payload.currency || 'PHP').trim();
      data.description = String(payload.description || '').trim();
      data.default_due_day = String(due);
      data.late_fee_note = String(payload.late_fee_note || '').trim();
      save();
      return { message: 'Settings saved successfully.' };
    },
  };

  const notifications = {
    list() {
      const user = requireUser();
      const list = state()
        .notifications.filter((notification) => notification.user_id === user.id)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 30)
        .map((notification) => ({
          id: notification.id,
          title: notification.title,
          message: notification.message,
          read_at: notification.read_at,
          created_at: notification.created_at,
        }));
      return {
        data: list,
        unread_count: list.filter((notification) => !notification.read_at).length,
      };
    },

    markRead(id) {
      const user = requireUser();
      const notification = state().notifications.find(
        (row) => row.id === Number(id) && row.user_id === user.id,
      );
      if (!notification) fail('Notification not found.');
      notification.read_at = U.nowISO();
      save();
      return { message: 'Notification marked as read.' };
    },

    markAllRead() {
      const user = requireUser();
      state()
        .notifications.filter(
          (notification) => notification.user_id === user.id && !notification.read_at,
        )
        .forEach((notification) => {
          notification.read_at = U.nowISO();
        });
      save();
      return { message: 'All notifications marked as read.' };
    },

    unreadCount() {
      const user = currentUser();
      if (!user) return 0;
      return state().notifications.filter(
        (notification) => notification.user_id === user.id && !notification.read_at,
      ).length;
    },
  };

  function resetData() {
    DB.reset();
    clearSession();
    return { message: 'Sample data has been reset.' };
  }

  window.BH.api = {
    ApiError,
    currentUser,
    setSession,
    clearSession,
    auth,
    rooms,
    reservations,
    payments,
    tenants,
    tenantDashboard,
    adminDashboard,
    report,
    settings,
    notifications,
    resetData,
    paymentSummary,
  };
})();
