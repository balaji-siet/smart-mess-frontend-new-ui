/**
 * SMART MESS — Centralized Demonstration Data Fixtures
 * 
 * Fictional, realistic sample records for presentation and QA testing.
 * All identities, counts, and metrics are mathematically consistent.
 * Strictly local frontend fixtures — never uploaded or written to MongoDB.
 */

// 1. Student Sample Data (12 Fictional Hostel Students)
export interface DemoStudent {
  _id: string;
  id: string;
  name: string;
  roll_number: string;
  department: string;
  year?: string;
  hostel_block: string;
  room_number: string;
  points: number;
  status: 'ACTIVE' | 'ON_LEAVE';
  email: string;
  avatar_initial: string;
}

export const DEMO_STUDENTS: DemoStudent[] = [
  {
    _id: 'demo_stu_001',
    id: 'demo_stu_001',
    name: 'Arun Kumar',
    roll_number: 'STU001',
    department: 'CSE',
    year: 'Year 3',
    hostel_block: 'Block A',
    room_number: 'A-204',
    points: 990,
    status: 'ACTIVE',
    email: 'stu001@smartmess.edu',
    avatar_initial: 'A'
  },
  {
    _id: 'demo_stu_002',
    id: 'demo_stu_002',
    name: 'Priya S',
    roll_number: 'STU002',
    department: 'ECE',
    year: 'Year 2',
    hostel_block: 'Block B',
    room_number: 'B-112',
    points: 960,
    status: 'ACTIVE',
    email: 'stu002@smartmess.edu',
    avatar_initial: 'P'
  },
  {
    _id: 'demo_stu_003',
    id: 'demo_stu_003',
    name: 'Rajesh V',
    roll_number: 'STU003',
    department: 'MECH',
    year: 'Year 4',
    hostel_block: 'Block A',
    room_number: 'A-315',
    points: 925,
    status: 'ACTIVE',
    email: 'stu003@smartmess.edu',
    avatar_initial: 'R'
  },
  {
    _id: 'demo_stu_004',
    id: 'demo_stu_004',
    name: 'Sneha R',
    roll_number: 'STU004',
    department: 'IT',
    year: 'Year 3',
    hostel_block: 'Block B',
    room_number: 'B-208',
    points: 910,
    status: 'ACTIVE',
    email: 'stu004@smartmess.edu',
    avatar_initial: 'S'
  },
  {
    _id: 'demo_stu_005',
    id: 'demo_stu_005',
    name: 'Karthik M',
    roll_number: 'STU005',
    department: 'AIDS',
    year: 'Year 2',
    hostel_block: 'Block C',
    room_number: 'C-104',
    points: 885,
    status: 'ACTIVE',
    email: 'stu005@smartmess.edu',
    avatar_initial: 'K'
  },
  {
    _id: 'demo_stu_006',
    id: 'demo_stu_006',
    name: 'Ananya P',
    roll_number: 'STU006',
    department: 'CIVIL',
    year: 'Year 3',
    hostel_block: 'Block B',
    room_number: 'B-305',
    points: 870,
    status: 'ACTIVE',
    email: 'stu006@smartmess.edu',
    avatar_initial: 'A'
  },
  {
    _id: 'demo_stu_007',
    id: 'demo_stu_007',
    name: 'Vikram T',
    roll_number: 'STU007',
    department: 'EEE',
    year: 'Year 4',
    hostel_block: 'Block A',
    room_number: 'A-108',
    points: 840,
    status: 'ACTIVE',
    email: 'stu007@smartmess.edu',
    avatar_initial: 'V'
  },
  {
    _id: 'demo_stu_008',
    id: 'demo_stu_008',
    name: 'Divya K',
    roll_number: 'STU008',
    department: 'BIOTECH',
    year: 'Year 2',
    hostel_block: 'Block B',
    room_number: 'B-119',
    points: 820,
    status: 'ACTIVE',
    email: 'stu008@smartmess.edu',
    avatar_initial: 'D'
  },
  {
    _id: 'demo_stu_009',
    id: 'demo_stu_009',
    name: 'Mohammed Farooq',
    roll_number: 'STU009',
    department: 'CSE',
    year: 'Year 3',
    hostel_block: 'Block C',
    room_number: 'C-210',
    points: 805,
    status: 'ACTIVE',
    email: 'stu009@smartmess.edu',
    avatar_initial: 'M'
  },
  {
    _id: 'demo_stu_010',
    id: 'demo_stu_010',
    name: 'Rahul S',
    roll_number: 'STU010',
    department: 'ECE',
    year: 'Year 1',
    hostel_block: 'Block A',
    room_number: 'A-102',
    points: 780,
    status: 'ACTIVE',
    email: 'stu010@smartmess.edu',
    avatar_initial: 'R'
  },
  {
    _id: 'demo_stu_011',
    id: 'demo_stu_011',
    name: 'Meera Nair',
    roll_number: 'STU011',
    department: 'IT',
    year: 'Year 2',
    hostel_block: 'Block B',
    room_number: 'B-214',
    points: 760,
    status: 'ACTIVE',
    email: 'stu011@smartmess.edu',
    avatar_initial: 'M'
  },
  {
    _id: 'demo_stu_012',
    id: 'demo_stu_012',
    name: 'Suresh Babu',
    roll_number: 'STU012',
    department: 'MECH',
    year: 'Year 3',
    hostel_block: 'Block C',
    room_number: 'C-302',
    points: 740,
    status: 'ACTIVE',
    email: 'stu012@smartmess.edu',
    avatar_initial: 'S'
  }
];

