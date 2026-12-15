export interface Settings {
  pin: string
  className: string
  /** Plural name of the currency, e.g. "credits" or "Groh Bucks". */
  currency: string
  /** Seconds of no taps before a student is logged out of the kiosk. */
  logoutSeconds: number
  /** How many students may be out on a purchased hall pass at once. */
  maxInHall: number
  /** Minutes of no taps before teacher mode locks itself. */
  teacherTimeoutMin: number
  /** Confetti shout-out on the projector board when you give Dashboard points. */
  cheerBoard: boolean
  /** Same, on the iPad's name screen (when no student is signed in). */
  cheerKiosk: boolean
  /** Closed = the front iPad shows the leaderboard and nothing can be bought. */
  storeOpen: boolean
  /** Lock a student's account for the day when this daily item (Phone on charger) is left unchecked. */
  phoneLockOn: boolean
  phoneLockRule: string
  /** Optional 4-digit code that opens any student's account at their passcode prompt ('' = off). */
  masterPin: string
  /** When balances were last reset — the weekly leaderboard only counts what's earned after it. */
  resetAt?: number
  /** Automatic fine when a student checks back in from a hall pass after too long. */
  hallFineOn: boolean
  /** Minutes out (counted from when the pass started) before the fine applies. */
  hallFineAfterMin: number
  hallFineAmount: number
  /** What the leaderboard screen shows (projector /board and the class iPad while the store is closed). */
  boardShoutouts: boolean
  boardWeek: boolean
  boardAllTime: boolean
  boardBuyIns: boolean
  /** Set once the old shared class jars have been switched to individual buy-ins. */
  buyIns?: boolean
}

/** A student on a buy-in item's list (paid, waiting for the event / to use it). */
export interface ListEntry {
  studentId: string
  name: string
  ts: number
  txId: string
}

export interface Student {
  id: string
  name: string
  /** 4 digits; empty until the student creates one on first login. */
  passcode?: string
  balance: number
  /** Lifetime credits earned (minus fines). Spending doesn't lower it — drives the leaderboard. */
  earned: number
  active: boolean
  createdAt: number
  /** Position in lists, set when the teacher reorders students (unset = A→Z). */
  order?: number
  /** Account locked for one day (can't shop or bank). Clears itself the next day. */
  lock?: { date: string; reason: string; auto?: boolean }
}

export interface EarnRule {
  id: string
  label: string
  amount: number
  /** daily = paid from the Daily check-off screen, once per student per day. */
  kind: 'daily' | 'incident'
  /** Shows as a one-tap "everyone" button on the dashboard. */
  wholeClass?: boolean
  icon: string
  order: number
}

export interface StoreItem {
  id: string
  label: string
  price: number
  /**
   * everyday = students buy it at the iPad.
   * saver    = buy-in: students bank credits toward it, then go on its list.
   * daily    = not in the student store; charged from the teacher's Daily check-off.
   */
  tier: 'everyday' | 'saver' | 'daily'
  icon: string
  /** e.g. 2 per day; 0/undefined = unlimited. */
  limitCount?: number
  limitPeriod?: 'day' | 'week'
  /** If set, buying this starts a hall pass timer of this many minutes. */
  hallMinutes?: number
  active: boolean
  order: number
}

export interface Goal {
  id: string
  label: string
  target: number
  saved: number
  icon: string
  active: boolean
  order: number
}

export type TxKind =
  | 'daily' | 'earn' | 'bonus' | 'fine'   // teacher gives / takes
  | 'spend' | 'donate' | 'bank'           // student
  | 'free'                                // free hall pass (0 credits)
  | 'return'                              // back from a hall pass (0 credits, logs the time)
  | 'reverse' | 'reset'

export interface Tx {
  id: string
  studentId: string
  studentName: string
  /** Change to the student's balance. */
  amount: number
  /** Change to the student's lifetime "earned" (leaderboard) total. */
  earnDelta: number
  kind: TxKind
  label: string
  /** Rule / item / goal id this came from. */
  refId?: string
  date: string // YYYY-MM-DD, local time
  ts: number
  by: 'teacher' | 'student'
  /** Teacher actions done together (e.g. one tap for 5 students) share a batch id. */
  batch?: string
  undone?: boolean
  /** Show a confetti shout-out for this (Dashboard bonuses — not daily, fines or corrections). */
  cheer?: boolean
  /** Buy-in purchase: how much of the price came out of the student's locked bank. */
  bankUsed?: number
  /** This purchase started a hall pass (undoing it ends the pass). */
  hall?: boolean
  /** On a 'reverse' tx: the id of the tx it reverses. */
  reverses?: string
}

export interface HallPass {
  studentId: string
  name: string
  label: string
  start: number
  minutes: number
}
