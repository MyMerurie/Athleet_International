import type { AccessLevel, AppModule } from './api/types';

/**
 * What users read in the "What's new" pop-up. Add to this with every push that changes something they can notice
 * (see CLAUDE.md). Newest release first.
 *
 * Write for the person using the app, not for developers. "{class}" becomes the academy's own word for a class.
 */
export interface ReleaseChange {
  type: 'New' | 'Improved' | 'Fixed';
  text: string;
  /** Shown only to people whose role has this part of the app. Leave out for changes everyone sees. */
  module?: AppModule;
  /** Set to MANAGE for changes only people who can edit that part will notice. */
  level?: AccessLevel;
}

export interface Release {
  /** The release date plus a two-digit counter, e.g. 2026-12-10.01. Never reuse or reorder. */
  id: string;
  changes: ReleaseChange[];
}

export const RELEASES: Release[] = [
  {
    id: '2026-12-22.01',
    changes: [
      { type: 'Improved', text: 'Parent dashboard new design and different device compatibility.' },
    ],
  },
  {
    id: '2026-12-21.04',
    changes: [
      { type: 'New', text: 'Parents can now view the Parent Dashboard Home page with outstanding balance summary, welcome card, interactive weekly schedule calendar, and latest posts.' },
      { type: 'Improved', text: 'On a phone, the Parent Dashboard Home page now adapts with a compact header, athlete illustration, and mobile-friendly schedule and posts cards.' },
    ],
  },
  {
    id: '2026-12-21.03',
    changes: [
      { type: 'Improved', text: 'On a phone, the Attendance tab on the Parent Dashboard now has a compact calendar, side-by-side summary ring, and mobile-friendly spacing.' },
    ],
  },
  {
    id: '2026-12-21.02',
    changes: [
      { type: 'New', text: 'Parents can now open their profile on the Parent Dashboard and view their child\'s attendance summary and session history in the new Attendance tab.' },
      { type: 'Improved', text: 'On a phone, the Parent Dashboard now has a bottom navigation bar, a slide-out menu, pill tabs, and session attendance cards.' },
    ],
  },
  {
    id: '2026-12-21.01',
    changes: [
      { type: 'New', text: 'Parents can now view their child\'s monthly attendance calendar, summary, and mark attendance on the Parent Dashboard.' },
    ],
  },
  {
    id: '2026-12-11.02',
    changes: [
      { type: 'Improved', module: 'ATTENDANCE', text: 'The Attendance view on the Dashboard is now for laptops and no longer shows on a phone.' },
      { type: 'Improved', module: 'SETTINGS', text: 'Settings is now for laptops and no longer shows on a phone.' },
    ],
  },
  {
    id: '2026-12-11.01',
    changes: [
      { type: 'Improved', text: 'Missed some updates? "What\'s new" now lists every one you have not read, and stays open until you press Got it.' },
      { type: 'Improved', text: 'On a phone, sections that need a laptop are greyed out at the bottom of the menu.' },
      { type: 'Fixed', module: 'STUDENT', text: 'On a phone, the Active, Submitted and Inactive tabs on Students now sit on one line, and each student card has a clear Actions button.' },
    ],
  },
  {
    id: '2026-12-10.02',
    changes: [
      { type: 'Improved', module: 'DASHBOARD', text: 'The Gender Ratio chart on the home page is larger and easier to read.' },
    ],
  },
  {
    id: '2026-12-10.01',
    changes: [
      { type: 'New', text: 'After an update, a "What\'s new" list shows what changed. You can reopen it from the menu under your initial.' },
      { type: 'New', text: 'On a phone, lists are shown as cards. Tap a card to see all of its details.' },
      { type: 'New', text: 'On a phone, move between the sections of a page with the arrows at the bottom of the screen.' },
      { type: 'New', module: 'ATTENDANCE', level: 'MANAGE', text: 'On a phone, mark attendance with large Present and Absent buttons on each student\'s card.' },
      { type: 'Improved', text: 'Sign in with your email or mobile and password on one screen.' },
      { type: 'Improved', module: 'ATTENDANCE', text: 'Only a coach or manager who has punched in at the {class} that day can mark student attendance. Everyone else can approve it.' },
      { type: 'Improved', module: 'ATTENDANCE', text: 'Use the My attendance button on the Attendance page to punch in and out. Staff In/Out is now only for people who approve attendance.' },
      { type: 'Improved', module: 'DASHBOARD', text: 'The live attendance view shows when a {class} has no staff on the ground.' },
      { type: 'Improved', module: 'STAFF', level: 'MANAGE', text: 'You can no longer deregister yourself or change your own role.' },
      { type: 'Improved', module: 'SETTINGS', text: 'Branding and notification settings need much less scrolling.' },
      { type: 'Improved', text: 'Empty dropdown lists now say why they are empty.' },
      { type: 'Improved', text: 'Roles, Staff, Expense, Posts, Fees and Messaging are for laptops. On a phone they now say so.' },
      { type: 'Fixed', module: 'ATTENDANCE', text: 'Attendance totals in the tracker and on student profiles now agree. They count each day once, include days awaiting approval and leave out rejected ones.' },
    ],
  },
];
