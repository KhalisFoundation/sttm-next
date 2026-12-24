'use client';

import React, { useState } from 'react';
import {
  Tooltip,
  PrimaryButton,
  LabeledButton,
  Icon,
  Adorner,
  Badge,
  cn,
} from '@khalisfoundation/sikhi-ui';

import { clickEvent, ACTIONS } from '@/util/analytics';
import { useNotifications } from '@/hooks/use-notifications';
import { DONATE_URL, isDonationAppealOn } from '@/util/donation-appeal';

// Above this the bell shows "9+", so the badge stays one size.
const MAX_BADGE_COUNT = 9;

const formatRelativeTime = (ts: number): string => {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

// Header notifications: bell with an unread red dot, opening a dropdown of
// announcements (newest first). Opening marks everything read; the list still
// highlights what was unread this view (snapshot taken on open).
//
// Through 31 December the year-end appeal is the first entry, for signed-out
// readers too. It links to the donation page, and the red dot stays for as
// long as the appeal is there.
interface NotificationsDropdownProps {
  /** Show the bell with a label under it, to sit with the shabad header's buttons. */
  labeled?: boolean;
}

export const NotificationsDropdown: React.FC<NotificationsDropdownProps> = ({
  labeled = false,
}) => {
  const { notifications, unreadCount, markAllRead } = useNotifications();
  const [unreadAtOpen, setUnreadAtOpen] = useState<Set<string>>(new Set());
  const isAppealOn = isDonationAppealOn();
  // The appeal counts as one until it ends, read or not.
  const badgeCount = unreadCount + (isAppealOn ? 1 : 0);

  const handleOpenChange = (open: boolean) => {
    if (!open) return;
    clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'notifications' });
    const unread = notifications.filter((n) => !n.read);
    setUnreadAtOpen(new Set(unread.map((n) => n.id)));
    // Only hit the read API when there's actually something to mark — otherwise
    // it's a no-op write + needless refetch.
    if (unread.length > 0) {
      markAllRead();
    }
  };

  // The count sits on the bell itself, at its top right.
  const bellIcon = (
    <Adorner
      className="header-notification-adorner"
      placement="circle"
      {...(badgeCount > 0
        ? {
            topRight: (
              <Badge variant="destructive" size="xxs" data-testid="notification-count">
                {badgeCount > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : badgeCount}
              </Badge>
            ),
          }
        : {})}
    >
      <Icon name="bell" className="sui-icon--sm" />
    </Adorner>
  );

  return (
    <Tooltip
      trigger="click"
      position="bottom-end"
      showArrow={false}
      maxWidth={360}
      onOpenChange={handleOpenChange}
      content={
        <div className="notifications-panel">
          <div className="notifications-panel__header">
            <span className="notifications-panel__title">Notifications</span>
          </div>
          {notifications.length === 0 && !isAppealOn ? (
            <p className="notifications-panel__empty">No notifications yet</p>
          ) : (
            <ul className="notifications-panel__list">
              {isAppealOn && (
                <li className="notifications-panel__item notifications-panel__item--unread">
                  <a
                    className="notifications-panel__item-link"
                    href={DONATE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      clickEvent({ action: ACTIONS.TOP_NAV_CLICKED, label: 'donation_appeal' })
                    }
                  >
                    <span className="notifications-panel__item-title">
                      SikhiToTheMax needs your help.
                    </span>
                    <p className="notifications-panel__item-body">
                      Please give before Dec 31, while your year-end seva is still doubled.
                    </p>
                  </a>
                </li>
              )}
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    'notifications-panel__item',
                    unreadAtOpen.has(n.id) && 'notifications-panel__item--unread',
                  )}
                >
                  <div className="notifications-panel__item-head">
                    <span className="notifications-panel__item-title">{n.title}</span>
                    <span className="notifications-panel__item-time">
                      {formatRelativeTime(n.timestamp)}
                    </span>
                  </div>
                  <p className="notifications-panel__item-body">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      }
    >
      {labeled ? (
        <LabeledButton
          title="Alerts"
          aria-label="Notifications"
          icon={bellIcon}
          variant="frost"
          shape="circle"
          size="sm"
        />
      ) : (
        <PrimaryButton
          variant="link"
          shape="circle"
          mode="icon"
          size="sm"
          aria-label="Notifications"
          className="header-notification-btn"
        >
          {bellIcon}
        </PrimaryButton>
      )}
    </Tooltip>
  );
};
