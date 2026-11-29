/**
 * Authentication: anonymous for speakers (no sign-in wall for a disabled user), upgradable to Google;
 * Google for caregivers/SLPs (accountable identity for people editing someone else's profile).
 */
import {
  GoogleAuthProvider, deleteUser, linkWithPopup, onAuthStateChanged, signInAnonymously, signInWithPopup, signOut, type Auth, type User,
} from 'firebase/auth';
import { SpeakUpError } from '@speakup/core';

export interface AuthUser {
  uid: string;
  isAnonymous: boolean;
  displayName: string;
  email: string;
}

const toUser = (u: User): AuthUser => ({ uid: u.uid, isAnonymous: u.isAnonymous, displayName: u.displayName ?? '', email: u.email ?? '' });

export class AuthService {
  constructor(private readonly auth: Auth) {}

  current(): AuthUser | null {
    return this.auth.currentUser ? toUser(this.auth.currentUser) : null;
  }

  /** Resolves once Firebase has restored any persisted session. */
  ready(): Promise<AuthUser | null> {
    return new Promise((resolve) => {
      const off = onAuthStateChanged(this.auth, (u) => {
        off();
        resolve(u ? toUser(u) : null);
      });
    });
  }

  onChange(cb: (u: AuthUser | null) => void): () => void {
    return onAuthStateChanged(this.auth, (u) => cb(u ? toUser(u) : null));
  }

  /** Speaker: reuse the session or create an anonymous account. */
  async ensureSpeaker(): Promise<AuthUser> {
    const existing = (await this.ready()) ?? null;
    if (existing) return existing;
    try {
      return toUser((await signInAnonymously(this.auth)).user);
    } catch (e) {
      throw new SpeakUpError('PERMISSION_DENIED', 'Could not start a session (is Anonymous auth enabled?)', { cause: e });
    }
  }

  /** Caregiver / SLP sign-in. */
  async signInWithGoogle(): Promise<AuthUser> {
    try {
      return toUser((await signInWithPopup(this.auth, new GoogleAuthProvider())).user);
    } catch (e) {
      throw new SpeakUpError('PERMISSION_DENIED', 'Google sign-in was cancelled or failed', { cause: e });
    }
  }

  /** Speaker upgrade: keeps the same uid (and data) while adding a Google identity. */
  async upgradeAnonymousToGoogle(): Promise<AuthUser> {
    const u = this.auth.currentUser;
    if (!u) throw new SpeakUpError('PERMISSION_DENIED', 'Not signed in');
    if (!u.isAnonymous) return toUser(u);
    try {
      return toUser((await linkWithPopup(u, new GoogleAuthProvider())).user);
    } catch (e) {
      throw new SpeakUpError('PERMISSION_DENIED', 'Could not link Google account (already used by another account?)', { cause: e });
    }
  }

  /**
   * BE-22: deletes the auth account (call after AccountService.eraseEverything).
   * Firebase requires a recent sign-in; a stale Google session gets a typed error so the UI can re-authenticate.
   */
  async deleteAccount(): Promise<void> {
    const u = this.auth.currentUser;
    if (!u) return;
    try {
      await deleteUser(u);
    } catch (e) {
      const code = (e as { code?: string })?.code;
      throw new SpeakUpError('PERMISSION_DENIED', code === 'auth/requires-recent-login'
        ? 'Please sign in again to delete your account' : 'Could not delete the account', { cause: e });
    }
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }
}
