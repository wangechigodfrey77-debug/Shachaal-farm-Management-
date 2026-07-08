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
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  profileLoaded: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let profileUnsub = () => {};

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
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

  const logOut = () => signOut(auth);

  return (
    <AuthContext.Provider value={{ user, profile, loading, profileLoaded, error, signIn, logOut }}>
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
