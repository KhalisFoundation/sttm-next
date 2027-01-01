import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { AITurnQuestion } from '../AITurnQuestion';

const message = () =>
  screen.getByText(/^\/(ask|find|explain)$/).parentElement as HTMLElement;

describe('AITurnQuestion', () => {
  it('labels a plain question as /ask', () => {
    render(
      <AITurnQuestion turn={{ question: 'How can I become a better Sikh?' }} />
    );
    expect(screen.getByText('/ask')).toHaveClass('khalis-ai-chat__command');
    expect(message()).toHaveTextContent('/askHow can I become a better Sikh?');
  });

  it('shows a find command as a label, then what was typed after it', () => {
    render(
      <AITurnQuestion turn={{ question: '/find tu thakur tum peh ardas' }} />
    );
    expect(screen.getByText('/find')).toHaveClass('khalis-ai-chat__command');
    expect(message()).toHaveTextContent('/findtu thakur tum peh ardas');
    // The command is the label only: it is not repeated in the text.
    expect(
      screen.queryByText('/find tu thakur tum peh ardas')
    ).not.toBeInTheDocument();
  });

  it('shows an explain command with its shabad id', () => {
    render(<AITurnQuestion turn={{ question: '/explain 23' }} />);
    expect(message()).toHaveTextContent('/explain23');
  });

  it('shows an explain turn for the open shabad by its verse', () => {
    render(
      <AITurnQuestion
        turn={{ question: '/explain 23', explainVerse: 'ੴ ਸਤਿ ਨਾਮੁ' }}
      />
    );
    expect(screen.getByText('/explain')).toBeInTheDocument();
    expect(message()).toHaveTextContent('ੴ ਸਤਿ ਨਾਮੁ');
    expect(message()).not.toHaveTextContent('23');
  });
});
