'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Dialog, PrimaryButton, PrimaryInput, Icon, CloseButton } from '@sikhi-ui/core';

import { showToast } from '@/util';
import { trackEvent, ACTIONS } from '@/util/analytics';
import { IUser } from '@/types/user';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_SIZE = 1024 * 1024; // 1MB source
const AVATAR_MAX_DIM = 512; // downscale to <=512x512 before upload

interface DownscaledAvatar {
  /** JPEG blob to upload to the server. */
  blob: Blob;
  /** data URL of the same image, for immediate preview. */
  preview: string;
}

// Downscale to a <=512x512 JPEG. Returns both a Blob (for the multipart upload)
// and a data URL (for preview). Keeping dimensions capped here is what enforces
// the 512x512 rule client-side; the server additionally guards type + size.
const downscaleToJpeg = (src: string): Promise<DownscaledAvatar> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, AVATAR_MAX_DIM / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const preview = canvas.toDataURL('image/jpeg', 0.85);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('encode failed'));
            return;
          }
          resolve({ blob, preview });
        },
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });

interface UserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: IUser;
  /** Persisted display-name override (falls back to the user's name). */
  displayName: string;
  /** Current avatar (data URL from the server), or '' when none. */
  avatar: string;
  /**
   * Persist changes. `avatarBlob`: a Blob to upload, `null` to remove, or
   * `undefined` to leave the avatar unchanged. May be async — the modal awaits
   * it before closing so upload errors surface.
   */
  onSave: (next: {
    displayName: string;
    avatarBlob?: Blob | null;
  }) => void | Promise<void>;
  /** Where "Change password" sends the user (external Khalis account). */
  changePasswordUrl: string;
}

// Profile management modal opened from the top-nav avatar dropdown. The display
// name is persisted client-side; the avatar is uploaded to the user-store.
// Password is managed externally via Khalis SSO.
export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  displayName,
  avatar,
  onSave,
  changePasswordUrl,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fallbackName = [user?.firstname, user?.lastname].filter(Boolean).join(' ');
  const [nameDraft, setNameDraft] = useState(displayName || fallbackName);
  // Preview shown in the button; seeded from the persisted avatar.
  const [avatarPreview, setAvatarPreview] = useState(avatar);
  // Pending avatar change: undefined = unchanged, Blob = upload, null = remove.
  const [avatarBlob, setAvatarBlob] = useState<Blob | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  // Reset the drafts to the persisted values each time the modal opens.
  useEffect(() => {
    if (isOpen) {
      setNameDraft(displayName || fallbackName);
      setAvatarPreview(avatar);
      setAvatarBlob(undefined);
      setSaving(false);
    }
  }, [isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      trackEvent(ACTIONS.USER_SETTINGS_PHOTO_CHANGED, { success: false });
      showToast('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      trackEvent(ACTIONS.USER_SETTINGS_PHOTO_CHANGED, { success: false });
      showToast('Image must be under 1MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      downscaleToJpeg(String(reader.result))
        .then(({ blob, preview }) => {
          setAvatarBlob(blob);
          setAvatarPreview(preview);
          trackEvent(ACTIONS.USER_SETTINGS_PHOTO_CHANGED, { success: true });
        })
        .catch(() => {
          trackEvent(ACTIONS.USER_SETTINGS_PHOTO_CHANGED, { success: false });
          showToast('Could not read that image.');
        });
    };
    reader.onerror = () => {
      trackEvent(ACTIONS.USER_SETTINGS_PHOTO_CHANGED, { success: false });
      showToast('Could not read that image.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = () => {
    setAvatarBlob(null);
    setAvatarPreview('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave({ displayName: nameDraft.trim(), avatarBlob });
      trackEvent(ACTIONS.USER_SETTINGS_SAVED, {});
      onClose();
    } catch {
      trackEvent(ACTIONS.USER_SETTINGS_SAVE_FAILED, {});
      showToast('Could not save your profile. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      variant="glass"
      className="user-settings-modal"
      headerLeft={<h3 className="user-settings-modal__title">User Settings</h3>}
      headerRight={<CloseButton label="Close settings" onClick={onClose} />}
    >
      <form className="user-settings-modal__form" onSubmit={handleSave}>
        <div className="user-settings-modal__avatar-row">
          <PrimaryButton
            type="button"
            variant="light"
            shape="circle"
            mode={avatarPreview ? 'image' : 'icon'}
            className="user-settings-modal__avatar"
            aria-label="Change profile photo"
            onClick={() => fileInputRef.current?.click()}
            {...(avatarPreview ? { imageSrc: avatarPreview, imageAlt: 'Profile' } : {})}
          >
            {!avatarPreview && <Icon name="user" className="sui-icon--lg" />}
          </PrimaryButton>
          <div className="user-settings-modal__avatar-actions">
            <PrimaryButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Change photo
            </PrimaryButton>
            {avatarPreview && (
              <PrimaryButton type="button" variant="plain" size="sm" onClick={handleRemove}>
                Remove
              </PrimaryButton>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>

        <label className="user-settings-modal__field">
          <span className="user-settings-modal__label">Display name</span>
          <PrimaryInput
            shape="rounded-md"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Your name"
            maxLength={60}
          />
        </label>

        <div className="user-settings-modal__field">
          <span className="user-settings-modal__label">Password</span>
          <PrimaryButton
            type="button"
            variant="outline"
            size="sm"
            className="user-settings-modal__self-start"
            onClick={() => {
              if (changePasswordUrl) window.location.href = changePasswordUrl;
            }}
          >
            Change password
          </PrimaryButton>
          <span className="user-settings-modal__hint">
            Managed through your Khalis account.
          </span>
        </div>

        <div className="user-settings-modal__actions">
          <PrimaryButton type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </PrimaryButton>
          <PrimaryButton type="submit" variant="default" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </PrimaryButton>
        </div>
      </form>
    </Dialog>
  );
};
