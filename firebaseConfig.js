
import { initializeApp, getApp, getApps } from 'firebase/app';

import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from 'firebase/auth';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getFirestore } from 'firebase/firestore';

// Firebase configuration
const firebaseConfig = {
  apiKey: 'AIzaSyAhDvLa4A8wuC4LPqL5xikton2DFLfBSQg',
  authDomain: 'megthiran-9cae2.firebaseapp.com',
  projectId: 'megthiran-9cae2',
  storageBucket: 'megthiran-9cae2.firebasestorage.app',
  messagingSenderId: '595300109527',
  appId: '1:595300109527:web:7c6aec6f40b973749f3492',
};

// Initialize Firebase app
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Initialize Firebase Authentication
let auth;

try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error) {
  if (error.code === 'auth/already-initialized') {
    auth = getAuth(app);
  } else {
    throw error;
  }
}

// Initialize Firestore
const db = getFirestore(app);

// Export Firebase services
export { app, auth, db };
