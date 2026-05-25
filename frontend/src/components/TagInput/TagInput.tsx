// ============================================================
// TagInput — campo de entrada de tags com chips removíveis.
// Enter ou vírgula adiciona a tag; clique no × remove.
// Máximo de 10 tags por transação.
// ============================================================

import { useRef, useState } from 'react';
import { X, Tag } from 'lucide-react';
import styles from './TagInput.module.scss';

interface TagInputProps {
  tags     : string[];
  onChange : (tags: string[]) => void;
  maxTags? : number;
}

export function TagInput({ tags, onChange, maxTags = 10 }: TagInputProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function addTag(raw: string): void {
    const tag = raw.trim().toLowerCase().replace(/\s+/g, '-');
    if (!tag || tags.includes(tag) || tags.length >= maxTags) return;
    onChange([...tags, tag]);
    setInput('');
  }

  function removeTag(tag: string): void {
    onChange(tags.filter(t => t !== tag));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(input);
    } else if (e.key === 'Backspace' && input === '' && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  }

  return (
    <div className={styles.wrapper} onClick={() => inputRef.current?.focus()}>
      <Tag size={13} className={styles.icon} />
      {tags.map(tag => (
        <span key={tag} className={styles.chip}>
          {tag}
          <button
            type="button"
            className={styles.chipRemove}
            onClick={e => { e.stopPropagation(); removeTag(tag); }}
          >
            <X size={10} />
          </button>
        </span>
      ))}
      {tags.length < maxTags && (
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => { if (input.trim()) addTag(input); }}
          placeholder={tags.length === 0 ? 'Adicione tags...' : ''}
          maxLength={30}
        />
      )}
    </div>
  );
}
