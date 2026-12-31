"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** A dialog holding one form. `save` returns what is wrong, or "" when it saved and the dialog can close. */
export default function FormDialog({ title, save, remove, onClose, children }: { title: string; save: (form: FormData) => string; remove?: () => boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const problem = save(new FormData(e.currentTarget));
          if (problem) setError(problem);
          else onClose();
        }}
      >
        <h2>{title}</h2>
        {children}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {remove && (
            <button type="button" className="danger" onClick={() => remove() && onClose()}>
              <Trash2 aria-hidden />
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary">Save</button>
        </div>
      </form>
    </dialog>
  );
}
