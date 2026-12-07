/**
 * =============================================================================
 * NOTIFICATIONS UI — Toast System & Notification Center
 * =============================================================================
 * Shared module for displaying real-time toast notifications and a notification
 * center (bell icon dropdown) across all pages.
 *
 * Uses Supabase Realtime via api-helpers.js subscribeToNotifications().
 *
 * Design tokens from professional system:
 * - Colors: primary #FECE14, danger #DC2626, success #16A34A, warning #D97706
 * - Spacing: 4/8/12/16/24/32
 * - Fonts: Poppins (display), Inter (body), JetBrains Mono (technical)
 * =============================================================================
 */

import {
  fetchNotifications,
  subscribeToNotifications,
} from './api-helpers.js';

/*
 * NOTE — read/dismiss state is local-only on purpose. The Supabase RLS
 * policies grant the public anon key SELECT only, so an anonymous UPDATE
 * of notifications.is_read / is_dismissed is rejected by design (see
 * SECURITY-REVIEW-2026-12-07.md). Toasts are ephemeral UI state; marking
 * one read only hides it in this browser session. Do not re-add DB writes
 * here without an authenticated/admin path.
 */

/* ------------------------------------------------------------------ */
/*  Notification Type → Color/Icon Mapping                           */
/* ------------------------------------------------------------------ */
const NOTIFICATION_STYLES = {
  info: { bg: 'bg-blue-900/80', border: 'border-blue-500/30', icon: 'ℹ️', text: 'text-blue-100' },
  success: { bg: 'bg-green-900/80', border: 'border-green-500/30', icon: '✅', text: 'text-green-100' },
  warning: { bg: 'bg-amber-900/80', border: 'border-amber-500/30', icon: '⚠️', text: 'text-amber-100' },
  error: { bg: 'bg-red-900/80', border: 'border-red-500/30', icon: '❌', text: 'text-red-100' },
  order: { bg: 'bg-purple-900/80', border: 'border-purple-500/30', icon: '📦', text: 'text-purple-100' },
  restock: { bg: 'bg-emerald-900/80', border: 'border-emerald-500/30', icon: '📦', text: 'text-emerald-100' },
  blog_post: { bg: 'bg-teal-900/80', border: 'border-teal-500/30', icon: '📝', text: 'text-teal-100' },
  system: { bg: 'bg-zinc-900/80', border: 'border-zinc-500/30', icon: '⚙️', text: 'text-zinc-100' },
};

/* ------------------------------------------------------------------ */
/*  Toast Container Management                                        */
/* ------------------------------------------------------------------ */
let toastContainer = null;
let notificationBell = null;
let notificationDropdown = null;
let isDropdownOpen = false;
let notificationsCache = [];
let unsubscribeRealtime = null;

/**
 * Initialize the toast container in the DOM.
 */
function ensureToastContainer() {
  if (toastContainer) return toastContainer;

  toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  toastContainer.className = 'fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none';
  toastContainer.setAttribute('aria-live', 'polite');
  toastContainer.setAttribute('aria-label', 'Notifications');
  document.body.appendChild(toastContainer);
  return toastContainer;
}

/**
 * Create and show a toast notification.
 * @param {Object} notification - Notification object from Supabase
 * @param {number} duration - Auto-dismiss duration in ms (0 = no auto-dismiss)
 */
