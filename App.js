
import React, { useState, useEffect } from 'react';

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  onAuthStateChanged,
} from 'firebase/auth';

import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';

import { auth, db } from './firebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';

// Configure how notifications display while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CACHE_KEYS = {
  PROFILE: 'megthiran_profile',
  TASKS: 'megthiran_tasks',
  LEARNING: 'megthiran_learning',
  ATTENDANCE: 'megthiran_attendance',
  SYNC_QUEUE: 'megthiran_sync_queue',
};


// ========================================
// LEARNING MODULES
// ========================================

const COURSES = [
  {
    id: 'java',
    title: 'Java Programming',
    icon: '☕',
    description: 'Learn Java fundamentals, OOP and programming.',
    lessons: [
      'Introduction to Java',
      'Variables and Data Types',
      'Conditional Statements',
      'Loops',
      'Object Oriented Programming',
    ],
  },
  {
    id: 'python',
    title: 'Python Programming',
    icon: '🐍',
    description: 'Learn Python programming from the basics.',
    lessons: [
      'Introduction to Python',
      'Variables and Data Types',
      'Conditions and Loops',
      'Functions',
      'Python Projects',
    ],
  },
  {
    id: 'web',
    title: 'Web Development',
    icon: '🌐',
    description: 'Build websites using HTML, CSS and JavaScript.',
    lessons: [
      'HTML Basics',
      'CSS Styling',
      'JavaScript Basics',
      'DOM Manipulation',
      'Build a Website',
    ],
  },
  {
    id: 'aiml',
    title: 'AI & Machine Learning',
    icon: '🤖',
    description: 'Explore artificial intelligence and machine learning.',
    lessons: [
      'Introduction to AI',
      'Python for ML',
      'Data Preparation',
      'Machine Learning Basics',
      'Build a Simple ML Model',
    ],
  },
];

// ========================================
// DATE HELPERS
// ========================================

const todayString = () => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const dateToInputValue = (value) => {
  if (!value) return '';

  if (typeof value === 'string') return value.slice(0, 10);

  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }

  if (typeof value.toDate === 'function') {
    return dateToInputValue(value.toDate());
  }

  if (typeof value.seconds === 'number') {
    return dateToInputValue(new Date(value.seconds * 1000));
  }

  return '';
};

const formatDate = (value) => {
  if (!value) return 'Not specified';

  if (typeof value === 'string') return value;

  if (value instanceof Date) return value.toLocaleDateString();

  if (typeof value.toDate === 'function') {
    return value.toDate().toLocaleDateString();
  }

  if (typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000).toLocaleDateString();
  }

  return 'Not specified';
};

const getDateSortValue = (value) => {
  if (!value) return 0;

  if (typeof value.toMillis === 'function') return value.toMillis();

  if (typeof value.toDate === 'function') {
    return value.toDate().getTime();
  }

  if (value instanceof Date) return value.getTime();

  if (typeof value.seconds === 'number') return value.seconds * 1000;

  if (typeof value === 'string') {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? 0 : timestamp;
  }

  return 0;
};

// ========================================
// MAIN APP
// ========================================

export default function App() {

  // NAVIGATION

  const [screen, setScreen] = useState('welcome');
  const [tab, setTab] = useState('Home');
  const [adminTab, setAdminTab] = useState('Overview');

  // AUTHENTICATION

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // STUDENT

  const [studentName, setStudentName] = useState('Student');
  const [studentProfile, setStudentProfile] = useState(null);

  // TASKS

  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');

  const [editingTaskId, setEditingTaskId] = useState(null);
  const [showTaskForm, setShowTaskForm] = useState(false);

  // ADMIN TASK ASSIGNMENT

  const [assignmentMode, setAssignmentMode] = useState('single');
  const [selectedInternId, setSelectedInternId] = useState('');

  // LEARNING

  const [completedLessons, setCompletedLessons] = useState({});
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [savingLesson, setSavingLesson] = useState(false);

  // ATTENDANCE

  const [attendance, setAttendance] = useState([]);

  // ADMIN DATA

  const [allInterns, setAllInterns] = useState([]);
  // REST API - TECH UPDATES

const [techUpdates, setTechUpdates] = useState([]);
const [apiLoading, setApiLoading] = useState(false);
const [apiError, setApiError] = useState('');
const [lastUpdated, setLastUpdated] = useState('');

  // TASK 6 - AI ASSISTANT CHAT
  const [aiMessages, setAiMessages] = useState([
    {
      id: 'welcome',
      role: 'model',
      text: 'Hi! I am Megthiran AI. Ask me about programming, your internship tasks, Java, web development, or learning plans.',
    },
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
    // TASK 5 - OFFLINE-FIRST, NOTIFICATIONS & BACKGROUND SYNC
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const saveCache = async (key, value) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.log('Cache save error:', e);
    }
  };

  const loadCache = async (key, fallback = null) => {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.log('Cache load error:', e);
      return fallback;
    }
  };

  const enqueueSyncAction = async (action) => {
    const queue = await loadCache(CACHE_KEYS.SYNC_QUEUE, []);
    const updated = [...queue, { ...action, queuedAt: Date.now() }];
    await saveCache(CACHE_KEYS.SYNC_QUEUE, updated);
    setPendingSyncCount(updated.length);
  };

  const scheduleLocalNotification = async (title, body) => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return;
      await Notifications.scheduleNotificationAsync({
        content: { title, body },
        trigger: null, // Immediate local notification
      });
    } catch (e) {
      console.log('Notification error:', e);
    }
  };

  const flushSyncQueue = async () => {
    const queue = await loadCache(CACHE_KEYS.SYNC_QUEUE, []);
    if (!queue.length || !auth.currentUser) return;

    const remaining = [];
    for (const item of queue) {
      try {
        if (item.type === 'TOGGLE_TASK') {
          await updateDoc(doc(db, 'tasks', item.taskId), {
            completed: item.completed,
            updatedAt: serverTimestamp(),
          });
        } else if (item.type === 'TOGGLE_LESSON') {
          await setDoc(
            doc(db, 'learningProgress', item.userId),
            {
              userId: item.userId,
              completedLessons: item.completedLessons,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } else if (item.type === 'MARK_ATTENDANCE') {
          await setDoc(doc(db, 'attendance', `${item.userId}_${item.date}`), {
            userId: item.userId,
            date: item.date,
            status: 'Present',
            createdAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.log('Sync retry later:', err);
        remaining.push(item);
      }
    }

    await saveCache(CACHE_KEYS.SYNC_QUEUE, remaining);
    setPendingSyncCount(remaining.length);

    if (queue.length > remaining.length) {
      scheduleLocalNotification(
        'Sync Complete',
        `Synced ${queue.length - remaining.length} offline change(s) to the cloud.`
      );
    }
  };

  // Monitor network state and auto-sync when back online
  useEffect(() => {
    loadCache(CACHE_KEYS.SYNC_QUEUE, []).then(q => setPendingSyncCount(q.length));

    const unsubscribe = NetInfo.addEventListener(state => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      if (online) {
        flushSyncQueue();
      }
    });

    return unsubscribe;
  }, []);

  // ========================================
  // AUTH STATE LISTENER
  // ========================================

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
               try {
          const profileRef = doc(db, 'students', user.uid);
          let profile;

          try {
            const snap = await getDoc(profileRef);
            if (snap.exists()) {
              profile = snap.data();
            } else {
              const fallbackName =
                user.displayName || user.email?.split('@')[0] || 'Student';
              profile = {
                uid: user.uid,
                name: fallbackName,
                email: user.email,
                role: 'student',
              };
              await setDoc(profileRef, {
                ...profile,
                createdAt: serverTimestamp(),
              });
            }
            await saveCache(CACHE_KEYS.PROFILE, profile);
          } catch (networkError) {
            const cachedProfile = await loadCache(CACHE_KEYS.PROFILE);
            if (cachedProfile) {
              profile = cachedProfile;
            } else {
              throw networkError;
            }
          }

          setStudentProfile(profile);
          setStudentName(profile.name || 'Student');
          setTab('Home');
          setAdminTab('Overview');
          setScreen('dashboard');
        } catch (error) {
          console.log('Profile error:', error);
          Alert.alert('Profile Error', error.message);
        }


      } else {
        setStudentProfile(null);
        setStudentName('Student');

        setTasks([]);
        setAllTasks([]);
        setAttendance([]);
        setCompletedLessons({});
        setSelectedCourse(null);
        setAllInterns([]);

        setScreen('welcome');
      }
    });

    return unsubscribe;
  }, []);

  // ========================================
  // STUDENT TASK LISTENER
  // ========================================

  useEffect(() => {
    const user = auth.currentUser;

    if (
      !user ||
      screen !== 'dashboard' ||
      studentProfile?.role === 'admin'
    ) {
      return;
    }

    const q = query(
      collection(db, 'tasks'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const list = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
        }));

        list.sort((a, b) =>
          getDateSortValue(b.createdAt) -
          getDateSortValue(a.createdAt)
        );

        setTasks(list);
        saveCache(CACHE_KEYS.TASKS, list);

      },
      error => console.log('Task listener:', error)
    );

    return unsubscribe;
  }, [screen, studentProfile?.uid, studentProfile?.role]);

  // ========================================
  // LEARNING LISTENER
  // ========================================

  useEffect(() => {
    const user = auth.currentUser;

    if (
      !user ||
      screen !== 'dashboard' ||
      studentProfile?.role === 'admin'
    ) {
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, 'learningProgress', user.uid),

      snapshot => {
        if (snapshot.exists()) {
          saveCache(CACHE_KEYS.LEARNING, snapshot.data().completedLessons || {});

          setCompletedLessons(
            snapshot.data().completedLessons || {}
            
          );
        } else {
          setCompletedLessons({});
        }
      },

      error => {
        console.log('Learning listener:', error);
        Alert.alert('Learning Error', error.message);
      }
    );

    return unsubscribe;
  }, [screen, studentProfile?.uid, studentProfile?.role]);

  // ========================================
  // ATTENDANCE LISTENER
  // ========================================

  useEffect(() => {
    const user = auth.currentUser;

    if (
      !user ||
      screen !== 'dashboard' ||
      studentProfile?.role === 'admin'
    ) {
      return;
    }

    const q = query(
      collection(db, 'attendance'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const list = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
        }));

        list.sort((a, b) =>
          getDateSortValue(b.date) -
          getDateSortValue(a.date)
        );

        setAttendance(list);
        saveCache(CACHE_KEYS.ATTENDANCE, list);

      },
      error => console.log('Attendance listener:', error)
    );

    return unsubscribe;
  }, [screen, studentProfile?.uid, studentProfile?.role]);

    useEffect(() => {
    if (screen !== 'dashboard') return;
    loadCache(CACHE_KEYS.TASKS, []).then(data => { if (data.length) setTasks(data); });
    loadCache(CACHE_KEYS.LEARNING, {}).then(data => { if (Object.keys(data).length) setCompletedLessons(data); });
    loadCache(CACHE_KEYS.ATTENDANCE, []).then(data => { if (data.length) setAttendance(data); });
  }, [screen]);

  // ========================================
  // ADMIN INTERN LISTENER
  // ========================================

  useEffect(() => {
    if (
      screen !== 'dashboard' ||
      studentProfile?.role !== 'admin'
    ) {
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'students'),

      snapshot => {
        const list = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
        }));

        list.sort((a, b) =>
          getDateSortValue(b.createdAt) -
          getDateSortValue(a.createdAt)
        );

        setAllInterns(list);
      },

      error => {
        console.log('Admin intern listener:', error);
        Alert.alert('Admin Error', error.message);
      }
    );

    return unsubscribe;
  }, [screen, studentProfile?.role]);

  // ========================================
  // ADMIN TASK LISTENER
  // ========================================

  useEffect(() => {
    if (
      screen !== 'dashboard' ||
      studentProfile?.role !== 'admin'
    ) {
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'tasks'),

      snapshot => {
        const list = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
        }));

        list.sort((a, b) =>
          getDateSortValue(b.createdAt) -
          getDateSortValue(a.createdAt)
        );

        setAllTasks(list);
      },

      error => {
        console.log('Admin task listener:', error);
        Alert.alert('Admin Error', error.message);
      }
    );

    return unsubscribe;
  }, [screen, studentProfile?.role]);