// 2. Supervisor Dashboard Today Counts (Mathematically Consistent)
export const DEMO_SUPERVISOR_TODAY_COUNTS = {
  breakfast_count: 701,
  lunch_count: 774,
  dinner_count: 721
};

export const DEMO_SUPERVISOR_RESERVATIONS = {
  breakfast: 742,
  lunch: 815,
  dinner: 768,
  total: 2325
};

export const DEMO_SUPERVISOR_STATS = {
  totalStudents: 1000,
  breakfastReserved: 742,
  lunchReserved: 815,
  dinnerReserved: 768,
  breakfastAttendance: 701,
  lunchAttendance: 774,
  dinnerAttendance: 721,
  pendingSync: 0,
  foodWastePct: 5.03, // ((815 - 774) / 815) * 100 = 5.03%
  attendanceRate: 95.0 // (774 / 815) * 100 = 94.97% -> 95%
};

// 3. 7-Day History Chart Data (Mon to Sun)
export interface DemoHistoryRecord {
  date: string;
  breakfast_count: number;
  lunch_count: number;
  dinner_count: number;
  reserved?: number;
  attended?: number;
  unused?: number;
}

export const DEMO_HISTORY_CHART: DemoHistoryRecord[] = [
  { date: '2026-09-08', breakfast_count: 670, lunch_count: 715, dinner_count: 685, reserved: 760, attended: 715, unused: 45 },
  { date: '2026-09-09', breakfast_count: 695, lunch_count: 741, dinner_count: 710, reserved: 780, attended: 741, unused: 39 },
  { date: '2026-09-10', breakfast_count: 720, lunch_count: 772, dinner_count: 735, reserved: 810, attended: 772, unused: 38 },
  { date: '2026-09-11', breakfast_count: 705, lunch_count: 753, dinner_count: 720, reserved: 790, attended: 753, unused: 37 },
  { date: '2026-09-12', breakfast_count: 735, lunch_count: 786, dinner_count: 750, reserved: 825, attended: 786, unused: 39 },
  { date: '2026-09-13', breakfast_count: 640, lunch_count: 671, dinner_count: 630, reserved: 700, attended: 671, unused: 29 },
  { date: '2026-09-14', breakfast_count: 625, lunch_count: 652, dinner_count: 615, reserved: 680, attended: 652, unused: 28 }
];

// 4. AI Forecasts Sample Data
export const DEMO_FORECASTS = [
  { date: '2026-09-15', meal_type: 'breakfast' as const, predicted_count: 740 },
  { date: '2026-09-15', meal_type: 'lunch' as const, predicted_count: 810 },
  { date: '2026-09-15', meal_type: 'dinner' as const, predicted_count: 765 }
];