function showToast(notification, duration = 6000) {
  const container = ensureToastContainer();
  const style = NOTIFICATION_STYLES[notification.type] || NOTIFICATION_STYLES.info;

  const toast = document.createElement('div');
  toast.className = `
    ${style.bg} ${style.border} ${style.text}
    border rounded-2xl p-4 shadow-[0_20px_60px_rgba(0,0,0,0.9)]
    backdrop-blur-xl min-w-[300px] max-w-[420px]
    transform transition-all duration-300
    pointer-events-auto
    animate-slide-in
    flex items-start gap-3
  `;
  toast.dataset.notificationId = notification.id;

  // Add animation styles if not present
  if (!document.getElementById('toast-animations')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'toast-animations';
    styleEl.textContent = `
      @keyframes slide-in {
        from { opacity: 0; transform: translateX(100px) scale(0.95); }
        to { opacity: 1; transform: translateX(0) scale(1); }
      }
      @keyframes slide-out {
        from { opacity: 1; transform: translateX(0) scale(1); }
        to { opacity: 0; transform: translateX(100px) scale(0.95); }
      }
      .animate-slide-in { animation: slide-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      .animate-slide-out { animation: slide-out 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    `;
    document.head.appendChild(styleEl);
  }

  const timeAgo = formatTimeAgo(new Date(notification.created_at));

  toast.innerHTML = `
    <div class="flex-shrink-0 text-xl mt-0.5" aria-hidden="true">${style.icon}</div>
    <div class="flex-1 min-w-0">
      <div class="flex items-start justify-between gap-2">
        <h4 class="font-semibold text-sm leading-tight truncate">${escapeHtml(notification.title)}</h4>
        <button
          class="flex-shrink-0 text-[11px] font-medium hover:text-white transition opacity-60 hover:opacity-100"
          aria-label="Dismiss notification"
          data-action="dismiss"
        >✕</button>
      </div>
      <p class="text-xs mt-1 leading-relaxed opacity-90">${escapeHtml(notification.message)}</p>
      ${notification.target_url ? `
        <a
          href="${escapeHtml(notification.target_url)}"
          class="inline-flex items-center gap-1 mt-2 text-xs font-medium underline underline-offset-2 hover:opacity-80 transition"
          data-action="navigate"
        >
          View details →
        </a>
      ` : ''}
      <div class="flex items-center justify-between mt-2 pt-2 border-t border-white/10">
        <span class="text-[10px] font-mono uppercase tracking-wider opacity-50">${timeAgo}</span>
        ${!notification.is_read ? `
          <button
            class="text-[10px] font-mono uppercase tracking-wider text-primary hover:text-yellow-200 transition"
            data-action="mark-read"
            aria-label="Mark as read"
          >Mark read</button>
        ` : ''}
      </div>
    </div>
  `;

  container.appendChild(toast);

  // Event handlers
  toast.querySelector('[data-action="dismiss"]')?.addEventListener('click', () => {
    dismissToast(toast, notification.id);
  });

  toast.querySelector('[data-action="mark-read"]')?.addEventListener('click', () => {
    // Local-only: anon key cannot UPDATE notifications (RLS SELECT-only).
    notification.is_read = true;
    const idx = notificationsCache.findIndex(n => n.id === notification.id);
    if (idx >= 0) notificationsCache[idx].is_read = true;
    updateBadge(notificationsCache.filter(n => !n.is_read).length);
    toast.querySelector('[data-action="mark-read"]')?.remove();
  });

  // Auto-dismiss
  if (duration > 0) {
    setTimeout(() => {
      dismissToast(toast, notification.id);
    }, duration);
  }

  return toast;
}

/**
 * Dismiss a toast with animation.
 */
function dismissToast(toastEl, notificationId) {
  toastEl.classList.remove('animate-slide-in');
  toastEl.classList.add('animate-slide-out');
  toastEl.addEventListener('animationend', () => {
    toastEl.remove();
    // Local-only dismiss: the notification stays in the DB (anon cannot
    // UPDATE it by design) but is hidden for this browser session.
    notificationsCache = notificationsCache.filter(n => n.id !== notificationId);
    updateBadge(notificationsCache.filter(n => !n.is_read).length);
  }, { once: true });
}

/**
 * Format relative time (e.g., "2m ago", "1h ago", "3d ago").
 */
