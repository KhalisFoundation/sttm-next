import React from 'react';
import { cn } from '@khalisfoundation/sikhi-ui';
import type { KhalisAiCommandName } from '@/util/khalis-ai-commands';

export interface KhalisAiCommand {
  /** Typed after the slash: `/ask`, `/find`, `/explain`. */
  name: KhalisAiCommandName;
  description: string;
}

// The composer's commands, in the order its dropdown lists them. Find and
// explain are answered from their own endpoints (see parseFindCommand /
// parseExplainCommand in hooks/use-khalis-ai-turn).
export const KHALIS_AI_COMMANDS: KhalisAiCommand[] = [
  { name: 'ask', description: 'Ask a question from Gurbani' },
  { name: 'find', description: 'Find a Shabad from words or a description you remember' },
  { name: 'explain', description: 'Explain the open Shabad, or any Shabad by its ID' },
];

/**
 * The commands a composer's text could still become: offered while it is a
 * slash and the start of a command name, and not once anything follows it.
 */
export function matchingCommands(query: string): KhalisAiCommand[] {
  const match = /^\/(\S*)$/u.exec(query);
  if (!match) return [];
  const typed = match[1].toLowerCase();
  return KHALIS_AI_COMMANDS.filter((command) => command.name.startsWith(typed));
}

/** The id of an option, for the composer's aria-activedescendant. */
export const commandOptionId = (menuId: string, command: KhalisAiCommand) =>
  `${menuId}-${command.name}`;

interface KhalisAiCommandMenuProps {
  id: string;
  commands: KhalisAiCommand[];
  activeIndex: number;
  onSelect: (command: KhalisAiCommand) => void;
  onActivate: (index: number) => void;
}

/**
 * The slash-command menu above the Khalis AI composer. Focus stays in the
 * composer throughout: the keys that move through the menu are handled there,
 * and a pointer press here doesn't take focus from it.
 */
export const KhalisAiCommandMenu: React.FC<KhalisAiCommandMenuProps> = ({
  id,
  commands,
  activeIndex,
  onSelect,
  onActivate,
}) => (
  <ul id={id} role="listbox" aria-label="Commands" className="khalis-ai-command-menu">
    {commands.map((command, index) => (
      <li
        key={command.name}
        id={commandOptionId(id, command)}
        role="option"
        aria-selected={index === activeIndex}
        className={cn(
          'khalis-ai-command-menu__option',
          index === activeIndex && 'khalis-ai-command-menu__option--active',
        )}
        onMouseDown={(e) => e.preventDefault()}
        onMouseEnter={() => onActivate(index)}
        onClick={() => onSelect(command)}
      >
        <span className="khalis-ai-command-menu__name">/{command.name}</span>
        <span className="khalis-ai-command-menu__description">{command.description}</span>
      </li>
    ))}
  </ul>
);
