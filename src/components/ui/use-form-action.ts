"use client";

import { startTransition, useActionState, useEffect, type FormEvent } from "react";
import { initialActionState, type ActionResult } from "@/lib/action-result";
import { useToast } from "./toast";

/**
 * Standaard koppeling tussen formulier en server action.
 * - Behoudt ingevulde waarden bij fouten (React wist anders het formulier na een action).
 * - Toont automatisch een succes- of foutmelding.
 * - Geeft veldfouten terug voor weergave bij het juiste veld.
 */
export function useFormAction<T = undefined>(
  action: (prev: ActionResult<T>, formData: FormData) => Promise<ActionResult<T>>,
  opts: { onSuccess?: (state: ActionResult<T> & { ok: true }) => void } = {},
) {
  const [state, dispatch, pending] = useActionState(action, initialActionState as ActionResult<T>);
  const toast = useToast();
  const { onSuccess } = opts;

  useEffect(() => {
    if (!state.message) return;
    toast(state.message, state.ok ? "success" : "error");
    if (state.ok) onSuccess?.(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };

  const fieldError = (name: string) => (!state.ok ? state.fieldErrors?.[name] : undefined);
  return { state, onSubmit, pending, fieldError };
}
