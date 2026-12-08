export default {
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: true,
  trailingComma: 'es5',
  bracketSpacing: true,
  arrowParens: 'avoid',
  endOfLine: 'lf',
  plugins: [],
  overrides: [
    {
      files: ['*.md', '*.mdx'],
      options: { printWidth: 80, proseWrap: 'always' },
    },
    {
      files: ['*.json', '*.jsonc'],
      options: { printWidth: 120 },
    },
  ],
};