import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
        password: 'shakthi_mess_supervisor_token_xyz',
        role: 'admin'
      }
    ];
    await AsyncStorage.setItem('demo_supervisors', JSON.stringify(defaultSupervisors));
  }

  if (!reservationsRaw) {
    const defaultReservations = [
      { id: 1, student_id: 2, meal_type: 'breakfast', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' },
      { id: 2, student_id: 2, meal_type: 'lunch', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' },
      { id: 3, student_id: 3, meal_type: 'breakfast', reservation_date: new Date().toISOString().split('T')[0], reservation_status: 'confirmed' }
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
      { id: 3, meal_type: 'dinner', menu_description: 'Chapoathi, Veg Kurma, Milk', serving_date: new Date().toISOString().split('T')[0] }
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
      { id: 1, student_id: 2, rating: 5, comments: 'Food quality is excellent today!', created_at: new Date().toISOString() }
    ];
    await AsyncStorage.setItem('demo_feedback', JSON.stringify(defaultFeedback));
  }
};

// Auto-seed on import
seedInitialDemoData();

const defaultAdapter = axios.defaults.adapter;

// Custom Axios Adapter (DISABLED - Routing all requests directly to the Express + MySQL backend)
axios.defaults.adapter = async (config) => {
  if (defaultAdapter) {
    return (defaultAdapter as any)(config);
  }
  const url = config.url || '';
  const method = (config.method || 'GET').toUpperCase();
  const data = config.data ? JSON.parse(config.data) : null;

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

      if (role === 'admin' || role === 'supervisor') {
        // Register Supervisor
        const supervisors = JSON.parse((await AsyncStorage.getItem('demo_supervisors')) || '[]');
        const duplicate = supervisors.some((s: any) => s.email.toLowerCase() === email.toLowerCase() || s.username.toLowerCase() === roll_number.toLowerCase());
        if (duplicate) {
          return errorResponse('Email or Employee ID already registered.');
        }
        const newSupervisor = {
          id: supervisors.length + 1,
          username: roll_number,
          full_name: name,
          email: email,
          password: password,
          role: 'admin'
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

    if (url.endsWith('/me')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      return successResponse(user);
    }

    // 3. Reservations Endpoints
    if (url.includes('/reservations/today')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const todayRes = reservations.filter((r: any) => r.student_id === user.id && r.reservation_date === todayStr);
      return successResponse(todayRes);
    }

    if (url.includes('/reservations/history')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const userRes = reservations.filter((r: any) => r.student_id === user.id);
      return successResponse(userRes);
    }

    if (url.includes('/reservations') || url.includes('/reserve-meal')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);

      const { reservations: newResList } = data || {};
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      // Remove existing for today
      const filtered = reservations.filter((r: any) => !(r.student_id === user.id && r.reservation_date === todayStr));

      // Append new ones
      if (Array.isArray(newResList)) {
        newResList.forEach((item: any) => {
          filtered.push({
            id: filtered.length + 1,
            student_id: user.id,
            meal_type: item.meal_type,
            reservation_date: todayStr,
            reservation_status: item.reservation_status || 'confirmed'
          });
        });
      } else if (data && data.meal_type) {
        filtered.push({
          id: filtered.length + 1,
          student_id: user.id,
          meal_type: data.meal_type,
          reservation_date: todayStr,
          reservation_status: 'confirmed'
        });
      }

      await AsyncStorage.setItem('demo_reservations', JSON.stringify(filtered));
      return successResponse({ message: 'Reservations saved successfully' });
    }

    if (url.includes('/cancel-reservation')) {
      const user = await getLoggedInUser();
      if (!user) return errorResponse('Unauthorized', 401);
      const { meal_type } = data || {};

      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const item = reservations.find((r: any) => r.student_id === user.id && r.reservation_date === todayStr && r.meal_type === meal_type);
      if (item) {
        item.reservation_status = 'cancelled';
        await AsyncStorage.setItem('demo_reservations', JSON.stringify(reservations));
      }
      return successResponse({ message: 'Reservation cancelled successfully' });
    }

    // 4. Attendance
    if (url.includes('/attendance/today')) {
      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const attendance = JSON.parse((await AsyncStorage.getItem('demo_attendance')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const b_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'breakfast' && r.reservation_status === 'confirmed').length;
      const l_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'lunch' && r.reservation_status === 'confirmed').length;
      const d_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'dinner' && r.reservation_status === 'confirmed').length;

      const present = attendance.filter((a: any) => a.attendance_date === todayStr && a.attendance_status === 'present').length;

      return successResponse({
        breakfast_count: b_res,
        lunch_count: l_res,
        dinner_count: d_res,
        total_students: students.length,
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

    // 9. Ratings / Feedback
    if (url.includes('/ratings') || url.includes('/feedback')) {
      if (method === 'POST') {
        const user = await getLoggedInUser();
        const { rating, comments } = data || {};
        const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
        feedback.push({
          id: feedback.length + 1,
          student_id: user ? user.id : 1,
          rating,
          comments,
          created_at: new Date().toISOString()
        });
        await AsyncStorage.setItem('demo_feedback', JSON.stringify(feedback));
        return successResponse({ message: 'Feedback submitted successfully' }, 201);
      } else {
        const feedback = JSON.parse((await AsyncStorage.getItem('demo_feedback')) || '[]');
        return successResponse(feedback);
      }
    }

    // 10. Reports / Dashboard Stats
    if (url.includes('/dashboard') || url.includes('/nfc/reports') || url.includes('/reports/daily')) {
      const students = JSON.parse((await AsyncStorage.getItem('demo_students')) || '[]');
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const todayStr = new Date().toISOString().split('T')[0];

      const b_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'breakfast' && r.reservation_status === 'confirmed').length;
      const l_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'lunch' && r.reservation_status === 'confirmed').length;
      const d_res = reservations.filter((r: any) => r.reservation_date === todayStr && r.meal_type === 'dinner' && r.reservation_status === 'confirmed').length;

      return successResponse({
        totalStudents: students.length,
        breakfastReservations: b_res,
        lunchReservations: l_res,
        dinnerReservations: d_res,
        dailyAttendance: 4,
        weeklyAttendance: 24,
        monthlyAttendance: 96,
        participationPercentage: 88
      });
    }

    // 11. Debug Cutoff SMS Notifier
    if (url.includes('/debug/trigger-notification')) {
      const { mealType, date, time, customPhoneNumber } = data || {};
      const reservations = JSON.parse((await AsyncStorage.getItem('demo_reservations')) || '[]');
      const count = reservations.filter((r: any) => r.reservation_date === date && r.meal_type === mealType && r.reservation_status === 'confirmed').length;

      const log = `Sri Shakthi Smart Mess final ${mealType.toUpperCase()} report for ${date}: ${count} student(s) confirmed. Cutoff closed at ${time}. MOCK SMS sent to ${customPhoneNumber || '8015667502'}.`;
      return successResponse({ message: 'Notification triggered successfully', log: log });
    }

    // Fallback/Non-supported API paths
    return successResponse([]);
  } catch (err: any) {
    throw err;
  }
};
