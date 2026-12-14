import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore'
import type { MemberData } from '../types'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
}

export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL ?? '').trim().toLowerCase()

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId,
)

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: 'select_account' })

function ensureFirebase() {
  if (!isFirebaseConfigured) return null
  if (!app) {
    app = initializeApp(firebaseConfig)
    auth = getAuth(app)
    db = getFirestore(app)
  }
  return { app, auth: auth!, db: db! }
}

export function isAdminUser(user: User | null): boolean {
  if (!user || !user.email || !ADMIN_EMAIL) return false
  return user.emailVerified !== false && user.email.trim().toLowerCase() === ADMIN_EMAIL
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const fb = ensureFirebase()
  if (!fb) {
    cb(null)
    return () => {}
  }
  void getRedirectResult(fb.auth)
    .then((res) => {
      if (res?.user) void recordLogin(res.user)
    })
    .catch(() => {
      /* ignore redirect errors */
    })
  return onAuthStateChanged(fb.auth, cb)
}

export async function signInWithGoogle(): Promise<User | null> {
  const fb = ensureFirebase()
  if (!fb) {
    throw new Error('Firebase is not configured yet. Follow ADMIN_GUIDE.md to add your Firebase config.')
  }
  try {
    const res = await signInWithPopup(fb.auth, provider)
    if (res.user) await recordLogin(res.user)
    return res.user
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? ''
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(fb.auth, provider)
      return null
    }
    throw err
  }
}

export async function logoutUser(): Promise<void> {
  const fb = ensureFirebase()
  if (!fb) return
  await signOut(fb.auth)
}

function detectDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Unknown'
  const ua = navigator.userAgent
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return 'Android'
  if (/Macintosh/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Linux/i.test(ua)) return 'Linux'
  return 'Web'
}

export async function recordLogin(user: User): Promise<void> {
  const fb = ensureFirebase()
  if (!fb) return
  const userRef = doc(fb.db, 'users', user.uid)
  const existing = await getDoc(userRef).catch(() => null)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const device = detectDeviceSummary()

  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    name: user.displayName ?? '',
    email: user.email ?? '',
    photoURL: user.photoURL ?? '',
    provider: user.providerData[0]?.providerId ?? 'google.com',
    lastLoginAt: serverTimestamp(),
    loginCount: increment(1),
    device,
    timezone: tz,
    language: typeof navigator !== 'undefined' ? navigator.language : 'en',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 220) : '',
  }
  if (!existing?.exists()) {
    basePayload.firstLoginAt = serverTimestamp()
    basePayload.setsPlayed = 0
  }
  await setDoc(userRef, basePayload, { merge: true })

  await addDoc(collection(fb.db, 'login_events'), {
    uid: user.uid,
    name: user.displayName ?? '',
    email: user.email ?? '',
    photoURL: user.photoURL ?? '',
    provider: user.providerData[0]?.providerId ?? 'google.com',
    loggedInAt: serverTimestamp(),
    device,
    timezone: tz,
    screenSize: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 220) : '',
  })
}

export async function recordSetPlayed(user: User | null, setTitleText: string): Promise<void> {
  if (!user) return
  const fb = ensureFirebase()
  if (!fb) return
  try {
    await setDoc(
      doc(fb.db, 'users', user.uid),
      {
        setsPlayed: increment(1),
        lastSetTitle: setTitleText,
        lastSetAt: serverTimestamp(),
      },
      { merge: true },
    )
  } catch {
    /* ignore non-fatal analytics failure */
  }
}

export interface AdminUserRecord {
  uid: string
  name: string
  email: string
  photoURL: string
  provider: string
  loginCount: number
  setsPlayed: number
  lastSetTitle?: string
  device?: string
  timezone?: string
  userAgent?: string
  firstLoginMs: number | null
  lastLoginMs: number | null
}

export interface AdminLoginEvent {
  id: string
  uid: string
  name: string
  email: string
  photoURL: string
  provider: string
  device?: string
  timezone?: string
  screenSize?: string
  userAgent?: string
  loggedInMs: number | null
}

function tsToMs(val: unknown): number | null {
  if (!val) return null
  if (typeof (val as Timestamp).toMillis === 'function') return (val as Timestamp).toMillis()
  if (typeof val === 'number') return val
  return null
}

export async function fetchAdminDashboardData(): Promise<{
  users: AdminUserRecord[]
  events: AdminLoginEvent[]
}> {
  const fb = ensureFirebase()
  if (!fb) throw new Error('Firebase is not configured.')

  const [usersSnap, eventsSnap] = await Promise.all([
    getDocs(query(collection(fb.db, 'users'), orderBy('lastLoginAt', 'desc'), limit(250))),
    getDocs(query(collection(fb.db, 'login_events'), orderBy('loggedInAt', 'desc'), limit(300))),
  ])

  const users: AdminUserRecord[] = usersSnap.docs.map((d) => {
    const data = d.data()
    return {
      uid: d.id,
      name: String(data.name ?? ''),
      email: String(data.email ?? ''),
      photoURL: String(data.photoURL ?? ''),
      provider: String(data.provider ?? 'google.com'),
      loginCount: Number(data.loginCount ?? 1),
      setsPlayed: Number(data.setsPlayed ?? 0),
      lastSetTitle: data.lastSetTitle ? String(data.lastSetTitle) : undefined,
      device: data.device ? String(data.device) : undefined,
      timezone: data.timezone ? String(data.timezone) : undefined,
      userAgent: data.userAgent ? String(data.userAgent) : undefined,
      firstLoginMs: tsToMs(data.firstLoginAt),
      lastLoginMs: tsToMs(data.lastLoginAt),
    }
  })

  const events: AdminLoginEvent[] = eventsSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      uid: String(data.uid ?? ''),
      name: String(data.name ?? ''),
      email: String(data.email ?? ''),
      photoURL: String(data.photoURL ?? ''),
      provider: String(data.provider ?? 'google.com'),
      device: data.device ? String(data.device) : undefined,
      timezone: data.timezone ? String(data.timezone) : undefined,
      screenSize: data.screenSize ? String(data.screenSize) : undefined,
      userAgent: data.userAgent ? String(data.userAgent) : undefined,
      loggedInMs: tsToMs(data.loggedInAt),
    }
  })

  return { users, events }
}

export async function fetchMemberData(user: User): Promise<Partial<MemberData> | null> {
  const fb = ensureFirebase()
  if (!fb) return null
  try {
    const snap = await getDoc(doc(fb.db, 'users', user.uid))
    if (!snap.exists()) return null
    const raw = snap.data().memberData
    if (!raw || typeof raw !== 'object') return null
    return raw as Partial<MemberData>
  } catch {
    return null
  }
}

export async function saveMemberDataCloud(user: User | null, data: MemberData): Promise<void> {
  if (!user) return
  const fb = ensureFirebase()
  if (!fb) return
  try {
    await setDoc(
      doc(fb.db, 'users', user.uid),
      {
        memberData: data,
        memberUpdatedAt: serverTimestamp(),
      },
      { merge: true },
    )
  } catch {
    /* ignore offline cloud sync error; local cache remains active */
  }
}