// 5. Feedback Sample Data (Supervisor Feedback History & Student Screen)
export interface DemoFeedbackRecord {
  id: string;
  rating: number;
  comments: string;
  photo_url?: string;
  meal_type: string;
  created_at: string;
  name: string;
  roll_number: string;
  department: string;
  hostel_block: string;
  status?: 'NEW' | 'REVIEWED' | 'RESOLVED';
}

export const DEMO_FEEDBACK_LIST: DemoFeedbackRecord[] = [
  {
    id: 'fb_demo_01',
    rating: 5,
    comments: 'Breakfast quality was good today. Sambar taste and hot idlis were on point.',
    meal_type: 'breakfast',
    created_at: '2026-09-14T08:45:00.000Z',
    name: 'Arun Kumar',
    roll_number: 'STU001',
    department: 'CSE',
    hostel_block: 'Block A',
    status: 'REVIEWED'
  },
  {
    id: 'fb_demo_02',
    rating: 3,
    comments: 'Please reduce excess spice in dinner kurma. Otherwise chapati was very soft.',
    meal_type: 'dinner',
    created_at: '2026-09-13T20:15:00.000Z',
    name: 'Priya S',
    roll_number: 'STU002',
    department: 'ECE',
    hostel_block: 'Block B',
    status: 'RESOLVED'
  },
  {
    id: 'fb_demo_03',
    rating: 5,
    comments: 'Lunch serving time was smooth. Curd rice and mango pickle were fresh.',
    meal_type: 'lunch',
    created_at: '2026-09-13T13:30:00.000Z',
    name: 'Rajesh V',
    roll_number: 'STU003',
    department: 'MECH',
    hostel_block: 'Block A',
    status: 'REVIEWED'
  },
  {
    id: 'fb_demo_04',
    rating: 4,
    comments: 'Chapati quantity could be increased by one per plate during rush hours.',
    meal_type: 'dinner',
    created_at: '2026-09-12T20:30:00.000Z',
    name: 'Sneha R',
    roll_number: 'STU004',
    department: 'IT',
    hostel_block: 'Block B',
    status: 'NEW'
  },
  {
    id: 'fb_demo_05',
    rating: 5,
    comments: 'Dining area cleanliness was good today. Handwash counter was replenished promptly.',
    meal_type: 'lunch',
    created_at: '2026-09-12T13:45:00.000Z',
    name: 'Karthik M',
    roll_number: 'STU005',
    department: 'AIDS',
    hostel_block: 'Block C',
    status: 'RESOLVED'
  },
  {
    id: 'fb_demo_06',
    rating: 4,
    comments: 'Please include more vegetable options in vegetable curry on Wednesday lunch.',
    meal_type: 'lunch',
    created_at: '2026-09-11T13:20:00.000Z',
    name: 'Ananya P',
    roll_number: 'STU006',
    department: 'CIVIL',
    hostel_block: 'Block B',
    status: 'REVIEWED'
  },
  {
    id: 'fb_demo_07',
    rating: 5,
    comments: 'Poha and peanut chutney were delicious for breakfast! Very light and healthy.',
    meal_type: 'breakfast',
    created_at: '2026-09-11T08:30:00.000Z',
    name: 'Vikram T',
    roll_number: 'STU007',
    department: 'EEE',
    hostel_block: 'Block A',
    status: 'RESOLVED'
  },
  {
    id: 'fb_demo_08',
    rating: 4,
    comments: 'Tea quality has noticeably improved this week. Thanks kitchen team.',
    meal_type: 'breakfast',
    created_at: '2026-09-10T08:50:00.000Z',
    name: 'Divya K',
    roll_number: 'STU008',
    department: 'BIOTECH',
    hostel_block: 'Block B',
    status: 'REVIEWED'
  }
];

export const DEMO_FEEDBACK_SUMMARY = {
  averageRating: 4.4,
  totalFeedback: 48
};

// Feedback photo placeholder for web/demo history. Display only; never uploaded.
export const DEMO_FEEDBACK_PHOTO_PLACEHOLDER = {
  label: 'No photo attached',
  detail: 'Safe demo placeholder'
};

