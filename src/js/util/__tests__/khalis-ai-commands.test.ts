import {
  FIND_EXAMPLES,
  composeQuestion,
  nextFindExample,
  splitCommand,
} from '../khalis-ai-commands';

describe('splitCommand', () => {
  it.each([
    [
      'How can I become a better Sikh?',
      'ask',
      'How can I become a better Sikh?',
    ],
    ['/find tu thakur tum peh ardas', 'find', 'tu thakur tum peh ardas'],
    ['/explain 23', 'explain', '23'],
    ['/explain', 'explain', ''],
    ['/ask what is naam', 'ask', 'what is naam'],
    ['/FIND  spaced  out ', 'find', 'spaced  out'],
    ['/finder is not a command', 'ask', '/finder is not a command'],
    ['a /find in the middle', 'ask', 'a /find in the middle'],
  ])('%j → %s, %j', (question, command, text) => {
    expect(splitCommand(question)).toEqual({ command, text });
  });
});

describe('composeQuestion', () => {
  it('sends an ask as the plain question', () => {
    expect(composeQuestion('ask', '  what is naam  ')).toBe('what is naam');
  });

  it('puts the picked command in front of what was typed', () => {
    expect(composeQuestion('find', 'tu thakur tum peh ardas')).toBe(
      '/find tu thakur tum peh ardas'
    );
    expect(composeQuestion('explain', '23')).toBe('/explain 23');
  });

  it('sends a picked command on its own when nothing is typed', () => {
    expect(composeQuestion('explain', '  ')).toBe('/explain');
    expect(composeQuestion('ask', '  ')).toBe('');
  });

  it('lets a command typed by hand win over the picked one', () => {
    expect(composeQuestion('find', '/explain 23')).toBe('/explain 23');
    expect(composeQuestion('ask', '/find tu thakur')).toBe('/find tu thakur');
    expect(composeQuestion('find', '/ask what is naam')).toBe('what is naam');
  });
});

describe('nextFindExample', () => {
  it('never repeats the example that is showing', () => {
    FIND_EXAMPLES.forEach((_, current) => {
      [0, 0.25, 0.5, 0.75, 0.999].forEach((roll) => {
        const next = nextFindExample(current, () => roll);
        expect(next).not.toBe(current);
        expect(FIND_EXAMPLES[next]).toBeDefined();
      });
    });
  });
});
