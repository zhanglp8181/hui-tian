// The open-source packages the extension ships (Settings → About): every runtime dependency of package.json, with its
// licence. A unit test keeps this list in step with package.json.
export const LICENCES: Array<{ name: string; licence: string }> = [
  { name: '@ai-sdk/amazon-bedrock', licence: 'Apache-2.0' },
  { name: '@ai-sdk/anthropic', licence: 'Apache-2.0' },
  { name: '@ai-sdk/google', licence: 'Apache-2.0' },
  { name: '@ai-sdk/openai', licence: 'Apache-2.0' },
  { name: '@radix-ui/react-dialog', licence: 'MIT' },
  { name: 'ai', licence: 'Apache-2.0' },
  { name: 'aws4fetch', licence: 'MIT' },
  { name: 'idb', licence: 'ISC' },
  { name: 'puppeteer-core', licence: 'Apache-2.0' },
  { name: 'react', licence: 'MIT' },
  { name: 'react-dom', licence: 'MIT' },
  { name: 'react-markdown', licence: 'MIT' },
  { name: 'rehype-sanitize', licence: 'MIT' },
  { name: 'remark-gfm', licence: 'MIT' },
  { name: 'zod', licence: 'MIT' },
];
