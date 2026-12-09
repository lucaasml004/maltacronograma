"use client";
import {useEffect, useRef} from "react";
// <dialog> nativo: prende o foco, fecha com Escape, torna o resto inerte e devolve o foco ao fechar.
export default function Modal({
  onClose,
  labelledBy,
  children,
}: {
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    downOnBackdrop = useRef(false);
  useEffect(() => {
    const d = ref.current,
      prev = document.activeElement as HTMLElement | null;
    if (d && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>("input:not([type=file]),select,textarea")?.focus();
    }
    // O React remove o <dialog> do DOM, por isso devolvemos o foco à mão.
    return () => {
      d?.close();
      if (prev?.isConnected) prev.focus();
    };
  }, []);
  // Fecha no fundo só se o clique também começou no fundo (arrastar uma seleção para fora não fecha).
  return (
    <dialog
      ref={ref}
      className="modal-shell"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdrop.current && e.target === e.currentTarget) onClose();
        downOnBackdrop.current = false;
      }}
    >
      {children}
    </dialog>
  );
}
