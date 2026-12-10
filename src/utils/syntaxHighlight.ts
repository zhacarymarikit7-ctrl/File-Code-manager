export interface HighlightToken {
  text: string;
  type: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'tag';
}

const KEYWORD_SET = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'def',
  'class',
  'import',
  'from',
  'export',
  'async',
  'await',
  'try',
  'catch',
  'public',
  'private',
  'static',
  'void',
  'int',
  'float',
  'double',
  'bool',
  'boolean',
  'string',
  'SELECT',
  'FROM',
  'WHERE',
  'INSERT',
  'INTO',
  'VALUES',
  'CREATE',
  'TABLE',
  'JOIN',
  'ORDER',
  'BY',
  'True',
  'False',
  'None',
  'true',
  'false',
  'null',
  'in',
  'not',
  'and',
  'or',
  'elif',
  'with',
  'as',
  'new',
  'interface',
  'type',
]);

export function tokenizeCodeLine(line: string, language: string): HighlightToken[] {
  if (!line) return [{ text: '', type: 'plain' }];

  const trimmed = line.trimStart();
  const isPythonComment = language === 'python' && trimmed.startsWith('#');
  const isSlashComment =
    (language === 'javascript' ||
      language === 'typescript' ||
      language === 'cpp' ||
      language === 'java' ||
      language === 'css') &&
    (trimmed.startsWith('//') || trimmed.startsWith('/*'));
  const isSqlComment = language === 'sql' && trimmed.startsWith('--');

  if (isPythonComment || isSlashComment || isSqlComment) {
    return [{ text: line, type: 'comment' }];
  }

  const tokens: HighlightToken[] = [];
  const regex =
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|<\/?[a-zA-Z0-9-]+>?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: line.slice(lastIdx, match.index), type: 'plain' });
    }
    const word = match[0];
    if (
      (word.startsWith('"') && word.endsWith('"')) ||
      (word.startsWith("'") && word.endsWith("'")) ||
      (word.startsWith('`') && word.endsWith('`'))
    ) {
      tokens.push({ text: word, type: 'string' });
    } else if (word.startsWith('<') && (language === 'html' || language === 'web')) {
      tokens.push({ text: word, type: 'tag' });
    } else if (/^\d/.test(word)) {
      tokens.push({ text: word, type: 'number' });
    } else if (KEYWORD_SET.has(word)) {
      tokens.push({ text: word, type: 'keyword' });
    } else {
      tokens.push({ text: word, type: 'plain' });
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push({ text: line.slice(lastIdx), type: 'plain' });
  }

  return tokens;
}
