"use client";

import { useEffect, useRef } from "react";

export function useCloseOnBack(open: boolean, onClose: () => void) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (open && !pushedRef.current) {
      window.history.pushState({ modal: true }, "");
      pushedRef.current = true;
    }

    function handlePopState() {
      if (pushedRef.current) {
        pushedRef.current = false;
        onClose();
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [open]);

  // Si la modale se ferme autrement qu'avec le bouton retour (clic sur le
  // fond, bouton Annuler...), il faut retirer l'entrée factice qu'on a
  // ajoutée — sinon un futur retour arrière ne fera plus rien de visible,
  // consommé silencieusement par cette entrée fantôme.
  useEffect(() => {
    if (!open && pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    }
  }, [open]);
}