// 6. Food Waste Analytics Sample Data
export const DEMO_WASTE_ANALYTICS = {
  prepared_meals: 820,
  reserved_count: 815,
  actual_attendance: 774,
  missed_meals: 41,
  food_waste_kg: '18.5',
  food_waste_percentage: 5.03, // ((815 - 774) / 815) * 100
  attendance_accuracy: 95.0, // (774 / 815) * 100
  weekly_comparison_delta: -3.2 // 3.2% reduction in food waste compared to last week
};

// 7. Non-Attending Students (No-Show List)
export const DEMO_NON_ATTENDING_STUDENTS = [
  {
    student_name: 'Rahul S',
    roll_number: 'STU010',
    department: 'ECE',
    hostel_block: 'Block A',
    meal_type: 'lunch',
    status: 'ABSENT'
  },
  {
    student_name: 'Meera Nair',
    roll_number: 'STU011',
    department: 'IT',
    hostel_block: 'Block B',
    meal_type: 'lunch',
    status: 'ABSENT'
  },
  {
    student_name: 'Suresh Babu',
    roll_number: 'STU012',
    department: 'MECH',
    hostel_block: 'Block C',
    meal_type: 'lunch',
    status: 'ABSENT'
  },
  {
    student_name: 'Ananya P',
    roll_number: 'STU006',
    department: 'CIVIL',
    hostel_block: 'Block B',
    meal_type: 'lunch',
    status: 'ABSENT'
  },
  {
    student_name: 'Vikram T',
    roll_number: 'STU007',
    department: 'EEE',
    hostel_block: 'Block A',
    meal_type: 'lunch',
    status: 'ABSENT'
  },
  {
    student_name: 'Mohammed Farooq',
    roll_number: 'STU009',
    department: 'CSE',
    hostel_block: 'Block C',
    meal_type: 'lunch',
    status: 'ABSENT'
  }
];

// 8. Live Attendance Terminal Sample Scans (NfcAttendanceDashboardScreen)
export const DEMO_LIVE_SCANS = [
  {
    student_name: 'Arun Kumar',
    roll_number: 'STU001',
    department: 'CSE',
    hostel_block: 'Block A',
    meal_type: 'lunch',
    entry_time: '12:45 PM',
    date: '2026-09-14'
  },
  {
    student_name: 'Priya S',
    roll_number: 'STU002',
    department: 'ECE',
    hostel_block: 'Block B',
    meal_type: 'lunch',
    entry_time: '12:48 PM',
    date: '2026-09-14'
  },
  {
    student_name: 'Rajesh V',
    roll_number: 'STU003',
    department: 'MECH',
    hostel_block: 'Block A',
    meal_type: 'lunch',
    entry_time: '12:50 PM',
    date: '2026-09-14'
  },
  {
    student_name: 'Sneha R',
    roll_number: 'STU004',
    department: 'IT',
    hostel_block: 'Block B',
    meal_type: 'lunch',
    entry_time: '12:52 PM',
    date: '2026-09-14'
  },
  {
    student_name: 'Karthik M',
    roll_number: 'STU005',
    department: 'AIDS',
    hostel_block: 'Block C',
    meal_type: 'lunch',
    entry_time: '12:55 PM',
    date: '2026-09-14'
  },
  {
    student_name: 'Divya K',
    roll_number: 'STU008',
    department: 'BIOTECH',
    hostel_block: 'Block B',
    meal_type: 'lunch',
    entry_time: '12:58 PM',
    date: '2026-09-14'
  }
];

// 9. Hostel XP Leaderboard
export const DEMO_LEADERBOARD = DEMO_STUDENTS.slice(0, 10).map((stu, index) => ({
  _id: stu._id,
  name: stu.name,
  roll_number: stu.roll_number,
  department: stu.department,
  hostel_block: stu.hostel_block,
  points: stu.points,
  rank: index + 1
}));

// 10. Attendance Reports Sample Data
export const DEMO_REPORTS_DAILY = {
  total_students: 1000,
  present_students: 774,
  absent_students: 41,
  attendance_percentage: 95
};

export const DEMO_REPORTS_TREND = [
  { date: '2026-09-08', present_count: 715 },
  { date: '2026-09-09', present_count: 741 },
  { date: '2026-09-10', present_count: 772 },
  { date: '2026-09-11', present_count: 753 },
  { date: '2026-09-12', present_count: 786 },
  { date: '2026-09-13', present_count: 671 },
  { date: '2026-09-14', present_count: 652 }
];

