import React, { useState } from 'react';
import { PrimaryButton } from '@khalisfoundation/sikhi-ui';
import { clickEvent, ACTIONS } from '@/util/analytics';

interface AnnouncementComposerProps {
  onPresent: (text: string) => void;
}

export const AnnouncementComposer: React.FC<AnnouncementComposerProps> = ({ onPresent }) => {
  const [text, setText] = useState('');

  const handlePresent = () => {
    if (text.trim().length === 0) return;
    clickEvent({
      action: ACTIONS.CONTROLLER_ANNOUNCEMENT_PRESENTED,
      label: String(text.trim().length),
    });
    onPresent(text);
  };

  return (
    <div className="announcement-composer">
      <h3 className="announcement-composer__title">Add custom announcement</h3>
      <textarea
        className="announcement-composer__textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type your announcement..."
        rows={6}
      />
      <PrimaryButton
        variant="default"
        size="sm"
        className="announcement-composer__present-btn"
        onClick={handlePresent}
        disabled={text.trim().length === 0}
      >
        Present
      </PrimaryButton>
    </div>
  );
};
