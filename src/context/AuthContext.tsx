/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  loading: boolean;
  profileLoaded: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signInWithUsernamePassword: (username: string, pass: string) => Promise<boolean>;
  signUpWithUsernamePassword: (displayName: string, username: string, email: string, pass: string, role?: UserRole) => Promise<boolean>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let profileUnsub = () => {};

    // Check custom username/password login saved in localStorage first
    const customUid = localStorage.getItem('shachaal_custom_user_uid');
    if (customUid) {
      const userDocRef = doc(db, 'users', customUid);
      import('firebase/firestore').then(({ onSnapshot }) => {
        profileUnsub = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            if (data.isWhitelisted === false) {
              localStorage.removeItem('shachaal_custom_user_uid');
              setUser(null);
              setProfile(null);
              setError("Your account access has been revoked.");
            } else {
              const fullProfile = { ...data, uid: docSnap.id };
              setProfile(fullProfile);
              setUser({
                uid: docSnap.id,
                email: data.email || data.username || '',
                displayName: data.displayName || 'Farm User'
              });
            }
          } else {
            localStorage.removeItem('shachaal_custom_user_uid');
            setUser(null);
            setProfile(null);
          }
          setProfileLoaded(true);
          setLoading(false);
        }, (snapErr) => {
          console.error("Custom profile snapshot listener error:", snapErr);
          setProfileLoaded(true);
          setLoading(false);
        });
      });
      return () => {
        profileUnsub();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (localStorage.getItem('shachaal_custom_user_uid')) {
        // If logged in via custom user, ignore firebase auth
        return;
      }
      setUser(firebaseUser);
      setProfileLoaded(false);
      profileUnsub(); // Unsubscribe previous listener if any

      if (firebaseUser) {
        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          if (!userDoc.exists()) {
            // Check if there's a pre-created user document (by email) from the System Admin
            let preAssignedRole: UserRole | null = null;
            let preWhitelisted = false;
            let preDocId = null;

            if (firebaseUser.email) {
              const q = query(collection(db, 'users'), where('email', '==', firebaseUser.email));
              const querySnapshot = await getDocs(q);
              if (!querySnapshot.empty) {
                const preDoc = querySnapshot.docs[0];
                const preData = preDoc.data() as UserProfile;
                preAssignedRole = preData.role;
                preWhitelisted = preData.isWhitelisted || false;
                preDocId = preDoc.id;
              }
            }

            const isSuperAdmin = firebaseUser.email === 'gmaurice101@gmail.com';
            const role: UserRole = preAssignedRole ? preAssignedRole : (isSuperAdmin ? 'System Admin' : 'Worker');
            const isWhitelisted = preWhitelisted || isSuperAdmin;
            
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || 'Unknown User',
              role,
              isWhitelisted,
              createdAt: new Date().toISOString()
            };
            await setDoc(userDocRef, {
              ...newProfile,
              createdAt: serverTimestamp()
            });
            
            if (preDocId && preDocId !== firebaseUser.uid) {
              await deleteDoc(doc(db, 'users', preDocId));
            }
          } else {
             // Ensure super admin is properly set if it's the super admin email
             const data = userDoc.data() as UserProfile;
             if (firebaseUser.email === 'gmaurice101@gmail.com') {
               let needsUpdate = false;
               const updates: any = {};
               if (data.role !== 'System Admin') {
                 updates.role = 'System Admin';
                 needsUpdate = true;
               }
               if (!data.isWhitelisted) {
                 updates.isWhitelisted = true;
                 needsUpdate = true;
               }
               if (needsUpdate) {
                 await updateDoc(userDocRef, updates);
               }
             }
          }

          // Real-time listener for profile changes (like whitelisting or role changes)
          import('firebase/firestore').then(({ onSnapshot }) => {
            profileUnsub = onSnapshot(userDocRef, (docSnap) => {
              if (docSnap.exists()) {
                setProfile(docSnap.data() as UserProfile);
              } else {
                setProfile(null);
              }
              setProfileLoaded(true);
              setLoading(false);
            });
          });

        } catch (err) {
          console.error("Error fetching profile:", err);
          setError("Failed to fetch user profile.");
          setProfileLoaded(true);
          setLoading(false);
        }
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      profileUnsub();
    };
  }, []);

  const signIn = async () => {
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error("SignIn error:", err);
      if (err.code === 'auth/popup-blocked') {
        setError("Popup was blocked by your browser. Please allow popups for this site or open in a new tab.");
      } else if (err.code === 'auth/cancelled-popup-request') {
        setError("Sign-in process was cancelled.");
      } else {
        setError(err.message || "An error occurred during sign-in.");
      }
    }
  };

  const signInWithUsernamePassword = async (usernameInput: string, passwordInput: string): Promise<boolean> => {
    setError(null);
    try {
      const cleanUser = usernameInput.trim().toLowerCase();
      let snapshot: any = null;

      // 1. Search by username field
      try {
        const qUsername = query(collection(db, 'users'), where('username', '==', cleanUser));
        snapshot = await getDocs(qUsername);
      } catch (e) {
        console.warn("Query by username failed:", e);
      }
      
      // 2. Search by email field if not found
      if (!snapshot || snapshot.empty) {
        try {
          const qEmail = query(collection(db, 'users'), where('email', '==', cleanUser));
          snapshot = await getDocs(qEmail);
        } catch (e) {
          console.warn("Query by email failed:", e);
        }
      }

      // 3. Robust fallback: scan all documents in 'users' collection
      if (!snapshot || snapshot.empty) {
        try {
          const allDocsSnap = await getDocs(collection(db, 'users'));
          const matchedDoc = allDocsSnap.docs.find(d => {
            const data = d.data() as UserProfile;
            return (
              (data.username && data.username.toLowerCase() === cleanUser) ||
              (data.email && data.email.toLowerCase() === cleanUser) ||
              (data.displayName && data.displayName.toLowerCase() === cleanUser)
            );
          });
          if (matchedDoc) {
            snapshot = { empty: false, docs: [matchedDoc] };
          }
        } catch (e) {
          console.warn("Users full collection scan failed:", e);
        }
      }

      if (!snapshot || snapshot.empty) {
        setError("User account not found. Please check your username/email or create an account.");
        return false;
      }

      const userDoc = snapshot.docs[0];
      const data = userDoc.data() as UserProfile;

      if (data.isWhitelisted === false) {
        setError("Your account is pending approval or access has been revoked.");
        return false;
      }

      if (data.password && data.password !== passwordInput) {
        setError("Incorrect password. Please verify your credentials and try again.");
        return false;
      }

      const uid = data.uid || userDoc.id;
      const fullProfile: UserProfile = { ...data, uid };

      // Success
      localStorage.setItem('shachaal_custom_user_uid', uid);
      setProfile(fullProfile);
      setUser({
        uid: uid,
        email: data.email || data.username || '',
        displayName: data.displayName || 'Farm User'
      });
      setProfileLoaded(true);
      return true;
    } catch (err: any) {
      console.error("Username password auth error:", err);
      setError("Login failed: " + (err.message || "Unknown error"));
      return false;
    }
  };

  const signUpWithUsernamePassword = async (
    displayName: string,
    usernameInput: string,
    emailInput: string,
    passwordInput: string,
    roleInput: UserRole = 'Worker'
  ): Promise<boolean> => {
    setError(null);
    try {
      const cleanName = displayName.trim();
      const cleanUsername = usernameInput.trim().toLowerCase();
      const cleanEmail = (emailInput || `${cleanUsername}@shachaalfarm.com`).trim().toLowerCase();

      if (!cleanName || !cleanUsername || !passwordInput) {
        setError("Please fill in all required fields (Name, Username, Password).");
        return false;
      }

      // Check if user already exists
      let isDuplicate = false;
      try {
        const allUsersSnap = await getDocs(collection(db, 'users'));
        isDuplicate = allUsersSnap.docs.some(d => {
          const u = d.data() as UserProfile;
          return (u.username && u.username.toLowerCase() === cleanUsername) ||
                 (u.email && u.email.toLowerCase() === cleanEmail);
        });
      } catch (e) {
        console.warn("Check duplicate user error:", e);
      }

      if (isDuplicate) {
        setError("An account with this username or email already exists. Please sign in instead.");
        return false;
      }

      // Create new user document in Firestore
      const newDocRef = doc(collection(db, 'users'));
      const newProfile: UserProfile = {
        uid: newDocRef.id,
        displayName: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        password: passwordInput,
        role: roleInput,
        isWhitelisted: true, // auto-approve so user can log in immediately
        createdAt: new Date().toISOString()
      };

      await setDoc(newDocRef, {
        ...newProfile,
        createdAt: serverTimestamp()
      });

      // Automatically sign in the newly registered user
      localStorage.setItem('shachaal_custom_user_uid', newDocRef.id);
      setProfile(newProfile);
      setUser({
        uid: newDocRef.id,
        email: cleanEmail,
        displayName: cleanName
      });
      setProfileLoaded(true);
      return true;
    } catch (err: any) {
      console.error("Sign up error:", err);
      setError("Account creation failed: " + (err.message || "Unknown error"));
      return false;
    }
  };

  const logOut = async () => {
    localStorage.removeItem('shachaal_custom_user_uid');
    setUser(null);
    setProfile(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, profileLoaded, error, signIn, signInWithUsernamePassword, signUpWithUsernamePassword, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
