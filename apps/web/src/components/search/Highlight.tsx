import { Fragment } from 'react';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The text with every searched word marked. */
const Highlight = ({ text, query }: { text: string; query: string }) => {
  const words = query.trim().split(/\s+/).filter(Boolean).map(escape);
  if (words.length === 0) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));
  const isWord = new RegExp(`^(${words.join('|')})$`, 'i');
  return (
    <>
      {parts.map((part, i) =>
        part && isWord.test(part) ? (
          <mark
            key={i}
            className='rounded-sm bg-warning-soft px-0.5 text-inherit'
          >
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
};

export default Highlight;