function formatTimeAgo(date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/**
 * Escape HTML to prevent XSS. Escapes quotes too, because this output is
 * also used inside href="..." attributes, where a bare `"` would break out.
 */
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ------------------------------------------------------------------ */
/*  Notification Bell & Dropdown (Notification Center)               */
/* ------------------------------------------------------------------ */

/**
 * Create the notification bell button for the header/nav.
 * @param {HTMLElement} parent - Parent element to append to (optional)
 * @returns {HTMLElement} The bell button element
 */
export function createNotificationBell(parent = null) {
  if (notificationBell) return notificationBell;

  notificationBell = document.createElement('button');
  notificationBell.id = 'notification-bell';
  notificationBell.type = 'button';
  notificationBell.className = `
    relative flex items-center justify-center w-10 h-10 rounded-full
    bg-white/5 hover:bg-white/10 border border-white/10
    text-zinc-300 hover:text-white transition
    focus:outline-none focus:ring-2 focus:ring-primary/50
  `;
  notificationBell.setAttribute('aria-label', 'Notifications');
  notificationBell.setAttribute('aria-expanded', 'false');
  notificationBell.setAttribute('aria-haspopup', 'true');

  notificationBell.innerHTML = `
    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
    <span id="notification-badge" class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-black font-mono text-[9px] font-bold flex items-center justify-center hidden">0</span>
  `;

  if (parent) {
    parent.appendChild(notificationBell);
  }

  // Create dropdown
  createNotificationDropdown();

  // Event listeners
  notificationBell.addEventListener('click', toggleNotificationDropdown);
  document.addEventListener('click', (e) => {
    if (!notificationBell.contains(e.target) && !notificationDropdown?.contains(e.target)) {
      closeNotificationDropdown();
    }
  });

  // Load initial notifications
  loadNotifications();

  // Subscribe to real-time
  subscribeToRealtime();

  return notificationBell;
}

/**
 * Create the notification dropdown panel.
 */
function createNotificationDropdown() {
  if (notificationDropdown) return notificationDropdown;

  notificationDropdown = document.createElement('div');
  notificationDropdown.id = 'notification-dropdown';
  notificationDropdown.className = `
    fixed right-6 top-16 z-[99] w-96 max-h-[480px]
    bg-zinc-950/95 backdrop-blur-xl border border-white/10 rounded-2xl
    shadow-[0_30px_90px_rgba(0,0,0,0.95)]
    overflow-hidden flex flex-col
    hidden
  `;
  notificationDropdown.setAttribute('role', 'menu');
  notificationDropdown.setAttribute('aria-label', 'Notifications');

  notificationDropdown.innerHTML = `
    <div class="flex items-center justify-between px-4 py-3 border-b border-white/10">
      <h3 class="font-semibold text-sm text-white">Notifications</h3>
      <button id="notification-clear-all" class="text-[11px] font-mono uppercase tracking-wider text-zinc-400 hover:text-primary transition" aria-label="Mark all as read">Mark all read</button>
    </div>
    <div id="notification-list" class="flex-1 overflow-y-auto p-2 space-y-2" role="list"></div>
    <div class="px-4 py-3 border-t border-white/10">
      <a href="#" id="notification-view-all" class="text-sm font-medium text-primary hover:text-yellow-200 transition inline-flex items-center gap-1">View all notifications →</a>
    </div>
  `;

  document.body.appendChild(notificationDropdown);

  // Event listeners
  notificationDropdown.querySelector('#notification-clear-all')?.addEventListener('click', (e) => {
    e.preventDefault();
    markAllAsRead();
  });

  // Position dropdown relative to bell
  function positionDropdown() {
    if (!notificationBell || !notificationDropdown) return;
    const rect = notificationBell.getBoundingClientRect();
    notificationDropdown.style.top = `${rect.bottom + 8}px`;
    notificationDropdown.style.right = `${window.innerWidth - rect.right}px`;
  }

  window.addEventListener('resize', positionDropdown);
  window.addEventListener('scroll', positionDropdown);
}

/**
 * Toggle the notification dropdown.
 */
function toggleNotificationDropdown() {
  if (isDropdownOpen) {
    closeNotificationDropdown();
  } else {
    openNotificationDropdown();
  }
}

/**
 * Open the notification dropdown.
 */
function openNotificationDropdown() {
  if (!notificationDropdown || !notificationBell) return;
  notificationDropdown.classList.remove('hidden');
  notificationDropdown.classList.add('flex');
  notificationBell.setAttribute('aria-expanded', 'true');
  isDropdownOpen = true;
  renderNotificationList();
  updateBadge(0); // Clear badge on open
}

/**
 * Close the notification dropdown.
 */
function closeNotificationDropdown() {
  if (!notificationDropdown || !notificationBell) return;
  notificationDropdown.classList.add('hidden');
  notificationDropdown.classList.remove('flex');
  notificationBell.setAttribute('aria-expanded', 'false');
  isDropdownOpen = false;
}

/**
 * Render the notification list in the dropdown.
 */
function renderNotificationList() {
  const listEl = document.getElementById('notification-list');
  if (!listEl) return;

  if (notificationsCache.length === 0) {
    listEl.innerHTML = `
      <div class="text-center py-8 text-zinc-500 text-sm">
        <svg class="w-10 h-10 mx-auto mb-2 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        <p>No notifications yet</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = notificationsCache.map(notif => {
    const style = NOTIFICATION_STYLES[notif.type] || NOTIFICATION_STYLES.info;
    const timeAgo = formatTimeAgo(new Date(notif.created_at));
    const isUnread = !notif.is_read;

    return `
      <div
        class="notification-item ${style.bg} ${style.border} border rounded-xl p-3 ${isUnread ? 'bg-opacity-90 ring-1 ring-primary/20' : 'opacity-70'}"
        data-id="${notif.id}"
        role="listitem"
      >
        <div class="flex items-start gap-3">
          <div class="flex-shrink-0 text-lg mt-0.5">${style.icon}</div>
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-2">
              <h4 class="font-semibold text-sm leading-tight ${style.text} truncate">${escapeHtml(notif.title)}</h4>
              <button class="flex-shrink-0 text-[10px] text-zinc-400 hover:text-white transition" data-action="dismiss" aria-label="Dismiss">
                ✕
              </button>
            </div>
            <p class="text-xs mt-1 leading-relaxed ${style.text} opacity-80">${escapeHtml(notif.message)}</p>
            ${notif.target_url ? `
              <a href="${escapeHtml(notif.target_url)}" class="inline-flex items-center gap-1 mt-2 text-xs font-medium ${style.text} underline underline-offset-2 hover:opacity-80" data-action="navigate">
                View →
              </a>
            ` : ''}
            <div class="flex items-center justify-between mt-2 pt-2 border-t border-white/10">
              <span class="text-[10px] font-mono uppercase tracking-wider text-zinc-500">${timeAgo}</span>
              ${isUnread ? `
                <button class="text-[10px] font-mono uppercase tracking-wider text-primary hover:text-yellow-200" data-action="mark-read">Mark read</button>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Event delegation for list items
  listEl.querySelectorAll('[data-action="dismiss"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const item = e.target.closest('.notification-item');
      if (item) {
        // Local-only dismiss (see note at top of file).
        notificationsCache = notificationsCache.filter(n => n.id !== item.dataset.id);
        renderNotificationList();
        updateBadge(notificationsCache.filter(n => !n.is_read).length);
      }
    });
  });

  listEl.querySelectorAll('[data-action="mark-read"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const item = e.target.closest('.notification-item');
      if (item) {
        // Local-only (see note at top of file).
        const found = notificationsCache.find(n => n.id === item.dataset.id);
        if (found) found.is_read = true;
        renderNotificationList();
        updateBadge(notificationsCache.filter(n => !n.is_read).length);
      }
    });
  });
}

/**
 * Load notifications from Supabase and update UI.
 */
async function loadNotifications() {
  const { data } = await fetchNotifications({ limit: 20 });
  notificationsCache = data || [];
  renderNotificationList();
  updateBadge(notificationsCache.filter(n => !n.is_read).length);
}

/**
 * Update the notification badge count.
 */
function updateBadge(count) {
  const badge = document.getElementById('notification-badge');
  if (!badge) return;

  if (count > 0) {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

/**
 * Mark all notifications as read.
 */
function markAllAsRead() {
  // Local-only (see note at top of file).
  notificationsCache.forEach(n => { n.is_read = true; });
  renderNotificationList();
  updateBadge(0);
}

/**
 * Subscribe to real-time notifications.
 */
function subscribeToRealtime() {
  if (unsubscribeRealtime) return; // Already subscribed

  unsubscribeRealtime = subscribeToNotifications((payload) => {
    console.log('[notifications-ui] Real-time payload:', payload);

    if (payload.eventType === 'INSERT' && payload.new) {
      // New notification - show toast and update cache
      const notif = payload.new;
      notificationsCache.unshift(notif);
      if (notificationsCache.length > 20) notificationsCache.pop();
      showToast(notif);
      renderNotificationList();
      updateBadge(notificationsCache.filter(n => !n.is_read).length);
    } else if (payload.eventType === 'UPDATE' && payload.new) {
      // Notification updated (e.g., marked read)
      const idx = notificationsCache.findIndex(n => n.id === payload.new.id);
      if (idx >= 0) {
        notificationsCache[idx] = payload.new;
        renderNotificationList();
        updateBadge(notificationsCache.filter(n => !n.is_read).length);
      }
    } else if (payload.eventType === 'DELETE' && payload.old) {
      // Notification deleted
      notificationsCache = notificationsCache.filter(n => n.id !== payload.old.id);
      renderNotificationList();
      updateBadge(notificationsCache.filter(n => !n.is_read).length);
    }
  });
}

/**
 * Initialize notifications UI on a page.
 * Call this once per page load.
 * @param {HTMLElement} bellParent - Optional parent element for the bell icon
 */
export function initNotifications(bellParent = null) {
  createNotificationBell(bellParent);
  // Initial load already happens in createNotificationBell
  return {
    showToast,
    loadNotifications,
    closeNotificationDropdown,
  };
}

/**
 * Manually show a toast (for custom notifications not from DB).
 * @param {Object} notification - Notification-like object
 * @param {number} duration - Auto-dismiss duration in ms
 */
export function showCustomToast(notification, duration = 6000) {
  return showToast(notification, duration);
}

// Export for module consumers
export default {
  initNotifications,
  showCustomToast,
  createNotificationBell,
};

// Classic inline scripts on the pages call `initNotifications(...)`.
// Module exports are not globals, so expose it — and auto-mount the bell
// when a container exists, because the inline call on the home page runs
// during HTML parsing, before this deferred module executes.
window.initNotifications = initNotifications;
window.showCustomToast = showCustomToast;
if (typeof document !== 'undefined') {
  const bellContainer = document.getElementById('notification-bell-container');
  if (bellContainer) {
    initNotifications(bellContainer);
  }
}