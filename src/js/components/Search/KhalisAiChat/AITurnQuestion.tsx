import React from 'react';
import { Badge, UnicodeText } from '@khalisfoundation/sikhi-ui';
import { splitCommand } from '@/util/khalis-ai-commands';
import type { ConversationTurn } from '@/util/khalis-ai-turn-types';

/**
 * The reader's side of a chat turn: the command it was sent with (/ask, /find
 * or /explain) as a small label, then what they typed after it.
 */
export const AITurnQuestion: React.FC<{
  turn: Pick<ConversationTurn, 'question' | 'explainVerse'>;
}> = ({ turn }) => {
  const { command, text } = splitCommand(turn.question);
  return (
    <div className="khalis-ai-chat__message khalis-ai-chat__message--user">
      <Badge variant="outline" size="xs" className="khalis-ai-chat__command">
        /{command}
      </Badge>
      {/* An explain turn for the shabad open on the page reads by its verse
          rather than its numeric id. */}
      {turn.explainVerse ? (
        <UnicodeText>{turn.explainVerse}</UnicodeText>
      ) : (
        text
      )}
    </div>
  );
};
