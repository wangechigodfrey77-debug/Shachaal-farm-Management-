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
              setProfile(data);
              setUser({
                uid: data.uid,
                email: data.email || data.username || '',
                displayName: data.displayName
              });
            }
          } else {
            localStorage.removeItem('shachaal_custom_user_uid');
            setUser(null);
            setProfile(null);
          }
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
      // Search by username or email
      let q = query(collection(db, 'users'), where('username', '==', cleanUser));
      let snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        // Try searching by email
        q = query(collection(db, 'users'), where('email', '==', cleanUser));
        snapshot = await getDocs(q);
      }

      if (snapshot.empty) {
        setError("User account not found. Please check your username/email.");
        return false;
      }

      const userDoc = snapshot.docs[0];
      const data = userDoc.data() as UserProfile;

      if (data.isWhitelisted === false) {
        setError("Your account is not whitelisted or approved yet.");
        return false;
      }

      if (data.password !== passwordInput) {
        setError("Incorrect password. Please try again.");
        return false;
      }

      // Success
      localStorage.setItem('shachaal_custom_user_uid', userDoc.id);
      setProfile(data);
      setUser({
        uid: userDoc.id,
        email: data.email || data.username || '',
        displayName: data.displayName
      });
      setProfileLoaded(true);
      return true;
    } catch (err: any) {
      console.error("Username password auth error:", err);
      setError("Login failed: " + (err.message || "Unknown error"));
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
    <AuthContext.Provider value={{ user, profile, loading, profileLoaded, error, signIn, signInWithUsernamePassword, logOut }}>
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
