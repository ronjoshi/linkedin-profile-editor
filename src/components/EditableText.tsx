"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
};

export function EditableText({
  value,
  onChange,
  multiline = false,
  placeholder,
  className = "",
  inputClassName = "",
  ariaLabel,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  function startEditing() {
    setDraft(value);
    setEditing(true);
  }

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if ("setSelectionRange" in inputRef.current) {
        const len = inputRef.current.value.length;
        inputRef.current.setSelectionRange(len, len);
      }
    }
  }, [editing]);

  function commit() {
    onChange(draft);
    setEditing(false);
  }

  function cancel() {
    setDraft(value);
    setEditing(false);
  }

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={ariaLabel ?? "Edit"}
        onClick={startEditing}
        className={`text-left w-full rounded -mx-1 px-1 hover:bg-sky-50 hover:ring-1 hover:ring-sky-200 transition-colors cursor-text ${className}`}
      >
        {value || (
          <span className="text-zinc-400 italic">{placeholder ?? "Empty"}</span>
        )}
      </button>
    );
  }

  if (multiline) {
    return (
      <textarea
        ref={inputRef as React.RefObject<HTMLTextAreaElement>}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) commit();
        }}
        placeholder={placeholder}
        rows={Math.max(3, draft.split("\n").length + 1)}
        className={`w-full rounded border border-sky-300 px-2 py-1 focus:outline-none focus:ring-2 focus:ring-sky-300 ${inputClassName} ${className}`}
      />
    );
  }

  return (
    <input
      ref={inputRef as React.RefObject<HTMLInputElement>}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
        if (e.key === "Enter") commit();
      }}
      placeholder={placeholder}
      className={`w-full rounded border border-sky-300 px-2 py-1 focus:outline-none focus:ring-2 focus:ring-sky-300 ${inputClassName} ${className}`}
    />
  );
}
