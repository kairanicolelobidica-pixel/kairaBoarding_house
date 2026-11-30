(function () {
  'use strict';

  window.BH = window.BH || {};

  const KEY = 'bh_static_db_v1';
  const memory = {};

  const storage = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch (error) {
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch (error) {
        memory[key] = value;
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch (error) {
        delete memory[key];
      }
    },
  };

  const U = window.BH.utils;

  function dateTime(value, hour, minute) {
    const d = U.toDate(value);
    if (!d) return new Date().toISOString();
    d.setHours(hour === undefined ? 9 : hour, minute === undefined ? 0 : minute, 0, 0);
    return d.toISOString();
  }

  function buildBeds(roomId, roomNumber, capacity, bedsCount, startId) {
    const total = Math.max(1, Number(bedsCount || capacity || 1));
    const beds = [];
    for (let number = 1; number <= total; number += 1) {
      beds.push({
        id: startId + number - 1,
        room_id: roomId,
        bed_number: number,
        label: `Bed ${number}`,
        deck: total <= 1 ? 'single' : number % 2 === 1 ? 'lower' : 'upper',
        status: 'available',
      });
    }
    return beds;
  }

  function buildSeed() {
    const today = U.todayISO();
    const currentMonth = U.startOfMonth(today);
    const lastMonth = U.addMonths(currentMonth, -1);
    const twoMonthsAgo = U.addMonths(currentMonth, -2);
    const threeMonthsAgo = U.addMonths(currentMonth, -3);
    const fourMonthsAgo = U.addMonths(currentMonth, -4);

    const roomDefs = [
      {
        room_number: '101',
        title: 'Sunrise Single Room',
        description:
          'A bright and cozy single room with a private bathroom, study desk, and plenty of natural light. Perfect for a working professional or student.',
        monthly_price: 4500,
        capacity: 1,
        room_type: 'Single',
        amenities: ['Private bathroom', 'Air conditioning', 'Study desk', 'Wi-Fi', 'Wardrobe'],
        status: 'occupied',
        image: 'room-101.webp',
      },
      {
        room_number: '102',
        title: 'Deluxe Double Room',
        description:
          'Spacious double room ideal for couples or friends. Includes two single beds, a shared living corner, and a private bathroom.',
        monthly_price: 6500,
        capacity: 2,
        room_type: 'Double',
        amenities: ['Private bathroom', 'Air conditioning', 'Two beds', 'Wi-Fi', 'Mini fridge'],
        status: 'available',
        image: 'room-102.webp',
      },
      {
        room_number: '103',
        title: 'Garden View Room',
        description:
          'Relaxing room facing the garden with a queen-size bed, private bathroom, and a small balcony.',
        monthly_price: 5500,
        capacity: 2,
        room_type: 'Double',
        amenities: ['Private bathroom', 'Balcony', 'Air conditioning', 'Wi-Fi', 'Hot shower'],
        status: 'available',
        image: 'room-103.webp',
      },
      {
        room_number: '104',
        title: 'Budget Single Room',
        description:
          'Affordable single room with essential furnishings and access to a shared bathroom. Great value for students.',
        monthly_price: 3200,
        capacity: 1,
        room_type: 'Single',
        amenities: ['Shared bathroom', 'Electric fan', 'Study desk', 'Wi-Fi'],
        status: 'available',
        image: 'room-104.webp',
      },
      {
        room_number: '201',
        title: 'Executive Studio',
        description:
          'Modern studio unit with a kitchenette, private bathroom, and dedicated workspace. Fully furnished for comfortable long-term stays.',
        monthly_price: 8500,
        capacity: 2,
        room_type: 'Studio',
        amenities: [
          'Private bathroom',
          'Kitchenette',
          'Air conditioning',
          'Wi-Fi',
          'Smart TV',
          'Workspace',
        ],
        status: 'available',
        image: 'room-201.webp',
      },
      {
        room_number: '202',
        title: 'Premium Double Room',
        description:
          'Comfortable double room on the second floor with a private bathroom, large windows, and a quiet atmosphere.',
        monthly_price: 6000,
        capacity: 2,
        room_type: 'Double',
        amenities: ['Private bathroom', 'Air conditioning', 'Wi-Fi', 'Wardrobe', 'Hot shower'],
        status: 'available',
        image: 'room-202.webp',
      },
      {
        room_number: '203',
        title: 'Cozy Single Room',
        description:
          'Well-kept single room with a comfortable bed, storage space, and reliable internet. Located near the common lounge.',
        monthly_price: 4200,
        capacity: 1,
        room_type: 'Single',
        amenities: ['Private bathroom', 'Electric fan', 'Wi-Fi', 'Wardrobe'],
        status: 'available',
        image: 'room-203.webp',
      },
      {
        room_number: '204',
        title: 'Family Room',
        description:
          'Large family room with space for three occupants. Currently undergoing minor renovations.',
        monthly_price: 9000,
        capacity: 3,
        room_type: 'Family',
        amenities: ['Private bathroom', 'Air conditioning', 'Wi-Fi', 'Two beds', 'Wardrobe'],
        status: 'maintenance',
        image: 'room-204.webp',
      },
    ];

    const users = [
      {
        id: 1,
        name: 'System Administrator',
        email: 'admin@boardinghouse.com',
        phone: '09171234567',
        password: 'Admin@12345',
        role: 'admin',
        created_at: dateTime(U.addMonths(today, -8), 8, 30),
      },
      {
        id: 2,
        name: 'Maria Santos',
        email: 'maria@example.com',
        phone: '0917 555 0101',
        password: 'Tenant@123',
        role: 'tenant',
        created_at: dateTime(U.addMonths(today, -4), 10, 15),
      },
      {
        id: 3,
        name: 'Juan Dela Cruz',
        email: 'juan@example.com',
        phone: '0917 555 0102',
        password: 'Tenant@123',
        role: 'tenant',
        created_at: dateTime(U.addMonths(today, -2), 14, 5),
      },
      {
        id: 4,
        name: 'Ana Reyes',
        email: 'ana@example.com',
        phone: '0917 555 0103',
        password: 'Tenant@123',
        role: 'tenant',
        created_at: dateTime(U.addDays(today, -12), 16, 40),
      },
    ];

    const rooms = [];
    const roomImages = [];
    const beds = [];

    roomDefs.forEach((def, index) => {
      const roomId = index + 1;
      const room = {
        id: roomId,
        room_number: def.room_number,
        title: def.title,
        description: def.description,
        monthly_price: def.monthly_price,
        capacity: def.capacity,
        beds_count: def.capacity,
        room_type: def.room_type,
        amenities: def.amenities,
        status: def.status,
        created_at: dateTime(U.addMonths(today, -6), 8, 0),
        updated_at: dateTime(U.addMonths(today, -6), 8, 0),
      };
      rooms.push(room);

      roomImages.push({
        id: roomId,
        room_id: roomId,
        url: `assets/rooms/${def.image}`,
        is_primary: true,
      });

      const startId = beds.length + 1;
      buildBeds(roomId, def.room_number, def.capacity, def.capacity, startId).forEach((bed) => beds.push(bed));
    });

    const reservations = [
      {
        id: 1,
        user_id: 2,
        room_id: 1,
        bed_id: 1,
        contact_number: '0917 555 0101',
        move_in_date: twoMonthsAgo,
        move_out_date: U.addMonths(twoMonthsAgo, 12),
        rental_duration: 12,
        notes: 'Please keep the room near the window if possible.',
        status: 'approved',
        admin_note: 'Welcome! Your lease is now active.',
        approved_at: dateTime(U.addDays(twoMonthsAgo, -2), 11, 20),
        created_at: dateTime(U.addDays(twoMonthsAgo, -4), 9, 10),
      },
      {
        id: 2,
        user_id: 3,
        room_id: 2,
        bed_id: 2,
        contact_number: '0917 555 0102',
        move_in_date: U.addMonths(today, -1),
        move_out_date: U.addMonths(today, 11),
        rental_duration: 12,
        notes: 'I prefer the lower deck.',
        status: 'approved',
        admin_note: 'Approved. Please settle the first month before move-in.',
        approved_at: dateTime(U.addMonths(today, -1), 13, 45),
        created_at: dateTime(U.addMonths(today, -1), 8, 30),
      },
      {
        id: 3,
        user_id: 4,
        room_id: 3,
        bed_id: 4,
        contact_number: '0917 555 0103',
        move_in_date: U.addDays(today, 10),
        move_out_date: U.addMonths(U.addDays(today, 10), 6),
        rental_duration: 6,
        notes: 'Moving in from Cebu. I would like a quiet room.',
        status: 'pending',
        admin_note: null,
        approved_at: null,
        created_at: dateTime(U.addDays(today, -1), 15, 10),
      },
      {
        id: 4,
        user_id: 2,
        room_id: 4,
        bed_id: 6,
        contact_number: '0917 555 0101',
        move_in_date: U.addMonths(today, -6),
        move_out_date: U.addMonths(today, -3),
        rental_duration: 3,
        notes: 'Short-term stay while looking for a long-term place.',
        status: 'completed',
        admin_note: 'Lease completed. Thank you!',
        approved_at: dateTime(U.addMonths(today, -6), 10, 0),
        created_at: dateTime(U.addMonths(today, -6), 8, 0),
      },
      {
        id: 5,
        user_id: 3,
        room_id: 7,
        bed_id: 11,
        contact_number: '0917 555 0102',
        move_in_date: U.addMonths(today, 2),
        move_out_date: U.addMonths(today, 8),
        rental_duration: 6,
        notes: 'Inquiry for a friend.',
        status: 'rejected',
        admin_note: 'Please submit the reservation under the actual tenant account.',
        approved_at: null,
        created_at: dateTime(U.addDays(today, -8), 17, 25),
      },
    ];

    const payments = [
      {
        id: 1,
        user_id: 2,
        room_id: 1,
        reservation_id: 1,
        amount: 4500,
        payment_month: lastMonth,
        payment_date: U.addDays(lastMonth, 4),
        payment_method: 'GCash',
        reference_number: 'GC-100245',
        status: 'paid',
        notes: 'Monthly rent payment.',
        created_at: dateTime(U.addDays(lastMonth, -2), 9, 0),
      },
      {
        id: 2,
        user_id: 2,
        room_id: 1,
        reservation_id: 1,
        amount: 4500,
        payment_month: currentMonth,
        payment_date: U.addDays(today, -3),
        payment_method: 'Cash',
        reference_number: 'OR-1002',
        status: 'overdue',
        notes: 'Partial payment received at the office.',
        created_at: dateTime(currentMonth, 9, 0),
      },
      {
        id: 3,
        user_id: 3,
        room_id: 2,
        reservation_id: 2,
        amount: 6500,
        payment_month: lastMonth,
        payment_date: U.addDays(lastMonth, 3),
        payment_method: 'Bank Transfer',
        reference_number: 'BT-8821',
        status: 'paid',
        notes: 'Monthly rent payment.',
        created_at: dateTime(U.addDays(lastMonth, -1), 9, 0),
      },
      {
        id: 4,
        user_id: 3,
        room_id: 2,
        reservation_id: 2,
        amount: 6500,
        payment_month: currentMonth,
        payment_date: null,
        payment_method: null,
        reference_number: null,
        status: 'overdue',
        notes: 'Monthly rent bill.',
        created_at: dateTime(currentMonth, 9, 0),
      },
      {
        id: 5,
        user_id: 2,
        room_id: 4,
        reservation_id: 4,
        amount: 3200,
        payment_month: fourMonthsAgo,
        payment_date: U.addDays(fourMonthsAgo, 5),
        payment_method: 'GCash',
        reference_number: 'GC-099871',
        status: 'paid',
        notes: 'Monthly rent for the budget room.',
        created_at: dateTime(U.addDays(fourMonthsAgo, -2), 9, 0),
      },
    ];

    const paymentTransactions = [
      {
        id: 1,
        payment_id: 1,
        received_by: 1,
        amount: 4500,
        payment_date: U.addDays(lastMonth, 4),
        payment_method: 'GCash',
        reference_number: 'GC-100245',
        notes: 'Full payment for the month.',
        created_at: dateTime(U.addDays(lastMonth, 4), 10, 15),
      },
      {
        id: 2,
        payment_id: 2,
        received_by: 1,
        amount: 2000,
        payment_date: U.addDays(today, -3),
        payment_method: 'Cash',
        reference_number: 'OR-1002',
        notes: 'Partial payment. Balance to follow.',
        created_at: dateTime(U.addDays(today, -3), 14, 30),
      },
      {
        id: 3,
        payment_id: 3,
        received_by: 1,
        amount: 6500,
        payment_date: U.addDays(lastMonth, 3),
        payment_method: 'Bank Transfer',
        reference_number: 'BT-8821',
        notes: 'Full payment for the month.',
        created_at: dateTime(U.addDays(lastMonth, 3), 11, 5),
      },
      {
        id: 4,
        payment_id: 5,
        received_by: 1,
        amount: 3200,
        payment_date: U.addDays(fourMonthsAgo, 5),
        payment_method: 'GCash',
        reference_number: 'GC-099871',
        notes: 'Full payment for the month.',
        created_at: dateTime(U.addDays(fourMonthsAgo, 5), 9, 50),
      },
    ];

    const notifications = [
      {
        id: 1,
        user_id: 2,
        title: 'Reservation approved',
        message:
          'Your reservation for Room 101 (Bed 1) has been approved. Welcome to Mabuhay Boarding House!',
        read_at: dateTime(U.addMonths(today, -2), 11, 25),
        created_at: dateTime(U.addMonths(today, -2), 11, 20),
      },
      {
        id: 2,
        user_id: 2,
        title: 'Initial rent bill added',
        message: `Rent for Room 101 for ${U.formatMonth(twoMonthsAgo)} has been added to your account.`,
        read_at: dateTime(U.addMonths(today, -2), 12, 0),
        created_at: dateTime(U.addMonths(today, -2), 11, 22),
      },
      {
        id: 3,
        user_id: 2,
        title: 'Partial rent payment received',
        message:
          'A partial payment of ₱2,000 has been recorded for your current rent bill. Remaining balance: ₱2,500.',
        read_at: null,
        created_at: dateTime(U.addDays(today, -3), 14, 31),
      },
      {
        id: 4,
        user_id: 3,
        title: 'Rent bill added',
        message: `Rent for Room 102 for ${U.formatMonth(currentMonth)} is now on your account.`,
        read_at: null,
        created_at: dateTime(currentMonth, 9, 0),
      },
      {
        id: 5,
        user_id: 1,
        title: 'New reservation request',
        message:
          'Ana Reyes requested Room 103 (Lower deck) for 6 months. Please review the reservation.',
        read_at: null,
        created_at: dateTime(U.addDays(today, -1), 15, 10),
      },
      {
        id: 6,
        user_id: 4,
        title: 'Welcome to Mabuhay Boarding House',
        message:
          'Your tenant account is ready. You can now browse rooms and submit reservation requests.',
        read_at: null,
        created_at: dateTime(U.addDays(today, -12), 16, 41),
      },
    ];

    const settings = {
      boarding_house_name: 'Mabuhay Boarding House',
      tagline: 'Comfortable living, right where you need it.',
      address: '123 Mabini Street, Barangay San Antonio, Quezon City',
      contact_email: 'hello@mabuhayboarding.com',
      contact_phone: '0917 123 4567',
      currency: 'PHP',
      description:
        'A clean, secure, and friendly boarding house offering comfortable rooms for students and professionals. Enjoy reliable utilities, a quiet neighborhood, and easy access to public transportation.',
      default_due_day: '5',
      late_fee_note:
        'Rent is due on the 5th of every month. Please coordinate with the administrator for any payment concerns.',
    };

    const sequences = {
      users: 5,
      rooms: 9,
      room_images: 9,
      beds: 15,
      reservations: 6,
      payments: 6,
      payment_transactions: 5,
      notifications: 7,
    };

    return {
      version: 1,
      created_at: new Date().toISOString(),
      users,
      rooms,
      room_images: roomImages,
      beds,
      reservations,
      payments,
      payment_transactions: paymentTransactions,
      notifications,
      settings,
      sequences,
    };
  }

  let state = null;

  function load() {
    const raw = storage.get(KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.users) || !Array.isArray(parsed.rooms)) {
        return null;
      }
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function save() {
    if (!state) return;
    storage.set(KEY, JSON.stringify(state));
  }

  function getState() {
    if (state) return state;
    state = load();
    if (!state) {
      state = buildSeed();
      save();
    }
    return state;
  }

  function reset() {
    state = buildSeed();
    save();
    return state;
  }

  function nextId(table) {
    const data = getState();
    const existing = data.sequences && Number(data.sequences[table]);
    let max = 0;
    if (Array.isArray(data[table])) {
      data[table].forEach((row) => {
        if (Number(row.id) > max) max = Number(row.id);
      });
    }
    const next = Math.max(existing || 0, max + 1, 1);
    data.sequences[table] = next + 1;
    return next;
  }

  function persist() {
    save();
  }

  window.BH.db = {
    KEY,
    storage,
    getState,
    save,
    persist,
    reset,
    nextId,
    buildSeed,
  };
})();
