import ReactMarkdown, { type Options } from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import styles from './Markdown.module.css';

// Model output is untrusted input: a prompt-injected reply can contain <script>, inline
// event handlers or javascript: URLs. rehype-raw parses embedded HTML so benign tags like
// <kbd> render, and rehype-sanitize runs after it with GitHub's allow-list, so nothing
// executable reaches the DOM. Order matters: sanitize must be the last rehype plugin.
const REHYPE_PLUGINS: Options['rehypePlugins'] = [rehypeRaw, rehypeSanitize];

export function Markdown({ source }: { source: string }) {
  return (
    <div className={styles.markdown}>
      <ReactMarkdown rehypePlugins={REHYPE_PLUGINS}>{source}</ReactMarkdown>
    </div>
  );
}