// 11. Student Personal Attendance (AttendanceScreen for student)
export const DEMO_STUDENT_ATTENDANCE = {
  student_name: 'Arun Kumar',
  roll_number: 'STU001',
  department: 'CSE',
  today_status: 'Present',
  entry_time: '12:45 PM',
  meal_type: 'lunch',
  attendance_percentage: 96,
  history: [
    { date: '2026-09-14', meal_type: 'lunch', status: 'Present', entry_time: '12:45 PM' },
    { date: '2026-09-14', meal_type: 'breakfast', status: 'Present', entry_time: '08:15 AM' },
    { date: '2026-09-13', meal_type: 'dinner', status: 'Present', entry_time: '08:10 PM' },
    { date: '2026-09-13', meal_type: 'lunch', status: 'Present', entry_time: '01:10 PM' },
    { date: '2026-09-13', meal_type: 'breakfast', status: 'Present', entry_time: '08:30 AM' },
    { date: '2026-09-12', meal_type: 'dinner', status: 'Present', entry_time: '07:45 PM' },
    { date: '2026-09-12', meal_type: 'lunch', status: 'Present', entry_time: '12:50 PM' }
  ]
};

// 12. Weekly Menu Data (MenuManagementScreen)
export const DEMO_WEEKLY_MENU = {
  breakfast: {
    name: 'Breakfast',
    items: 'Idly, Medu Vada, Sambar, Coconut Chutney, Tomato Chutney, Tea / Coffee',
    description: 'Traditional steaming idlies and crispy vadas served with aromatic lentil sambar.',
    is_veg: true,
    category: 'Standard',
    prep_notes: 'Batter fermented overnight. Chutneys prepared fresh at 6:00 AM.',
    image: '',
    calories: '420',
    quantity: '750',
    status: 'Available' as const
  },
  lunch: {
    name: 'Lunch',
    items: 'Ponni Steamed Rice, Madras Sambar, Mixed Veg Poriyal, Pepper Rasam, Thick Curd, Appalam',
    description: 'Wholesome balanced South Indian thali meal packed with nutrition.',
    is_veg: true,
    category: 'Standard',
    prep_notes: 'Rice cooked in steam boilers. Poriyal with freshly grated coconut.',
    image: '',
    calories: '720',
    quantity: '850',
    status: 'Available' as const
  },
  dinner: {
    name: 'Dinner',
    items: 'Whole Wheat Chapati, Veg Kurma, Jeera Pulao, Dal Fry, Fresh Salad',
    description: 'Soft hand-rolled wheat chapatis with rich vegetable kurma and jeera rice.',
    is_veg: true,
    category: 'Standard',
    prep_notes: 'Dough kneaded in batches. Chapatis prepared live on tawa.',
    image: '',
    calories: '560',
    quantity: '780',
    status: 'Available' as const
  }
};

// 13. Supervisor Reservation Schedule and SMS Logs
export const DEMO_MEAL_SCHEDULE = {
  date: '2026-09-14',
  breakfast: { open_time: '06:00', close_time: '08:45', enabled: true, sms_sent: true },
  lunch: { open_time: '10:30', close_time: '12:15', enabled: true, sms_sent: true },
  dinner: { open_time: '17:00', close_time: '19:15', enabled: true, sms_sent: false }
};

export const DEMO_SMS_LOGS = [
  {
    meal: 'breakfast',
    date: '2026-09-14',
    status: 'simulated',
    provider: 'DEMO',
    reservation_count: 742,
    cutoff_time: '08:45',
    sent_to: 'Supervisors and kitchen team'
  },
  {
    meal: 'lunch',
    date: '2026-09-14',
    status: 'simulated',
    provider: 'DEMO',
    reservation_count: 815,
    cutoff_time: '12:15',
    sent_to: 'Supervisors and kitchen team'
  },
  {
    meal: 'dinner',
    date: '2026-09-14',
    status: 'queued',
    provider: 'DEMO',
    reservation_count: 768,
    cutoff_time: '19:15',
    sent_to: 'Supervisors and kitchen team'
  }
];
