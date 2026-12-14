import React from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { fetchProfile, updateProfile, uploadAvatar, deleteAvatar } from '@/util/profile-api';
import { useGetUser } from '@/hooks';
import { changePasswordUrl } from '@/util/change-password-url';
import { IUser } from '@/types/user';
import { UserSettingsModal } from './UserSettingsModal';

const PROFILE_QUERY_KEY = ['khalis-profile'];

/**
 * The signed-in user's display name and avatar. Both live server-side in the
 * user-store; one cached query so the header's avatar and the settings dialog
 * always agree.
 */
export const useProfile = (enabled: boolean) =>
  useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: fetchProfile,
    enabled,
    staleTime: 5 * 60 * 1000,
  });

interface UserSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The user settings dialog with its data and saving wired in, so any entry
 * point (the header's avatar menu, the side menu's Settings) opens the same
 * thing. Renders nothing when signed out.
 */
export const UserSettingsDialog: React.FC<UserSettingsDialogProps> = ({ isOpen, onClose }) => {
  const { user } = useGetUser<IUser>();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile(!!user);

  if (!user) return null;

  return (
    <UserSettingsModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      displayName={profile?.name || ''}
      avatar={profile?.avatar || ''}
      onSave={async ({ displayName, avatarBlob }) => {
        await updateProfile({ name: displayName });
        if (avatarBlob === null) {
          await deleteAvatar();
        } else if (avatarBlob) {
          await uploadAvatar(avatarBlob);
        }
        await queryClient.invalidateQueries(PROFILE_QUERY_KEY);
      }}
      changePasswordUrl={changePasswordUrl(
        process.env.CHANGE_PASSWORD_URL,
        typeof window === 'undefined' ? undefined : window.location.origin,
      )}
    />
  );
};