// ========================================
// REST API - REAL TECHNOLOGY NEWS
// HACKER NEWS API
// ========================================



const fetchTechUpdates = async () => {
  setApiLoading(true);
  setApiError('');

  try {
    const response = await fetch(
      'https://hacker-news.firebaseio.com/v0/topstories.json'
    );

    if (!response.ok) {
      throw new Error('Failed to fetch updates');
    }

    const ids = await response.json();

    const stories = await Promise.all(
      ids.slice(0, 20).map(async id => {
        const res = await fetch(
          `https://hacker-news.firebaseio.com/v0/item/${id}.json`
        );

        if (!res.ok) return null;
        return res.json();
      })
    );

    setTechUpdates(stories.filter(Boolean));
    setLastUpdated(new Date().toLocaleTimeString());

  } catch (error) {
    setApiError(error.message);
  } finally {
    setApiLoading(false);
  }
};



// ========================================
// REST API - AUTOMATIC DATA FETCH
// ========================================

useEffect(() => {
  if (
    screen === 'dashboard' &&
    studentProfile?.role !== 'admin'
  ) {
    fetchTechUpdates();
  }
}, [screen, studentProfile?.role]);
  // ========================================
  // AUTHENTICATION
  // ========================================

  const handleAuth = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setMessage('Enter a valid email address.');
      return;
    }

    if (screen === 'forgot') {
      try {
        setLoading(true);

        await sendPasswordResetEmail(auth, cleanEmail);

        setMessage('Password reset email sent!');

      } catch (error) {
        setMessage(getError(error));

      } finally {
        setLoading(false);
      }

      return;
    }

    if (screen === 'register' && !name.trim()) {
      setMessage('Enter your full name.');
      return;
    }

    if (password.length < 6) {
      setMessage('Password must contain at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      setMessage('');

      if (screen === 'register') {
        const credential =
          await createUserWithEmailAndPassword(
            auth,
            cleanEmail,
            password
          );

        await updateProfile(credential.user, {
          displayName: name.trim(),
        });

        await setDoc(
          doc(db, 'students', credential.user.uid),
          {
            uid: credential.user.uid,
            name: name.trim(),
            email: cleanEmail,
            role: 'student',
            createdAt: serverTimestamp(),
          }
        );

      } else {
        await signInWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
      }

      setPassword('');
      setName('');
      setEmail('');

      setTab('Home');
      setAdminTab('Overview');

    } catch (error) {
      setMessage(getError(error));

    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // TASK FORM RESET
  // ========================================

  const resetTaskForm = () => {
    setTaskTitle('');
    setTaskDate('');
    setTaskPriority('Medium');

    setEditingTaskId(null);
    setShowTaskForm(false);

    setAssignmentMode('single');
    setSelectedInternId('');
  };

  // ========================================
  // ADMIN CREATE / EDIT TASK
  // ========================================

  const saveTask = async () => {
    const user = auth.currentUser;

    if (!user || studentProfile?.role !== 'admin') {
      Alert.alert('Access Denied', 'Only administrators can assign tasks.');
      return;
    }

    if (!taskTitle.trim() || !taskDate.trim()) {
      Alert.alert(
        'Missing Details',
        'Enter the task title and due date.'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(taskDate.trim())) {
      Alert.alert(
        'Invalid Date',
        'Please use YYYY-MM-DD format.'
      );
      return;
    }

    const interns = allInterns.filter(
      intern => intern.role !== 'admin' && (intern.uid || intern.id)
    );

    if (editingTaskId) {
      try {
        await updateDoc(
          doc(db, 'tasks', editingTaskId),
          {
            title: taskTitle.trim(),
            dueDate: taskDate.trim(),
            priority: taskPriority,
            updatedAt: serverTimestamp(),
          }
        );

        resetTaskForm();

        Alert.alert('Success', 'Task updated successfully!');

      } catch (error) {
        Alert.alert('Task Error', error.message);
      }

      return;
    }

    let selectedInterns = [];

    if (assignmentMode === 'all') {
      selectedInterns = interns;
    } else {
      selectedInterns = interns.filter(
        intern =>
          (intern.uid || intern.id) === selectedInternId
      );
    }

    if (selectedInterns.length === 0) {
      Alert.alert(
        'Select Intern',
        assignmentMode === 'all'
          ? 'There are no registered interns to assign tasks to.'
          : 'Please select an intern.'
      );
      return;
    }

    try {
      const createdAt = serverTimestamp();

      const assignments = selectedInterns.map(intern => {
        const internId = intern.uid || intern.id;

        return addDoc(
          collection(db, 'tasks'),
          {
            title: taskTitle.trim(),
            dueDate: taskDate.trim(),
            priority: taskPriority,

            userId: internId,
            assignedTo: internId,
            assignedToName: intern.name || 'Intern',
            assignedToEmail: intern.email || '',

            createdBy: user.uid,
            createdByRole: 'admin',

            completed: false,

            createdAt,
            updatedAt: serverTimestamp(),
          }
        );
      });

      await Promise.all(assignments);

      const count = selectedInterns.length;

      resetTaskForm();

      Alert.alert(
        'Success',
        count === 1
          ? 'Task assigned successfully!'
          : `Task assigned successfully to ${count} interns!`
      );

    } catch (error) {
      Alert.alert('Task Error', error.message);
    }
  };

  // ========================================
  // EDIT TASK
  // ========================================

  const editTask = (task) => {
    if (studentProfile?.role !== 'admin') return;

    setTaskTitle(task.title || '');
    setTaskDate(dateToInputValue(task.dueDate));
    setTaskPriority(task.priority || 'Medium');

    setEditingTaskId(task.id);
    setShowTaskForm(true);

    setAdminTab('Tasks');
  };

  // ========================================
  // COMPLETE TASK
  // ========================================

  const toggleTask = async (task) => {
    const user = auth.currentUser;
    if (!user || task.userId !== user.uid) {
      Alert.alert('Access Denied', 'You cannot update this task.');
      return;
    }

    const nextCompleted = !task.completed;
    const optimistic = tasks.map(t =>
      t.id === task.id ? { ...t, completed: nextCompleted } : t
    );
    setTasks(optimistic);
    saveCache(CACHE_KEYS.TASKS, optimistic);

    if (!isOnline) {
      await enqueueSyncAction({
        type: 'TOGGLE_TASK',
        taskId: task.id,
        completed: nextCompleted,
      });
      scheduleLocalNotification(
        'Saved Offline',
        `"${task.title}" will sync automatically when you reconnect.`
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        completed: nextCompleted,
        updatedAt: serverTimestamp(),
      });
      scheduleLocalNotification(
        nextCompleted ? 'Task Completed!' : 'Task Reopened',
        task.title
      );
    } catch (error) {
      await enqueueSyncAction({
        type: 'TOGGLE_TASK',
        taskId: task.id,
        completed: nextCompleted,
      });
    }
  };


  // ========================================
  // DELETE TASK
  // ========================================

  const removeTask = (id) => {
    if (studentProfile?.role !== 'admin') return;

    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this assignment?',

      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',

          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'tasks', id));

            } catch (error) {
              Alert.alert('Delete Error', error.message);
            }
          },
        },
      ]
    );
  };

  // ========================================
  // LEARNING PROGRESS
  // ========================================


