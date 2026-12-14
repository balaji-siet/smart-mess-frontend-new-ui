import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isValidEmail, isValidPassword, validateIndianMobile } from '../utils/validationUtils';

// Helper to seed initial demo data
const seedInitialDemoData = async () => {
  const studentsRaw = await AsyncStorage.getItem('demo_students');
  const supervisorsRaw = await AsyncStorage.getItem('demo_supervisors');
  const reservationsRaw = await AsyncStorage.getItem('demo_reservations');
  const attendanceRaw = await AsyncStorage.getItem('demo_attendance');
  const menusRaw = await AsyncStorage.getItem('demo_menus');
  const notificationsRaw = await AsyncStorage.getItem('demo_notifications');
  const feedbackRaw = await AsyncStorage.getItem('demo_feedback');

  if (!studentsRaw) {
    const defaultStudents = [
      {
        id: 1,
        name: 'Test Student',
        roll_number: 'TESTSTUDENT',
        department: 'TEST',
        hostel_block: 'TEST-Block',
        mobile_number: '9876543210',
        email: 'student@test.com',
        password: 'Student@123',
        role: 'student',
        points: 45
      },
      {
        id: 2,
        name: 'Alice Smith',
        roll_number: 'RA1001',
        department: 'CSE',
        hostel_block: 'A-Block',
        mobile_number: '8015667501',
        email: 'alice@college.edu',
        password: 'Secret123',
        role: 'student',
        points: 75
      },
      {
        id: 3,
        name: 'Bob Jones',
        roll_number: 'RA1002',
        department: 'ECE',
        hostel_block: 'B-Block',
        mobile_number: '8015667502',
        email: 'bob@college.edu',
        password: 'Secret123',
        role: 'student',
        points: 60
      }
    ];
    await AsyncStorage.setItem('demo_students', JSON.stringify(defaultStudents));
  }

  if (!supervisorsRaw) {
    const defaultSupervisors = [
      {
        id: 1,
        username: 'supervisor',
        full_name: 'Test Supervisor',
        email: 'supervisor@test.com',
        password: 'Supervisor@123',
        role: 'admin'
      },
      {
        id: 2,
        username: 'admin',
        full_name: 'Mess Administrator',
        email: 'admin@shakthimess.edu',
        password: 'Admin@12345',
        role: 'admin'
      }
    ];
    await AsyncStorage.setItem('demo_supervisors', JSON.stringify(defaultSupervisors));
  }

  if (!reservationsRaw) {
    const defaultReservations = [
      { id: 1, student_id: 2, meal_type: 'breakfast', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' },
      { id: 2, student_id: 2, meal_type: 'lunch', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' },
      { id: 3, student_id: 3, meal_type: 'breakfast', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' },
      { id: 4, student_id: 2, meal_type: 'snacks', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' }
    ];
    await AsyncStorage.setItem('demo_reservations', JSON.stringify(defaultReservations));
  }

  if (!attendanceRaw) {
    const defaultAttendance = [
      { id: 1, student_id: 2, meal_type: 'breakfast', attendance_date: new Date().toISOString().split('T')[0], attendance_status: 'present' }
    ];
    await AsyncStorage.setItem('demo_attendance', JSON.stringify(defaultAttendance));
  }

  if (!menusRaw) {
    const defaultMenus = [
      { id: 1, meal_type: 'breakfast', menu_description: 'Masala Dosa, Sambhar, Podi, Milk', serving_date: new Date().toISOString().split('T')[0] },
      { id: 2, meal_type: 'lunch', menu_description: 'Rice, Sambar, Kootu, Appalam, Curd', serving_date: new Date().toISOString().split('T')[0] },
      { id: 3, meal_type: 'dinner', menu_description: 'Chapoathi, Veg Kurma, Milk', serving_date: new Date().toISOString().split('T')[0] },
      { id: 4, meal_type: 'snacks', menu_description: 'Tea/Coffee, Samosa, Biscuits', serving_date: new Date().toISOString().split('T')[0] }
    ];
    await AsyncStorage.setItem('demo_menus', JSON.stringify(defaultMenus));
  }

  if (!notificationsRaw) {
    const defaultNotifications = [
      { id: 1, title: 'Welcome to SMART MESS', message: 'Reserve your meals efficiently and reduce wastage.', target_audience: 'all', created_at: new Date().toISOString() },
      { id: 2, title: 'Breakfast Cutoff Warning', message: 'Reserve tomorrow\'s breakfast before 10:00 PM today.', target_audience: 'students', created_at: new Date().toISOString() }
    ];
    await AsyncStorage.setItem('demo_notifications', JSON.stringify(defaultNotifications));
  }

  if (!feedbackRaw) {
    const defaultFeedback = [
      {
        id: 1,
        student_id: 2,
        name: 'Alice Smith',
        roll_number: 'RA1001',
        meal_type: 'lunch',
        rating: 5,
        comments: 'Food quality is excellent today!',
        status: 'RESOLVED',
        resolution_remark: 'Thank you for your appreciation! Kitchen team notified.',
        resolved_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        student_id: 2,
        name: 'Alice Smith',
        roll_number: 'RA1001',
        meal_type: 'breakfast',
        rating: 2,
        comments: 'Idli was cold and sambar needed more salt.',
        status: 'PENDING',
        resolution_remark: '',
        resolved_at: null,
        created_at: new Date().toISOString()
      }
    ];
    await AsyncStorage.setItem('demo_feedback', JSON.stringify(defaultFeedback));
  }
};

const isLocalPreview = process.env.EXPO_PUBLIC_LOCAL_PREVIEW === 'true';

// Keep demo accounts and data confined to the explicitly enabled local preview.
const demoDataReady = isLocalPreview ? seedInitialDemoData() : Promise.resolve();

const defaultAdapter = axios.defaults.adapter;

// Use the in-memory demo API only for the local web preview.
axios.defaults.adapter = async (config) => {
  if (!isLocalPreview) {
    if (!defaultAdapter) {
      throw new Error('No network adapter is available for the configured backend.');
    }
    return (defaultAdapter as any)(config);
  }
  await demoDataReady;
  const url = config.url || '';
  const method = (config.method || 'GET').toUpperCase();
  const data = config.data
    ? (typeof config.data === 'string' ? JSON.parse(config.data) : config.data)
    : null;

  console.log(`[MOCK API] ${method} ${url}`, data);

  // Helper to construct a successful Axios response
  const successResponse = (responseData: any, status = 200) => {
    return {
      data: responseData,
      status: status,
      statusText: 'OK',
      headers: {},
      config: config
    };
  };

  // Helper to throw an Axios error
  const errorResponse = (errorMessage: string, status = 400) => {
    const errObj = new Error(errorMessage) as any;
    errObj.response = {
      data: { error: errorMessage },
      status: status,
      headers: {}
    };
    throw errObj;
  };

  // Helper to extract currently logged in student ID from headers or context
  const getLoggedInUser = async () => {
    const storedUser = await AsyncStorage.getItem('auth_user');
    if (storedUser) {
      return JSON.parse(storedUser);
    }
    return null;
  };

  try {
    // 1. Check Ping
    if (url.endsWith('/') || url.endsWith('/api') || url.split('?')[0].endsWith('/api') || url.split('?')[0].endsWith('/')) {
      return successResponse({
        message: 'Welcome to the SRI Shakthi Smart Mess API Server (Demo Mode)',
        status: 'online',
        version: '1.0.0',
        documentation: 'Offline Demo Mode Active'
      });
    }

    // 2. Authentication and Registration Endpoints
    if (url.includes('/login') || url.includes('/student/login') || url.includes('/supervisor/login')) {
      const { roll_number, password } = data || {};
      if (!roll_number || !password) {
        return errorResponse('Roll Number/Email and Password are required.');
      }

      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const supervisors = JSON.parse((await AsyncStorage.getItem('demo_supervisors')) || '[]');

      // Look up student
      const student = students.find((s: any) => 
        s.roll_number.toLowerCase() === roll_number.toLowerCase() || 
        s.email.toLowerCase() === roll_number.toLowerCase()
      );

      if (student) {
        if (student.password === password) {
          const userObj = {
            id: student.id,
            name: student.name,
            roll_number: student.roll_number,
            department: student.department,
            email: student.email,
            role: 'student',
            points: student.points || 0
          };
          return successResponse({ token: 'mock-student-jwt-token', user: userObj });
        } else {
          return errorResponse('Wrong password.');
        }
      }

      // Look up supervisor
      const supervisor = supervisors.find((sup: any) => 
        sup.username.toLowerCase() === roll_number.toLowerCase() || 
        sup.email.toLowerCase() === roll_number.toLowerCase()
      );

      if (supervisor) {
        if (supervisor.password === password) {
          const userObj = {
            id: supervisor.id,
            name: supervisor.full_name,
            roll_number: supervisor.username,
            department: 'Administration',
            email: supervisor.email,
            role: 'admin'
          };
          return successResponse({ token: 'mock-supervisor-jwt-token', user: userObj });
        } else {
          return errorResponse('Wrong password.');
        }
      }

      return errorResponse('Account not found.');
    }

    if (url.includes('/register') || url.includes('/student/register')) {
      const { name, roll_number, department, email, password, hostel_block, mobile_number, role } = data || {};

      if (!name || !roll_number || !email || !password) {
        return errorResponse('Name, Roll Number/ID, Email, and Password are required.');
      }

      if (!isValidEmail(email)) {
        return errorResponse('Enter a valid email address.');
      }

      const phoneRes = validateIndianMobile(mobile_number);
      if (!phoneRes.isValid) {
        return errorResponse('Enter a valid 10-digit mobile number.');
      }

      if (!isValidPassword(password)) {
        return errorResponse('Password must contain at least 8 characters.');
      }

      if (role === 'admin') {
        return errorResponse('Direct Admin registration is prohibited.', 403);
      }

      if (role === 'supervisor') {
        const authCode = data?.authorization_code;
        if (!authCode || !authCode.trim()) {
          return errorResponse('Supervisor registration requires authorized admin provisioning or a valid authorization code.', 403);
        }
        const empId = data?.employee_id || roll_number;
        // Register Supervisor
        const supervisors = JSON.parse((await AsyncStorage.getItem('demo_supervisors')) || '[]');
        const duplicate = supervisors.some((s: any) => s.email.toLowerCase() === email.toLowerCase() || s.username.toLowerCase() === empId.toLowerCase());
        if (duplicate) {
          return errorResponse('Email or Employee ID already registered.');
        }
        const newSupervisor = {
          id: supervisors.length + 1,
          username: empId,
          full_name: name,
          email: email,
          password: password,
          role: 'supervisor'
        };
        supervisors.push(newSupervisor);
        await AsyncStorage.setItem('demo_supervisors', JSON.stringify(supervisors));
        return successResponse({ message: 'Supervisor registered successfully' }, 201);
      } else {
        // Register Student
        const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
        const duplicate = students.some((s: any) => s.email.toLowerCase() === email.toLowerCase() || s.roll_number.toLowerCase() === roll_number.toLowerCase());
        if (duplicate) {
          return errorResponse('Email or Roll Number already registered.');
        }
        const newStudent = {
          id: students.length + 1,
          name,
          roll_number,
          department,
          hostel_block,
          mobile_number,
          email,
          password,
          role: 'student',
          points: 0
        };
        students.push(newStudent);
        await AsyncStorage.setItem('demo_students', JSON.stringify(students));
        return successResponse({ message: 'Student registered successfully' }, 201);
      }
    }

    if (url.includes('/change-password')) {
      const { identifier, current_password, new_password, confirm_password } = data || {};
      if (!identifier || !current_password || !new_password) {
        return errorResponse('Roll number/Email, current password, and new password are required.');
      }
      if (!isValidPassword(new_password)) {
        return errorResponse('New password must contain at least 8 characters.');
      }
      if (confirm_password && new_password !== confirm_password) {
        return errorResponse('New password and confirmation do not match.');
      }

      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const supervisors = JSON.parse((await AsyncStorage.getItem('demo_supervisors')) || '[]');

      const studentIdx = students.findIndex((s: any) =>
        s.roll_number.toLowerCase() === identifier.toLowerCase() ||
        s.email.toLowerCase() === identifier.toLowerCase()
      );

      if (studentIdx !== -1) {
        if (students[studentIdx].password !== current_password) {
          return errorResponse('Current password is incorrect.');
        }
        students[studentIdx].password = new_password;
        await AsyncStorage.setItem('demo_students', JSON.stringify(students));
        return successResponse({ message: 'Password changed successfully. Please log in with your new password.' });
      }

      const supIdx = supervisors.findIndex((sup: any) =>
        sup.username.toLowerCase() === identifier.toLowerCase() ||
        sup.email.toLowerCase() === identifier.toLowerCase()
      );

      if (supIdx !== -1) {
        if (supervisors[supIdx].password !== current_password) {
          return errorResponse('Current password is incorrect.');
        }
        supervisors[supIdx].password = new_password;
        await AsyncStorage.setItem('demo_supervisors', JSON.stringify(supervisors));
        return successResponse({ message: 'Password changed successfully. Please log in with your new password.' });
      }

      return errorResponse('No account found matching this identifier.', 404);
    }

    if (url.endsWith('/me')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      return successResponse(user);
    }

    // 3. Reservations Endpoints
    // 3a. Reservations counts (checked first so /reservations doesn't shadow it)
    if (url.includes('/reservations/counts')) {
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const dateParam = url.split('date=')[1]?.split('&')[0];
      const todayStr = dateParam || new Date().toISOString().split('T')[0];

      const b_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'breakfast' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const l_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'lunch' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const s_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'snacks' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const d_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'dinner' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;

      return successResponse({
        date: todayStr,
        breakfast: b_res,
        lunch: l_res,
        snacks: s_res,
        dinner: d_res,
        breakfast_count: b_res,
        lunch_count: l_res,
        snacks_count: s_res,
        dinner_count: d_res,
        total: b_res + l_res + s_res + d_res
      });
    }

    if (url.includes('/reservations/today')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const dateParam = url.split('date=')[1]?.split('&')[0];
      const todayStr = dateParam || new Date().toISOString().split('T')[0];

      let studentId = user.id;
      if (url.includes('roll_number=')) {
        const rollParam = url.split('roll_number=')[1]?.split('&')[0];
        const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
        const matched = students.find((s: any) => s.roll_number?.toLowerCase() === rollParam?.toLowerCase());
        if (matched) studentId = matched.id;
      }

      const todayRes = reservations.filter((r: any) => r.student_id === studentId && r.reservation_date === todayStr);

      const isB = todayRes.some((r: any) => r.meal_type === 'breakfast' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active'));
      const isL = todayRes.some((r: any) => r.meal_type === 'lunch' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active'));
      const isS = todayRes.some((r: any) => r.meal_type === 'snacks' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active'));
      const isD = todayRes.some((r: any) => r.meal_type === 'dinner' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active'));

      const bypass = url.includes('bypass=true');

      // Schedule window check (IST time: Snacks 13:00 - 15:00)
      const isWindowOpen = (meal: string, isBypassed: boolean) => {
        if (isBypassed) return true;
        const now = new Date();
        const istHours = (now.getUTCHours() + 5 + Math.floor((now.getUTCMinutes() + 30) / 60)) % 24;
        const istMins = (now.getUTCMinutes() + 30) % 60;
        const currentMinutes = istHours * 60 + istMins;
        const ranges: Record<string, [number, number]> = {
          breakfast: [6 * 60, 9 * 60 + 30],
          lunch: [10 * 60 + 30, 13 * 60],
          snacks: [13 * 60, 15 * 60],
          dinner: [17 * 60, 20 * 60]
        };
        const range = ranges[meal];
        return range ? currentMinutes >= range[0] && currentMinutes <= range[1] : true;
      };

      const windowDetails = {
        breakfast: { open: isWindowOpen('breakfast', bypass), open_time: '06:00', close_time: '09:30', openTime: '06:00', closeTime: '09:30' },
        lunch: { open: isWindowOpen('lunch', bypass), open_time: '10:30', close_time: '13:00', openTime: '10:30', closeTime: '13:00' },
        snacks: { open: isWindowOpen('snacks', bypass), open_time: '13:00', close_time: '15:00', openTime: '13:00', closeTime: '15:00' },
        dinner: { open: isWindowOpen('dinner', bypass), open_time: '17:00', close_time: '20:00', openTime: '17:00', closeTime: '20:00' }
      };

      const windows = {
        breakfast: windowDetails.breakfast.open,
        lunch: windowDetails.lunch.open,
        snacks: windowDetails.snacks.open,
        dinner: windowDetails.dinner.open
      };

      // Composite dual compatibility: array iteration for array consumers and named properties for object consumers
      const resPayload: any = Object.assign([...todayRes], {
        date: todayStr,
        breakfast: isB,
        lunch: isL,
        snacks: isS,
        dinner: isD,
        reservations: {
          breakfast: isB,
          lunch: isL,
          snacks: isS,
          dinner: isD
        },
        meals: todayRes,
        windows,
        windowDetails,
        settings: {
          date: todayStr,
          ...windowDetails
        },
        hasReserved: isB || isL || isS || isD,
        serverTime: new Date().toISOString()
      });

      return successResponse(resPayload);
    }

    if (url.includes('/reservations/history')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const userRes = reservations.filter((r: any) => r.student_id === user.id);
      return successResponse(userRes);
    }

    if (method === 'POST' && (url.includes('/reservations') || url.includes('/reserve-meal'))) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);

      const { reservations: newResList } = data || {};
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const targetDate = data?.date || new Date().toISOString().split('T')[0];

      let studentId = user.id;
      if (data?.roll_number) {
        const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
        const matched = students.find((s: any) => s.roll_number?.toLowerCase() === data.roll_number?.toLowerCase());
        if (matched) studentId = matched.id;
      }

      // Remove existing for target date and student
      const filtered = reservations.filter((r: any) => !(r.student_id === studentId && r.reservation_date === targetDate));

      // Append new ones
      if (Array.isArray(newResList)) {
        newResList.forEach((item: any) => {
          filtered.push({
            id: filtered.length + 1,
            student_id: studentId,
            meal_type: (item.meal_type || '').toLowerCase(),
            reservation_date: targetDate,
            reservation_status: item.reservation_status || 'confirmed'
          });
        });
      } else if (data && (data.breakfast !== undefined || data.lunch !== undefined || data.snacks !== undefined || data.dinner !== undefined)) {
        const mealsToReserve = [
          { type: 'breakfast', reserved: Boolean(data.breakfast) },
          { type: 'lunch', reserved: Boolean(data.lunch) },
          { type: 'snacks', reserved: Boolean(data.snacks) },
          { type: 'dinner', reserved: Boolean(data.dinner) }
        ];
        mealsToReserve.forEach(m => {
          if (m.reserved) {
            filtered.push({
              id: filtered.length + 1,
              student_id: studentId,
              meal_type: m.type,
              reservation_date: targetDate,
              reservation_status: 'confirmed'
            });
          }
        });
      } else if (data && data.meal_type) {
        filtered.push({
          id: filtered.length + 1,
          student_id: studentId,
          meal_type: String(data.meal_type).toLowerCase(),
          reservation_date: targetDate,
          reservation_status: 'confirmed'
        });
      }

      await AsyncStorage.setItem('demo_reservations', JSON.stringify(filtered));
      return successResponse({
        message: 'Reservations saved successfully',
        reservation: {
          date: targetDate,
          breakfast: Boolean(data?.breakfast),
          lunch: Boolean(data?.lunch),
          snacks: Boolean(data?.snacks),
          dinner: Boolean(data?.dinner)
        }
      });
    }

    if (url.includes('/cancel-reservation')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const { meal_type, date } = data || {};
      const targetDate = date || new Date().toISOString().split('T')[0];

      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');

      if (meal_type) {
        const normMeal = String(meal_type).toLowerCase();
        const item = reservations.find((r: any) => r.student_id === user.id && r.reservation_date === targetDate && (r.meal_type || '').toLowerCase() === normMeal);
        if (item) {
          item.reservation_status = 'cancelled';
        }
      } else {
        // Cancel all meals for target date
        reservations.forEach((r: any) => {
          if (r.student_id === user.id && r.reservation_date === targetDate) {
            r.reservation_status = 'cancelled';
          }
        });
      }
      await AsyncStorage.setItem('demo_reservations', JSON.stringify(reservations));
      return successResponse({ message: 'Reservation cancelled successfully' });
    }

    // 4. Attendance
    if (url.includes('/attendance/today')) {
      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const attendance = JSON.parse((await AsyncStorage.getItem('demo_attendance')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const b_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'breakfast' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const l_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'lunch' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const s_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'snacks' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const d_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'dinner' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;

      const present = attendance.filter((a: any) => a.attendance_date === todayStr && a.attendance_status === 'present').length;
      const totalRes = b_res + l_res + s_res + d_res;

      return successResponse({
        breakfast_count: b_res,
        lunch_count: l_res,
        snacks_count: s_res,
        dinner_count: d_res,
        breakfast: b_res,
        lunch: l_res,
        snacks: s_res,
        dinner: d_res,
        total_students: students.length,
        total_reserved: totalRes,
        actual_attendance: present,
        not_attended: Math.max(0, totalRes - present),
        attendance_percentage: totalRes > 0 ? Math.round((present / totalRes) * 100) : 0,
        dailyAttendance: present
      });
    }

    if (url.includes('/attendance/history') || url.includes('/attendance/all') || url.includes('/attendance/student')) {
      const attendance = JSON.parse((await AsyncStorage.getItem('demo_attendance')) || '[]');
      return successResponse(attendance);
    }

    // 5. Forecasts
    if (url.includes('/forecasts')) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomStr = tomorrow.toISOString().split('T')[0];

      return successResponse([
        { date: tomStr, meal_type: 'breakfast', predicted_count: 85 },
        { date: tomStr, meal_type: 'lunch', predicted_count: 142 },
        { date: tomStr, meal_type: 'snacks', predicted_count: 65 },
        { date: tomStr, meal_type: 'dinner', predicted_count: 110 }
      ]);
    }

    // 6. Notifications
    if (url.includes('/notifications')) {
      if (method === 'POST' || url.includes('/create')) {
        const { title, message, target_audience } = data || {};
        const notifications = JSON.parse((await AsyncStorage.getItem('demo_notifications')) || '[]');
        const newNotif = {
          id: notifications.length + 1,
          title,
          message,
          target_audience: target_audience || 'all',
          created_at: new Date().toISOString()
        };
        notifications.push(newNotif);
        await AsyncStorage.setItem('demo_notifications', JSON.stringify(notifications));
        return successResponse({ message: 'Notification created successfully' }, 201);
      } else {
        const notifications = JSON.parse((await AsyncStorage.getItem('demo_notifications')) || '[]');
        return successResponse(notifications);
      }
    }

    // 7. Menu
    if (url.includes('/menu')) {
      if (method === 'POST' || url.includes('/create')) {
        const { meal_type, menu_description, serving_date } = data || {};
        const menus = JSON.parse((await AsyncStorage.getItem('demo_menus')) || '[]');
        const filtered = menus.filter((m: any) => !(m.meal_type === meal_type && m.serving_date === serving_date));
        filtered.push({
          id: menus.length + 1,
          meal_type,
          menu_description,
          serving_date
        });
        await AsyncStorage.setItem('demo_menus', JSON.stringify(filtered));
        return successResponse({ message: 'Menu created successfully' }, 201);
      } else {
        const menus = JSON.parse((await AsyncStorage.getItem('demo_menus')) || '[]');
        const date = url.split('date=')[1] || new Date().toISOString().split('T')[0];
        const dayMenu = menus.filter((m: any) => m.serving_date === date);
        return successResponse(dayMenu);
      }
    }

    // 8. Leaderboard
    if (url.includes('/leaderboard')) {
      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const sorted = students.sort((a: any, b: any) => (b.points || 0) - (a.points || 0));
      return successResponse(sorted);
    }

    // 9. Ratings / Feedback / Complaint Management
    if (url.includes('/feedback/my')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
      const myFeedback = feedback.filter((f: any) => f.student_id === user.id || f.roll_number === user.roll_number);
      return successResponse(myFeedback);
    }

    if (method === 'PATCH' && url.includes('/feedback') && url.includes('/status')) {
      const { status, remark, resolution_remark } = data || {};
      const feedbackId = url.split('/feedback/')[1]?.split('/status')[0];
      const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
      const item = feedback.find((f: any) => String(f.id) === String(feedbackId));
      if (!item) return errorResponse('Complaint not found', 404);

      const targetStatus = String(status || '').toUpperCase();
      const cleanRemark = remark || resolution_remark || '';
      if ((targetStatus === 'RESOLVED' || targetStatus === 'REJECTED') && !cleanRemark.trim()) {
        return errorResponse('Remark is mandatory for status update', 400);
      }

      item.status = targetStatus;
      item.resolution_remark = cleanRemark;
      item.resolved_at = (targetStatus === 'RESOLVED' || targetStatus === 'REJECTED') ? new Date().toISOString() : null;
      if (!item.status_history) item.status_history = [];
      item.status_history.push({
        from_status: item.status || 'PENDING',
        to_status: targetStatus,
        supervisor_id: 'SUP001',
        supervisor_name: 'Supervisor',
        remark: cleanRemark,
        timestamp: new Date().toISOString()
      });

      await AsyncStorage.setItem('demo_feedback', JSON.stringify(feedback));
      return successResponse({ message: 'Complaint status updated successfully', complaint: item });
    }

    if (url.includes('/feedback/counts')) {
      const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
      const counts = {
        TOTAL: feedback.length,
        PENDING: feedback.filter((f: any) => !f.status || f.status === 'PENDING').length,
        IN_PROGRESS: feedback.filter((f: any) => f.status === 'IN_PROGRESS').length,
        RESOLVED: feedback.filter((f: any) => f.status === 'RESOLVED').length,
        REJECTED: feedback.filter((f: any) => f.status === 'REJECTED').length,
      };
      return successResponse({ success: true, counts });
    }

    if (url.includes('/ratings') || url.includes('/feedback')) {
      if (method === 'POST') {
        const user = await getLoggedInUser();
        const { rating, comments, meal_type, mealType, photo, photo_base64 } = data || {};
        const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
        const newRecord = {
          id: feedback.length + 1,
          student_id: user ? user.id : 1,
          name: user ? user.name : 'Student',
          roll_number: user ? user.roll_number : '2026CS101',
          meal_type: meal_type || mealType || 'breakfast',
          rating,
          comments,
          photo_url: photo || photo_base64 ? '/uploads/feedback/demo_sample.jpg' : '',
          status: 'PENDING',
          resolution_remark: '',
          resolved_at: null,
          created_at: new Date().toISOString()
        };
        feedback.push(newRecord);
        await AsyncStorage.setItem('demo_feedback', JSON.stringify(feedback));
        return successResponse({ message: 'Feedback submitted successfully', feedback: newRecord }, 201);
      } else {
        const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
        return successResponse(feedback);
      }
    }

    // 10. Reports Export
    if (url.includes('/nfc/reports/export') || url.includes('/reports/export')) {
      const todayDate = new Date().toISOString().split('T')[0];
      const csv = 'Date,Roll Number,Name,Meal Type,Status,Entry Time\n' +
        `${todayDate},STU001,Arun Kumar,breakfast,Present,08:15 AM\n` +
        `${todayDate},STU001,Arun Kumar,lunch,Present,01:10 PM\n` +
        `${todayDate},STU001,Arun Kumar,snacks,Present,04:20 PM\n` +
        `${todayDate},STU001,Arun Kumar,dinner,Present,08:00 PM\n`;
      return successResponse(csv);
    }

    // 11. Reports / Dashboard Stats
    if (url.includes('/dashboard') || url.includes('/nfc/reports') || url.includes('/reports/daily')) {
      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const b_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'breakfast' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const l_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'lunch' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const s_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'snacks' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;
      const d_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'dinner' && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;

      return successResponse({
        totalStudents: students.length,
        total_students: students.length,
        breakfastReservations: b_res,
        lunchReservations: l_res,
        snacksReservations: s_res,
        dinnerReservations: d_res,
        breakfast_count: b_res,
        lunch_count: l_res,
        snacks_count: s_res,
        dinner_count: d_res,
        dailyAttendance: 4,
        present_students: 4,
        absent_students: Math.max(0, students.length - 4),
        weeklyAttendance: 24,
        monthlyAttendance: 96,
        participationPercentage: 88,
        attendance_percentage: 88
      });
    }

    // 11. Debug Cutoff SMS Notifier
    if (url.includes('/debug/trigger-notification')) {
      const { mealType = 'snacks', date = new Date().toISOString().split('T')[0], time = '15:00', customPhoneNumber, phoneNumber } = data || {};
      const normMeal = String(mealType).toLowerCase();
      const targetPhone = phoneNumber || customPhoneNumber || '8015667502';
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const count = reservations.filter((r: any) => r.reservation_date === date && (r.meal_type || '').toLowerCase() === normMeal && (r.reservation_status === 'confirmed' || r.reservation_status === 'reserved' || r.status === 'active')).length;

      const log = `Sri Shakthi Smart Mess final ${normMeal.toUpperCase()} report for ${date}: ${count} student(s) confirmed. Cutoff closed at ${time}. MOCK SMS sent to ${targetPhone}.`;
      return successResponse({
        success: true,
        message: 'Notification triggered successfully',
        count: count,
        sms: {
          accepted: true,
          provider: 'MOCK_SMS_GATEWAY',
          messageId: 'mock-sms-' + Date.now(),
          recipient: targetPhone
        },
        log: log
      });
    }

    // 12. Meal Settings & Timings
    if (url.includes('/meal-settings')) {
      const storedSettings = JSON.parse((await AsyncStorage.getItem('demo_meal_settings')) || 'null');
      const defaultSettings = {
        date: new Date().toISOString().split('T')[0],
        breakfast: { open_time: '06:00', close_time: '09:30', enabled: true, sms_sent: false },
        lunch: { open_time: '10:30', close_time: '13:00', enabled: true, sms_sent: false },
        snacks: { open_time: '13:00', close_time: '15:00', enabled: true, sms_sent: false },
        dinner: { open_time: '17:00', close_time: '20:00', enabled: true, sms_sent: false }
      };

      if (method === 'POST') {
        const newSettings = { ...defaultSettings, ...(storedSettings || {}), ...(data || {}) };
        await AsyncStorage.setItem('demo_meal_settings', JSON.stringify(newSettings));
        return successResponse({ message: 'Settings saved successfully', settings: newSettings });
      }

      const currentSettings = storedSettings || defaultSettings;
      return successResponse({
        settings: currentSettings,
        reservationCounts: {
          breakfast: 0,
          lunch: 0,
          snacks: 0,
          dinner: 0,
          total: 0
        }
      });
    }


    // Fallback/Non-supported API paths
    return successResponse([]);
  } catch (err: any) {
    throw err;
  }
};