const toggleLesson = async (courseId, lessonIndex) => {
  const user = auth.currentUser;
  if (!user) return;

  const key = `${courseId}_${lessonIndex}`;

  const updated = {
    ...completedLessons,
    [key]: !completedLessons[key],
  };

  setCompletedLessons(updated);
  await saveCache(CACHE_KEYS.LEARNING, updated);

  if (!isOnline) {
    await enqueueSyncAction({
      type: 'TOGGLE_LESSON',
      userId: user.uid,
      completedLessons: updated,
    });

    scheduleLocalNotification(
      'Saved Offline',
      'Learning progress will sync when internet returns.'
    );
    return;
  }

  try {
    await setDoc(doc(db, 'learningProgress', user.uid), {
      userId: user.uid,
      completedLessons: updated,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (error) {
    await enqueueSyncAction({
      type: 'TOGGLE_LESSON',
      userId: user.uid,
      completedLessons: updated,
    });
  }
};


  // ========================================
  // ATTENDANCE
  // ========================================

 
const markAttendance = async () => {
  const user = auth.currentUser;
  if (!user) return;

  const today = todayString();

  if (attendance.some(item => dateToInputValue(item.date) === today)) {
    Alert.alert('Already Marked', 'Attendance already recorded today.');
    return;
  }

  const record = {
    id: `${user.uid}_${today}`,
    userId: user.uid,
    date: today,
    status: 'Present',
  };

  const updated = [record, ...attendance];

  setAttendance(updated);
  await saveCache(CACHE_KEYS.ATTENDANCE, updated);

  if (!isOnline) {
    await enqueueSyncAction({
      type: 'MARK_ATTENDANCE',
      userId: user.uid,
      date: today,
    });

    scheduleLocalNotification(
      'Attendance Saved',
      'Attendance will sync when internet returns.'
    );
    return;
  }

  try {
    await setDoc(doc(db, 'attendance', `${user.uid}_${today}`), {
      userId: user.uid,
      date: today,
      status: 'Present',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    await enqueueSyncAction({
      type: 'MARK_ATTENDANCE',
      userId: user.uid,
      date: today,
    });
  }
};


  // ========================================
  // LOGOUT
  // ========================================

  const logout = async () => {
    try {
      resetTaskForm();

      setSelectedCourse(null);
      setTab('Home');
      setAdminTab('Overview');

      await signOut(auth);

    } catch (error) {
      Alert.alert('Logout Error', error.message);
    }
  };

  // ========================================
  // STUDENT CALCULATIONS
  // ========================================

  const completedTasks = tasks.filter(
    task => task.completed
  ).length;

  const pendingTasks = tasks.length - completedTasks;

  const totalLessons = COURSES.reduce(
    (sum, course) => sum + course.lessons.length,
    0
  );

  const completedLessonCount = Object.values(
    completedLessons
  ).filter(Boolean).length;

  const learningPercentage = totalLessons
    ? Math.round(completedLessonCount / totalLessons * 100)
    : 0;

  const attendancePercentage = attendance.length
    ? Math.round(
        attendance.filter(a => a.status === 'Present').length /
        attendance.length * 100
      )
    : 0;

  const todayMarked = attendance.some(
    item => dateToInputValue(item.date) === todayString()
  );

  // ========================================
  // ADMIN CALCULATIONS
  // ========================================

  const adminCompletedTasks = allTasks.filter(
    task => task.completed
  ).length;

  const adminPendingTasks = allTasks.length - adminCompletedTasks;

  const adminStudentCount = allInterns.filter(
    intern => intern.role !== 'admin'
  ).length;

  const adminInterns = allInterns.filter(
    intern => intern.role !== 'admin'
  );

  const getInternName = (userId) => {
    const intern = allInterns.find(
      item => item.uid === userId || item.id === userId
    );

    return intern?.name || 'Unknown Intern';
  };

  const getInternEmail = (userId) => {
    const intern = allInterns.find(
      item => item.uid === userId || item.id === userId
    );

    return intern?.email || 'Email unavailable';
  };

  // ========================================
  // COMMON COMPONENTS
  // ========================================

    const Header = () => (
    <>
      {(!isOnline || pendingSyncCount > 0) && (
        <View
          style={{
            backgroundColor: !isOnline ? '#7C2D12' : '#1E3A8A',
            paddingVertical: 6,
            paddingHorizontal: 14,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>
            {!isOnline
              ? `OFFLINE MODE • ${pendingSyncCount} change(s) queued to sync`
              : `SYNCING ${pendingSyncCount} offline change(s)...`}
          </Text>
        </View>
      )}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerBrand}>MEGTHIRAN</Text>
          <Text style={styles.headerSub}>INTERN COMPANION</Text>
        </View>

        <TouchableOpacity
          style={styles.avatar}
          onPress={() => {
            if (studentProfile?.role === 'admin') {
              setAdminTab('Profile');
            } else {
              setSelectedCourse(null);
              setTab('Profile');
            }
          }}
        >
          <Text style={styles.avatarText}>
            {studentName.charAt(0).toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );


  const StatCard = ({ title, value, icon }) => (
    <View style={styles.statCard}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{title}</Text>
    </View>
  );

  const SectionTitle = ({ children }) => (
    <Text style={styles.sectionTitle}>{children}</Text>
  );

  // ========================================
  // STUDENT TASK CARD
  // ========================================

  const TaskCard = ({ task }) => (
    <View style={styles.taskCard}>
      <TouchableOpacity
        style={[
          styles.check,
          task.completed && styles.checked,
        ]}
        onPress={() => toggleTask(task)}
      >
        <Text style={styles.checkText}>
          {task.completed ? '✓' : ''}
        </Text>
      </TouchableOpacity>

      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.taskName,
            task.completed && styles.strike,
          ]}
        >
          {task.title}
        </Text>

        <Text style={styles.smallText}>
          Due: {formatDate(task.dueDate)}
        </Text>

        <Text
          style={{
            color:
              task.priority === 'High'
                ? '#FF7777'
                : task.priority === 'Low'
                ? '#62D6A5'
                : '#FFAD62',
            fontSize: 11,
            marginTop: 5,
          }}
        >
          {task.priority || 'Medium'} Priority
        </Text>

        <Text style={styles.assignedLabel}>
          {task.createdByRole === 'admin'
            ? 'ASSIGNED BY ADMIN'
            : 'PERSONAL TASK'}
        </Text>
      </View>

      <View
        style={[
          styles.statusBadge,
          task.completed
            ? styles.completedBadge
            : styles.pendingBadge,
        ]}
      >
        <Text
          style={[
            styles.statusBadgeText,
            task.completed
              ? styles.completedBadgeText
              : styles.pendingBadgeText,
          ]}
        >
          {task.completed ? 'DONE' : 'PENDING'}
        </Text>
      </View>
    </View>
  );

  // ========================================
  // ADMIN TASK CARD
  // ========================================

  const AdminTaskCard = ({ task }) => (
    <View style={styles.adminTaskCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.taskName}>{task.title}</Text>

        <Text style={styles.smallText}>
          Intern: {task.assignedToName || getInternName(task.userId)}
        </Text>

        <Text style={styles.smallText}>
          {task.assignedToEmail || getInternEmail(task.userId)}
        </Text>

        <Text style={styles.smallText}>
          Due: {formatDate(task.dueDate)}
        </Text>

        <Text
          style={{
            color:
              task.priority === 'High'
                ? '#FF7777'
                : task.priority === 'Low'
                ? '#62D6A5'
                : '#FFAD62',
            fontSize: 11,
            marginTop: 6,
          }}
        >
          {task.priority || 'Medium'} Priority
        </Text>
      </View>

      <View style={styles.adminTaskActions}>
        <View
          style={[
            styles.statusBadge,
            task.completed
              ? styles.completedBadge
              : styles.pendingBadge,
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              task.completed
                ? styles.completedBadgeText
                : styles.pendingBadgeText,
            ]}
          >
            {task.completed ? 'COMPLETED' : 'PENDING'}
          </Text>
        </View>

        <TouchableOpacity onPress={() => editTask(task)}>
          <Text style={styles.edit}>EDIT</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => removeTask(task.id)}>
          <Text style={styles.delete}>DELETE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ========================================
  // ADMIN TASK FORM
  // ========================================

  const TaskForm = () => (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>
        {editingTaskId ? 'Edit Assignment' : 'Create New Assignment'}
      </Text>

      <Text style={styles.label}>TASK TITLE</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter task name"
        placeholderTextColor="#71809C"
        value={taskTitle}
        onChangeText={setTaskTitle}
      />

      <Text style={styles.label}>DUE DATE</Text>

      <TextInput
        style={styles.input}
        placeholder="YYYY-MM-DD"
        placeholderTextColor="#71809C"
        value={taskDate}
        onChangeText={setTaskDate}
      />

      <Text style={styles.label}>PRIORITY</Text>

      <View style={styles.priorityRow}>
        {['Low', 'Medium', 'High'].map(p => (
          <TouchableOpacity
            key={p}
            onPress={() => setTaskPriority(p)}
            style={[
              styles.priorityButton,
              taskPriority === p && styles.priorityActive,
            ]}
          >
            <Text style={styles.priorityText}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!editingTaskId && (
        <>
          <Text style={styles.label}>ASSIGN TASK TO</Text>

          <TouchableOpacity
            style={[
              styles.assignmentOption,
              assignmentMode === 'single' && styles.assignmentActive,
            ]}
            onPress={() => setAssignmentMode('single')}
          >
            <View style={styles.assignmentRadio}>
              {assignmentMode === 'single' && (
                <View style={styles.assignmentRadioInner} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.assignmentTitle}>
                One selected intern
              </Text>
              <Text style={styles.smallText}>
                Assign to an individual intern.
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.assignmentOption,
              assignmentMode === 'all' && styles.assignmentActive,
            ]}
            onPress={() => setAssignmentMode('all')}
          >
            <View style={styles.assignmentRadio}>
              {assignmentMode === 'all' && (
                <View style={styles.assignmentRadioInner} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.assignmentTitle}>
                All registered interns
              </Text>
              <Text style={styles.smallText}>
                Create an individual task for every intern.
              </Text>
            </View>
          </TouchableOpacity>

          {assignmentMode === 'single' && (
            <>
              <Text style={styles.label}>SELECT INTERN</Text>

              {adminInterns.map(intern => {
                const id = intern.uid || intern.id;
                const selected = selectedInternId === id;

                return (
                  <TouchableOpacity
                    key={id}
                    style={[
                      styles.internSelectCard,
                      selected && styles.internSelectActive,
                    ]}
                    onPress={() => setSelectedInternId(id)}
                  >
                    <View style={styles.internAvatar}>
                      <Text style={styles.internAvatarText}>
                        {(intern.name || 'S').charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.internName}>
                        {intern.name || 'Unnamed Intern'}
                      </Text>

                      <Text style={styles.smallText}>
                        {intern.email || 'No email'}
                      </Text>
                    </View>

                    <Text style={styles.selectionCheck}>
                      {selected ? '✓' : '○'}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {adminInterns.length === 0 && (
                <Text style={styles.empty}>
                  No registered interns available.
                </Text>
              )}
            </>
          )}

          {assignmentMode === 'all' && (
            <Text style={styles.assignmentInfo}>
              This task will be created separately for all {adminStudentCount} registered interns.
            </Text>
          )}
        </>
      )}

      {editingTaskId && (
        <Text style={styles.assignmentInfo}>
          Editing this task will not change its assigned intern.
        </Text>
      )}

      <TouchableOpacity style={styles.button} onPress={saveTask}>
        <Text style={styles.buttonText}>
          {editingTaskId ? 'UPDATE TASK' : 'CREATE ASSIGNMENT'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.cancelButton}
        onPress={resetTaskForm}
      >
        <Text style={styles.cancelText}>CANCEL</Text>
      </TouchableOpacity>
    </View>
  );

  // ========================================
  // STUDENT HOME SCREEN
  // ========================================

  const HomeScreen = () => (
    <>
      <Text style={styles.eyebrow}>
        YOUR INTERNSHIP JOURNEY
      </Text>

      <Text style={styles.welcome}>
        Hello, {studentName} 👋
      </Text>

      <Text style={styles.muted}>
        Ready to achieve something great today?
      </Text>

      <View style={styles.progressPanel}>
        <Text style={styles.panelCaption}>
          OVERALL LEARNING PROGRESS
        </Text>

        <Text style={styles.bigNumber}>
          {learningPercentage}%
        </Text>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${learningPercentage}%` },
            ]}
          />
        </View>

        <Text style={styles.smallText}>
          {completedLessonCount} of {totalLessons} lessons completed
        </Text>
      </View>

      <SectionTitle>YOUR OVERVIEW</SectionTitle>

      <View style={styles.statsGrid}>
        <StatCard title="Total Tasks" value={tasks.length} icon="☷" />
        <StatCard title="Completed" value={completedTasks} icon="✓" />
        <StatCard title="Pending" value={pendingTasks} icon="◷" />
        <StatCard title="Attendance" value={`${attendancePercentage}%`} icon="▣" />
      </View>

      <SectionTitle>RECENT TASKS</SectionTitle>

      {tasks.slice(0, 3).map(task => (
        <TaskCard key={task.id} task={task} />
      ))}

      {tasks.length === 0 && (
        <Text style={styles.empty}>
          No tasks assigned yet.
        </Text>
      )}

      <SectionTitle>LEARNING HUB</SectionTitle>

      <TouchableOpacity
        style={styles.button}
        onPress={() => {
          setSelectedCourse(null);
          setTab('Learning');
        }}
      >
        <Text style={styles.buttonText}>
          EXPLORE COURSES →
        </Text>
      </TouchableOpacity>
      {/* ========================================
    REST API - TECH UPDATES
======================================== */}

<SectionTitle>TECH UPDATES</SectionTitle>

<View style={styles.progressPanel}>
  <Text style={styles.panelCaption}>
    LATEST UPDATES
  </Text>

  {apiLoading && (
    <Text style={styles.smallText}>
      Loading tech updates...
    </Text>
  )}

  {!!apiError && (
    <Text style={{ color: '#FF7777', marginTop: 10 }}>
      {apiError}
    </Text>
  )}


{!apiLoading && techUpdates.map(item => (
  <TouchableOpacity
    key={item.id}
    activeOpacity={0.7}
    onPress={() => {
      if (item.url) {
        Linking.openURL(item.url).catch(() => {
          Alert.alert(
            'Error',
            'Unable to open this article.'
          );
        });
      }
    }}
    style={{
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: '#304563',
    }}
  >
    <Text style={styles.taskName}>
      {item.title}
    </Text>

    <Text style={styles.smallText}>
      {item.body}
    </Text>

    <Text style={{
      color: '#8FA8C8',
      fontSize: 11,
      marginTop: 8,
    }}>
      By {item.author} • {item.readingTime} min read
    </Text>

    <Text style={{
      color: '#D6AD55',
      fontSize: 12,
      marginTop: 5,
    }}>
      {item.reactions} reactions • TAP TO READ
    </Text>
  </TouchableOpacity>
))}


  {!apiLoading && !apiError && techUpdates.length === 0 && (
    <Text style={styles.smallText}>
      No updates available.
    </Text>
  )}

  <TouchableOpacity
    style={styles.button}
    onPress={fetchTechUpdates}
    disabled={apiLoading}
  >
    <Text style={styles.buttonText}>
      {apiLoading ? 'LOADING...' : 'REFRESH UPDATES'}
    </Text>
    {lastUpdated !== '' && (
  <Text style={styles.smallText}>
    Last refreshed: {lastUpdated}
  </Text>
)}
  </TouchableOpacity>
</View>
    </>
  );

  // ========================================
  // STUDENT TASK SCREEN
  // ========================================

  const TasksScreen = () => (
    <>
      <Text style={styles.pageTitle}>My Tasks</Text>

      <Text style={styles.muted}>
        View your assigned internship responsibilities and update your progress.
      </Text>

      <View style={styles.statsGrid}>
        <StatCard title="Total" value={tasks.length} icon="☷" />
        <StatCard title="Completed" value={completedTasks} icon="✓" />
        <StatCard title="Pending" value={pendingTasks} icon="◷" />
      </View>

      <View style={styles.progressPanel}>
        <Text style={styles.panelCaption}>
          TASK COMPLETION
        </Text>

        <Text style={styles.bigNumber}>
          {tasks.length
            ? Math.round(completedTasks / tasks.length * 100)
            : 0}%
        </Text>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${tasks.length
                  ? completedTasks / tasks.length * 100
                  : 0}%`,
              },
            ]}
          />
        </View>
      </View>

      <SectionTitle>YOUR ASSIGNED TASKS</SectionTitle>

      {tasks.map(task => (
        <TaskCard key={task.id} task={task} />
      ))}

      {tasks.length === 0 && (
        <Text style={styles.empty}>
          No tasks have been assigned to you yet.
        </Text>
      )}
    </>
  );

  // ========================================
  // LEARNING SCREEN
  // ========================================

  const LearningScreen = () => {
    if (selectedCourse) {
      const course = COURSES.find(
        c => c.id === selectedCourse
      );

      if (!course) return null;

      const done = course.lessons.filter(
        (_, i) => completedLessons[`${course.id}_${i}`]
      ).length;

      return (
        <>
          <TouchableOpacity onPress={() => setSelectedCourse(null)}>
            <Text style={styles.link}>← Back to courses</Text>
          </TouchableOpacity>

          <Text style={styles.pageTitle}>
            {course.icon} {course.title}
          </Text>

          <Text style={styles.muted}>{course.description}</Text>

          <View style={styles.progressPanel}>
            <Text style={styles.bigNumber}>
              {Math.round(done / course.lessons.length * 100)}%
            </Text>

            <Text style={styles.smallText}>
              {done} of {course.lessons.length} lessons completed
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${done / course.lessons.length * 100}%`,
                  },
                ]}
              />
            </View>
          </View>

          <SectionTitle>COURSE LESSONS</SectionTitle>

          {course.lessons.map((lesson, index) => {
            const key = `${course.id}_${index}`;
            const isDone = !!completedLessons[key];

            return (
              <TouchableOpacity
                key={key}
                style={styles.lessonCard}
                activeOpacity={0.7}
                onPress={() => toggleLesson(course.id, index)}
              >
                <View
                  style={[
                    styles.check,
                    isDone && styles.checked,
                  ]}
                >
                  <Text style={styles.checkText}>
                    {isDone ? '✓' : ''}
                  </Text>
                </View>

                <Text style={styles.lessonText}>{lesson}</Text>

                <Text
                  style={[
                    styles.lessonStatus,
                    isDone && styles.lessonDone,
                  ]}
                >
                  {isDone ? 'DONE' : 'MARK DONE'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </>
      );
    }

    return (
      <>
        <Text style={styles.pageTitle}>Learning Hub</Text>

        <Text style={styles.muted}>
          Learn new skills and track your progress.
        </Text>

        <View style={styles.progressPanel}>
          <Text style={styles.panelCaption}>
            YOUR TOTAL PROGRESS
          </Text>

          <Text style={styles.bigNumber}>
            {learningPercentage}%
          </Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${learningPercentage}%` },
              ]}
            />
          </View>

          <Text style={styles.smallText}>
            {completedLessonCount} of {totalLessons} lessons completed
          </Text>
        </View>

        <SectionTitle>AVAILABLE COURSES</SectionTitle>

        {COURSES.map(course => {
          const done = course.lessons.filter(
            (_, i) => completedLessons[`${course.id}_${i}`]
          ).length;

          return (
            <TouchableOpacity
              key={course.id}
              style={styles.courseCard}
              onPress={() => setSelectedCourse(course.id)}
            >
              <Text style={styles.courseIcon}>{course.icon}</Text>

              <Text style={styles.courseTitle}>{course.title}</Text>

              <Text style={styles.smallText}>
                {course.description}
              </Text>

              <Text style={styles.link}>
                {done}/{course.lessons.length} lessons completed
              </Text>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${done / course.lessons.length * 100}%`,
                    },
                  ]}
                />
              </View>

              <Text style={styles.link}>OPEN COURSE →</Text>
            </TouchableOpacity>
          );
        })}
      </>
    );
  };

  // ========================================
  // ATTENDANCE SCREEN
  // ========================================

  const AttendanceScreen = () => (
    <>
      <Text style={styles.pageTitle}>Attendance</Text>

      <Text style={styles.muted}>
        Track your daily internship attendance.
      </Text>

      <View style={styles.progressPanel}>
        <Text style={styles.panelCaption}>ATTENDANCE RATE</Text>

        <Text style={styles.bigNumber}>
          {attendancePercentage}%
        </Text>

        <Text style={styles.smallText}>
          {attendance.length} recorded attendance days
        </Text>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Today's Attendance</Text>

        <Text style={styles.muted}>{todayString()}</Text>

        <TouchableOpacity
          style={[
            styles.button,
            todayMarked && styles.disabledButton,
          ]}
          disabled={todayMarked}
          onPress={markAttendance}
        >
          <Text style={styles.buttonText}>
            {todayMarked
              ? '✓ ATTENDANCE MARKED'
              : 'MARK PRESENT'}
          </Text>
        </TouchableOpacity>
      </View>

      <SectionTitle>ATTENDANCE HISTORY</SectionTitle>

      {attendance.map(item => (
        <View key={item.id} style={styles.historyCard}>
          <View>
            <Text style={styles.taskName}>
              {formatDate(item.date)}
            </Text>
            <Text style={styles.smallText}>
              Daily attendance
            </Text>
          </View>

          <Text style={styles.presentText}>{item.status}</Text>
        </View>
      ))}

      {attendance.length === 0 && (
        <Text style={styles.empty}>
          No attendance records yet.
        </Text>
      )}
    </>
  );

  // ========================================
  // STUDENT PROFILE
  // ========================================

  const ProfileScreen = () => (
    <>
      <Text style={styles.pageTitle}>My Profile</Text>

      <View style={styles.profileCard}>
        <View style={styles.largeAvatar}>
          <Text style={styles.largeAvatarText}>
            {studentName.charAt(0).toUpperCase()}
          </Text>
        </View>

        <Text style={styles.profileName}>{studentName}</Text>

        <Text style={styles.muted}>
          {studentProfile?.email || auth.currentUser?.email}
        </Text>

        <Text style={styles.profileRole}>
          INTERNSHIP STUDENT
        </Text>

        <Text style={styles.smallText}>
          Student ID: {studentProfile?.uid}
        </Text>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>LOG OUT</Text>
      </TouchableOpacity>
    </>
  );

  // ========================================
  // ADMIN OVERVIEW
  // ========================================

  const AdminOverviewScreen = () => (
    <>
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>

      <Text style={styles.welcome}>
        Welcome, {studentName} 👋
      </Text>

      <Text style={styles.muted}>
        Here's what's happening in MEGTHIRAN.
      </Text>

      <View style={styles.progressPanel}>
        <Text style={styles.panelCaption}>
          INTERN MANAGEMENT
        </Text>

        <Text style={styles.bigNumber}>
          {adminStudentCount}
        </Text>

        <Text style={styles.smallText}>
          Registered interns
        </Text>
      </View>

      <SectionTitle>PLATFORM OVERVIEW</SectionTitle>

      <View style={styles.statsGrid}>
        <StatCard title="Total Interns" value={adminStudentCount} icon="♙" />
        <StatCard title="Total Tasks" value={allTasks.length} icon="☷" />
        <StatCard title="Completed Tasks" value={adminCompletedTasks} icon="✓" />
        <StatCard title="Pending Tasks" value={adminPendingTasks} icon="◷" />
      </View>

      <SectionTitle>RECENT INTERN TASKS</SectionTitle>

      {allTasks.slice(0, 5).map(task => (
        <AdminTaskCard key={task.id} task={task} />
      ))}

      {allTasks.length === 0 && (
        <Text style={styles.empty}>
          No tasks have been created yet.
        </Text>
      )}

      <TouchableOpacity
        style={styles.button}
        onPress={() => setAdminTab('Interns')}
      >
        <Text style={styles.buttonText}>
          VIEW ALL INTERNS →
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.outlineButton}
        onPress={() => {
          resetTaskForm();
          setAdminTab('Tasks');
          setShowTaskForm(true);
        }}
      >
        <Text style={styles.link}>
          + CREATE NEW ASSIGNMENT
        </Text>
      </TouchableOpacity>
    </>
  );

  // ========================================
  // ADMIN INTERNS SCREEN
  // ========================================

  const AdminInternsScreen = () => (
    <>
      <Text style={styles.pageTitle}>Registered Interns</Text>

      <Text style={styles.muted}>
        View all accounts registered on MEGTHIRAN.
      </Text>

      <View style={styles.statsGrid}>
        <StatCard title="Total Interns" value={adminStudentCount} icon="♙" />
        <StatCard title="Total Accounts" value={allInterns.length} icon="◎" />
      </View>

      <SectionTitle>ALL REGISTERED ACCOUNTS</SectionTitle>

      {allInterns.map(intern => (
        <View key={intern.id} style={styles.internCard}>
          <View style={styles.internAvatar}>
            <Text style={styles.internAvatarText}>
              {(intern.name || 'S').charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.internName}>
              {intern.name || 'Unnamed Intern'}
            </Text>

            <Text style={styles.smallText}>
              {intern.email || 'No email available'}
            </Text>

            <Text style={styles.smallText}>
              ID: {intern.uid || intern.id}
            </Text>
          </View>

          <View
            style={[
              styles.roleBadge,
              intern.role === 'admin' && styles.adminRoleBadge,
            ]}
          >
            <Text
              style={[
                styles.roleBadgeText,
                intern.role === 'admin' && styles.adminRoleText,
              ]}
            >
              {intern.role === 'admin' ? 'ADMIN' : 'INTERN'}
            </Text>
          </View>
        </View>
      ))}

      {allInterns.length === 0 && (
        <Text style={styles.empty}>
          No registered accounts found.
        </Text>
      )}
    </>
  );

  // ========================================
  // ADMIN TASKS SCREEN
  // ========================================

  const AdminTasksScreen = () => (
    <>
      <Text style={styles.pageTitle}>Task Management</Text>

      <Text style={styles.muted}>
        Create assignments and monitor intern progress.
      </Text>

      <View style={styles.statsGrid}>
        <StatCard title="Total Tasks" value={allTasks.length} icon="☷" />

        <StatCard title="Completed" value={adminCompletedTasks} icon="✓" />

        <StatCard title="Pending" value={adminPendingTasks} icon="◷" />

        <StatCard title="Interns" value={adminStudentCount} icon="♙" />
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => {
          if (showTaskForm) {
            resetTaskForm();
          } else {
            resetTaskForm();
            setShowTaskForm(true);
          }
        }}
      >
        <Text style={styles.buttonText}>
          {showTaskForm ? 'CLOSE FORM' : '+ CREATE NEW ASSIGNMENT'}
        </Text>
      </TouchableOpacity>

      {showTaskForm && <TaskForm />}

      <SectionTitle>ALL INTERN ASSIGNMENTS</SectionTitle>

      {allTasks.map(task => (
        <AdminTaskCard key={task.id} task={task} />
      ))}

      {allTasks.length === 0 && (
        <Text style={styles.empty}>
          No assignments yet. Create your first task above.
        </Text>
      )}
    </>
  );

  // ========================================
  // ADMIN PROFILE
  // ========================================

  const AdminProfileScreen = () => (
    <>
      <Text style={styles.pageTitle}>Admin Profile</Text>

      <View style={styles.profileCard}>
        <View style={styles.largeAvatar}>
          <Text style={styles.largeAvatarText}>
            {studentName.charAt(0).toUpperCase()}
          </Text>
        </View>

        <Text style={styles.profileName}>{studentName}</Text>

        <Text style={styles.muted}>
          {studentProfile?.email || auth.currentUser?.email}
        </Text>

        <Text style={styles.adminProfileRole}>
          ADMINISTRATOR
        </Text>

        <Text style={styles.smallText}>
          Admin ID: {studentProfile?.uid}
        </Text>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>LOG OUT</Text>
      </TouchableOpacity>
    </>
  );

  // ========================================
  // AUTH SCREEN
  // ========================================

  const AuthScreen = () => {
    const isRegister = screen === 'register';
    const isForgot = screen === 'forgot';

    return (
      <ScrollView
        contentContainerStyle={styles.authScroll}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => {
            setScreen('welcome');
            setMessage('');
          }}
        >
          <Text style={styles.link}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.authBrand}>MEGTHIRAN</Text>

        <Text style={styles.headerSub}>INTERN COMPANION</Text>

        <View style={styles.authCard}>
          <Text style={styles.pageTitle}>
            {isRegister
              ? 'Create Account'
              : isForgot
              ? 'Reset Password'
              : 'Welcome Back'}
          </Text>

          <Text style={styles.muted}>
            {isRegister
              ? 'Start your internship journey.'
              : isForgot
              ? 'Enter your email address.'
              : 'Login to continue.'}
          </Text>

          {isRegister && (
            <>
              <Text style={styles.label}>FULL NAME</Text>

              <TextInput
                style={styles.input}
                placeholder="Your name"
                placeholderTextColor="#71809C"
                value={name}
                onChangeText={setName}
              />
            </>
          )}

          <Text style={styles.label}>EMAIL ADDRESS</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter email"
            placeholderTextColor="#71809C"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {!isForgot && (
            <>
              <Text style={styles.label}>PASSWORD</Text>

              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Enter password"
                  placeholderTextColor="#71809C"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Text style={styles.link}>
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {!!message && (
            <Text style={styles.errorText}>{message}</Text>
          )}

          <TouchableOpacity
            style={styles.button}
            disabled={loading}
            onPress={handleAuth}
          >
            <Text style={styles.buttonText}>
              {loading
                ? 'PLEASE WAIT...'
                : isRegister
                ? 'CREATE ACCOUNT'
                : isForgot
                ? 'RESET PASSWORD'
                : 'LOGIN'}
            </Text>
          </TouchableOpacity>

          {!isRegister && !isForgot && (
            <>
              <TouchableOpacity
                onPress={() => {
                  setScreen('forgot');
                  setMessage('');
                }}
              >
                <Text style={styles.linkCenter}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setScreen('register');
                  setMessage('');
                }}
              >
                <Text style={styles.linkCenter}>
                  Create a new account
                </Text>
              </TouchableOpacity>
            </>
          )}

          {isRegister && (
            <TouchableOpacity
              onPress={() => {
                setScreen('login');
                setMessage('');
              }}
            >
              <Text style={styles.linkCenter}>
                Already registered? Login
              </Text>
            </TouchableOpacity>
          )}

          {isForgot && (
            <TouchableOpacity
              onPress={() => {
                setScreen('login');
                setMessage('');
              }}
            >
              <Text style={styles.linkCenter}>
                Back to Login
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    );
  };

  // ========================================
  // WELCOME SCREEN
  // ========================================

  const WelcomeScreen = () => (
    <View style={styles.welcomeScreen}>
      <View style={styles.logo}>
        <Text style={styles.logoText}>M</Text>
      </View>

      <Text style={styles.authBrand}>MEGTHIRAN</Text>

      <Text style={styles.headerSub}>INTERN COMPANION</Text>

      <View style={styles.welcomeDivider} />

      <Text style={styles.welcomeTitle}>
        Welcome to Your Journey
      </Text>

      <Text style={styles.welcomeDescription}>
        Learn, collaborate and grow with your internship experience.
        Your future starts here.
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => setScreen('login')}
      >
        <Text style={styles.buttonText}>GET STARTED →</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.outlineButton}
        onPress={() => setScreen('register')}
      >
        <Text style={styles.link}>CREATE AN ACCOUNT</Text>
      </TouchableOpacity>
    </View>
  );

    // ========================================
  // TASK 6 - GROQ AI ASSISTANT
  // ========================================

  const sendAIMessage = async () => {
    const messageText = aiInput.trim();
    if (!messageText || aiLoading) return;

    const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY?.trim();
    if (!apiKey) {
      setAiMessages(previous => [
        ...previous,
        {
          id: `error-${Date.now()}`,
          role: 'model',
          text: 'Groq API key not loaded. Add EXPO_PUBLIC_GROQ_API_KEY to your root .env and run: npx expo start --go --clear',
        },
      ]);
      setAiInput('');
      return;
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: messageText,
    };

    const updatedMessages = [...aiMessages, userMessage];

    setAiMessages(updatedMessages);
    setAiInput('');
    setAiLoading(true);

    try {
      const history = updatedMessages
        .filter(
          item =>
            (item.role === 'user' || item.role === 'model') &&
            item.id !== 'welcome' &&
            !String(item.id).startsWith('error-')
        )
        .map(item => ({
          role: item.role === 'model' ? 'assistant' : 'user',
          content: item.text,
        }));

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: [
            {
              role: 'system',
              content:
                'You are Megthiran AI, a friendly learning and internship assistant inside the MEGTHIRAN Intern Companion app. Help students understand programming, Java, Python, HTML, CSS, JavaScript, AI and machine learning, explain internship tasks, debug code, and create realistic study plans. Explain concepts clearly with beginner-friendly examples. Be supportive and concise. If you are unsure, say so rather than inventing facts.',
            },
            ...history,
          ],
          max_completion_tokens: 1200,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        const apiMessage =
          data?.error?.message || `Groq request failed (${response.status}).`;
        throw new Error(apiMessage);
      }

      const answer = data?.choices?.[0]?.message?.content?.trim();
      if (!answer) {
        throw new Error('The AI returned an empty response. Please try again.');
      }

      setAiMessages(previous => [
        ...previous,
        { id: `model-${Date.now()}`, role: 'model', text: answer },
      ]);
    } catch (error) {
      console.log('AI Assistant error:', error);
      setAiMessages(previous => [
        ...previous,
        {
          id: `error-${Date.now()}`,
          role: 'model',
          text: `Sorry, I could not get a response. ${error.message || 'Please check your internet connection and API key.'}`,
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };


  const AIAssistantScreen = () => (
    <View style={{ gap: 12 }}>
      <Text style={styles.pageTitle}>Megthiran AI Assistant</Text>
      <Text style={styles.muted}>
        Your learning companion for programming, internship tasks and study plans.
      </Text>

      <View style={{
        backgroundColor: '#111C31',
        borderWidth: 1,
        borderColor: '#263651',
        borderRadius: 16,
        overflow: 'hidden',
      }}>
        <ScrollView
          style={{ height: 390 }}
          contentContainerStyle={{ padding: 14, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {aiMessages.map(item => (
            <View
              key={item.id}
              style={{
                alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                backgroundColor: item.role === 'user' ? '#245AA5' : '#1B2942',
                borderRadius: 13,
                padding: 12,
              }}
            >
              <Text style={{
                color: '#FFFFFF',
                fontSize: 14,
                lineHeight: 21,
              }}>
                {item.text}
              </Text>
            </View>
          ))}

          {aiLoading && (
            <Text style={{ color: '#8FA7C9', fontSize: 13 }}>
              Megthiran AI is thinking...
            </Text>
          )}
        </ScrollView>

        <View style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          padding: 10,
          borderTopWidth: 1,
          borderTopColor: '#263651',
        }}>
          <TextInput
            value={aiInput}
            onChangeText={setAiInput}
            placeholder="Ask Megthiran AI..."
            placeholderTextColor="#7788A3"
            multiline
            maxLength={2000}
            editable={!aiLoading}
            style={{
              flex: 1,
              minHeight: 44,
              maxHeight: 110,
              color: '#FFFFFF',
              backgroundColor: '#0B1428',
              borderWidth: 1,
              borderColor: '#30415F',
              borderRadius: 11,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 14,
            }}
          />
          <TouchableOpacity
            onPress={sendAIMessage}
            disabled={aiLoading || !aiInput.trim()}
            style={{
              height: 44,
              paddingHorizontal: 16,
              borderRadius: 11,
              backgroundColor: aiLoading || !aiInput.trim() ? '#40516B' : '#347FE0',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>
              SEND
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.smallText}>
        AI responses can contain mistakes. Verify important information.
      </Text>
    </View>
  );

  // ========================================
  // STUDENT BOTTOM NAVIGATION
  // ========================================

  const BottomNav = () => {
    const items = [
      ['Home', '⌂'],
      ['Tasks', '☷'],
      ['Learning', '▤'],
      ['Attendance', '▣'],
      ['AI Assistant', '✦'],
      ['Profile', '♙'],
    ];

    return (
      <View style={styles.bottomNav}>
        {items.map(([label, icon]) => (
          <TouchableOpacity
            key={label}
            style={styles.navItem}
            onPress={() => {
              setSelectedCourse(null);
              setTab(label);
            }}
          >
            <Text
              style={[
                styles.navIcon,
                tab === label && styles.activeNav,
              ]}
            >
              {icon}
            </Text>

            <Text
              style={[
                styles.navLabel,
                tab === label && styles.activeNav,
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // ========================================
  // ADMIN BOTTOM NAVIGATION
  // ========================================

  const AdminBottomNav = () => {
    const items = [
      ['Overview', '⌂'],
      ['Interns', '♙'],
      ['Tasks', '☷'],
      ['AI Assistant', '✦'],
      ['Profile', '◎'],
    ];

    return (
      <View style={styles.bottomNav}>
        {items.map(([label, icon]) => (
          <TouchableOpacity
            key={label}
            style={styles.navItem}
            onPress={() => {
              if (label !== 'Tasks') resetTaskForm();
              setAdminTab(label);
            }}
          >
            <Text
              style={[
                styles.navIcon,
                adminTab === label && styles.activeNav,
              ]}
            >
              {icon}
            </Text>

            <Text
              style={[
                styles.navLabel,
                adminTab === label && styles.activeNav,
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // ========================================
  // MAIN RENDER
  // ========================================

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#0B1224"
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {screen === 'welcome' && <WelcomeScreen />}

        {(screen === 'login' ||
          screen === 'register' ||
          screen === 'forgot') && <AuthScreen />}

        {screen === 'dashboard' && (
          <View style={{ flex: 1 }}>
            <Header />

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {studentProfile?.role === 'admin' ? (
                <>
                  {adminTab === 'Overview' && <AdminOverviewScreen />}
                  {adminTab === 'Interns' && <AdminInternsScreen />}
                  {adminTab === 'Tasks' && <AdminTasksScreen />}
                  {adminTab === 'AI Assistant' && <AIAssistantScreen />}
                  {adminTab === 'Profile' && <AdminProfileScreen />}
                </>
              ) : (
                <>
                  {tab === 'Home' && <HomeScreen />}
                  {tab === 'Tasks' && <TasksScreen />}
                  {tab === 'Learning' && <LearningScreen />}
                  {tab === 'AI Assistant' && <AIAssistantScreen />}
                  {tab === 'Attendance' && <AttendanceScreen />}
                  {tab === 'Profile' && <ProfileScreen />}
                </>
              )}
            </ScrollView>

            {studentProfile?.role === 'admin'
              ? <AdminBottomNav />
              : <BottomNav />}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ========================================
// ERROR MESSAGES
// ========================================

function getError(error) {
  switch (error?.code) {
    case 'auth/email-already-in-use':
      return 'Email already registered. Please login.';

    case 'auth/invalid-email':
      return 'Invalid email address.';

    case 'auth/invalid-credential':
      return 'Incorrect email or password.';

    case 'auth/user-not-found':
      return 'Account not found.';

    case 'auth/weak-password':
      return 'Password must contain at least 6 characters.';

    case 'auth/too-many-requests':
      return 'Too many attempts. Try again later.';

    case 'auth/network-request-failed':
      return 'Check your internet connection.';

    default:
      return error?.message || 'Something went wrong.';
  }
}

// ========================================
// DARK PREMIUM DESIGN
// ========================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#0B1224',
  },

  header: {
    height: 68,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#263651',
  },

  headerBrand: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: 'bold',
    letterSpacing: 2,
  },

  headerSub: {
    color: '#62A0FF',
    fontSize: 9,
    letterSpacing: 3,
    marginTop: 4,
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#247BFE',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 30,
  },

  eyebrow: {
    color: '#62A0FF',
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: 'bold',
    marginTop: 10,
  },

  welcome: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: 'bold',
    marginTop: 10,
  },

  muted: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 6,
  },

  pageTitle: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 8,
  },

  sectionTitle: {
    color: '#AFC2E2',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 'bold',
    marginTop: 25,
    marginBottom: 14,
  },

  progressPanel: {
    backgroundColor: '#172B4D',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#29456D',
    marginTop: 22,
    marginBottom: 10,
  },

  panelCaption: {
    color: '#9FB9DD',
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: 'bold',
  },

  bigNumber: {
    color: '#FFFFFF',
    fontSize: 35,
    fontWeight: 'bold',
    marginVertical: 10,
  },

  progressTrack: {
    height: 8,
    backgroundColor: '#304563',
    borderRadius: 10,
    overflow: 'hidden',
    marginVertical: 12,
  },

  progressFill: {
    height: '100%',
    backgroundColor: '#3185FF',
    borderRadius: 10,
  },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 5,
  },

  statCard: {
    width: '48%',
    backgroundColor: '#141F36',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#263651',
    padding: 15,
  },

  statIcon: {
    color: '#62A0FF',
    fontSize: 22,
  },

  statValue: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: 'bold',
    marginTop: 9,
  },

  statLabel: {
    color: '#AFC2E2',
    fontSize: 11,
    marginTop: 4,
  },

  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141F36',
    borderRadius: 13,
    padding: 13,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#263651',
  },

  check: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderColor: '#62A0FF',
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  checked: {
    backgroundColor: '#247BFE',
  },

  checkText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  taskName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },

  strike: {
    textDecorationLine: 'line-through',
    color: '#8494AD',
  },

  smallText: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 6,
    lineHeight: 17,
  },

  assignedLabel: {
    color: '#62A0FF',
    fontSize: 8,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginTop: 7,
  },

  edit: {
    color: '#62A0FF',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 8,
  },

  delete: {
    color: '#FF7777',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 8,
  },

  button: {
    minHeight: 52,
    backgroundColor: '#247BFE',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 13,
    marginTop: 17,
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  panel: {
    backgroundColor: '#172B4D',
    borderRadius: 16,
    padding: 17,
    borderWidth: 1,
    borderColor: '#29456D',
    marginTop: 18,
  },

  panelTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: 'bold',
  },

  label: {
    color: '#AFC2E2',
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },

  input: {
    height: 50,
    backgroundColor: '#0B1428',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#30415F',
    paddingHorizontal: 13,
    color: '#FFFFFF',
    fontSize: 13,
  },

  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },

  priorityButton: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: '#52627C',
    borderRadius: 9,
    alignItems: 'center',
  },

  priorityActive: {
    backgroundColor: '#247BFE',
    borderColor: '#247BFE',
  },

  priorityText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },

  cancelButton: {
    padding: 13,
    alignItems: 'center',
  },

  cancelText: {
    color: '#AFC2E2',
    fontSize: 11,
    fontWeight: 'bold',
  },

  courseCard: {
    backgroundColor: '#141F36',
    borderWidth: 1,
    borderColor: '#263651',
    borderRadius: 16,
    padding: 18,
    marginTop: 14,
  },

  courseIcon: {
    fontSize: 30,
    marginBottom: 9,
  },

  courseTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 7,
  },

  link: {
    color: '#62A0FF',
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 12,
  },

  lessonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141F36',
    borderWidth: 1,
    borderColor: '#263651',
    borderRadius: 12,
    padding: 13,
    marginBottom: 10,
  },

  lessonText: {
    color: '#FFFFFF',
    fontSize: 12,
    flex: 1,
  },

  lessonStatus: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: 'bold',
    marginLeft: 5,
  },

  lessonDone: {
    color: '#62D6A5',
  },

  historyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#141F36',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },

  presentText: {
    color: '#62D6A5',
    fontWeight: 'bold',
    fontSize: 11,
  },

  empty: {
    color: '#94A3B8',
    textAlign: 'center',
    padding: 22,
    fontSize: 12,
  },

  profileCard: {
    backgroundColor: '#172B4D',
    borderRadius: 18,
    padding: 25,
    alignItems: 'center',
    marginTop: 20,
  },

  largeAvatar: {
    width: 78,
    height: 78,
    borderRadius: 26,
    backgroundColor: '#247BFE',
    alignItems: 'center',
    justifyContent: 'center',
  },

  largeAvatarText: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: 'bold',
  },

  profileName: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: 'bold',
    marginTop: 14,
  },

  profileRole: {
    color: '#62A0FF',
    fontSize: 10,
    letterSpacing: 2,
    marginVertical: 13,
  },

  logoutButton: {
    height: 52,
    backgroundColor: '#512C39',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 25,
  },

  logoutText: {
    color: '#FF9DAB',
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  bottomNav: {
    height: 67,
    backgroundColor: '#111C31',
    borderTopWidth: 1,
    borderTopColor: '#263651',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },

  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  navIcon: {
    color: '#7788A3',
    fontSize: 19,
  },

  navLabel: {
    color: '#7788A3',
    fontSize: 8,
    marginTop: 4,
  },

  activeNav: {
    color: '#4D98FF',
    fontWeight: 'bold',
  },

  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },

  authBrand: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: 'bold',
    letterSpacing: 3,
    textAlign: 'center',
    marginTop: 30,
  },

  authCard: {
    backgroundColor: '#141F36',
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#263651',
    padding: 20,
    marginTop: 28,
  },

  passwordRow: {
    height: 50,
    backgroundColor: '#0B1428',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#30415F',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
  },

  passwordInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
  },

  linkCenter: {
    color: '#62A0FF',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 19,
    fontWeight: 'bold',
  },

  errorText: {
    color: '#FF9DAB',
    fontSize: 12,
    marginTop: 12,
  },

  welcomeScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },

  logo: {
    width: 78,
    height: 78,
    borderRadius: 23,
    backgroundColor: '#247BFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  logoText: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: 'bold',
  },

  welcomeDivider: {
    width: 50,
    height: 4,
    borderRadius: 5,
    backgroundColor: '#247BFE',
    marginVertical: 35,
  },

  welcomeTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  welcomeDescription: {
    color: '#AAB7CE',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 23,
    marginTop: 15,
    marginBottom: 20,
  },

  outlineButton: {
    height: 52,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#247BFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },

  disabledButton: {
    opacity: 0.5,
  },

  // ========================================
  // ADMIN STYLES
  // ========================================

  adminTaskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141F36',
    borderRadius: 13,
    padding: 15,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#263651',
  },

  adminTaskActions: {
    alignItems: 'flex-end',
    marginLeft: 8,
    gap: 5,
  },

  statusBadge: {
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 8,
    marginLeft: 8,
  },

  completedBadge: {
    backgroundColor: '#163D37',
  },

  pendingBadge: {
    backgroundColor: '#493923',
  },

  statusBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
  },

  completedBadgeText: {
    color: '#62D6A5',
  },

  pendingBadgeText: {
    color: '#FFAD62',
  },

  internCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141F36',
    borderRadius: 14,
    padding: 14,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#263651',
  },

  internAvatar: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#247BFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  internAvatarText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: 'bold',
  },

  internName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },

  roleBadge: {
    backgroundColor: '#183A60',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 7,
    marginLeft: 5,
  },

  roleBadgeText: {
    color: '#62A0FF',
    fontSize: 8,
    fontWeight: 'bold',
  },

  adminRoleBadge: {
    backgroundColor: '#493923',
  },

  adminRoleText: {
    color: '#FFAD62',
  },

  adminProfileRole: {
    color: '#FFAD62',
    fontSize: 10,
    letterSpacing: 2,
    marginVertical: 13,
  },

  // TASK ASSIGNMENT STYLES

  assignmentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#30415F',
    backgroundColor: '#0B1428',
    marginBottom: 9,
  },

  assignmentActive: {
    borderColor: '#3185FF',
    backgroundColor: '#172F54',
  },

  assignmentRadio: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#62A0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  assignmentRadioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#3185FF',
  },

  assignmentTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },

  assignmentInfo: {
    color: '#62A0FF',
    backgroundColor: '#0B1428',
    borderRadius: 9,
    padding: 12,
    marginTop: 14,
    fontSize: 11,
    lineHeight: 19,
  },

  internSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B1428',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#30415F',
    padding: 11,
    marginBottom: 9,
  },

  internSelectActive: {
    borderColor: '#3185FF',
    backgroundColor: '#172F54',
  },

  selectionCheck: {
    color: '#62A0FF',
    fontSize: 21,
    fontWeight: 'bold',
    marginLeft: 8,
  },

});
