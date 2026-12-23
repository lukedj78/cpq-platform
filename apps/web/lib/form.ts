import type { FormEvent } from "react";

/**
 * A form's submit that keeps what was typed. React empties a form's fields after its `action`, also when the answer
 * is an error: whoever got one field wrong would write them all again. With this the fields stay as they are.
 */
export const submitting = (send: (form: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  send(new FormData(e.currentTarget));
};
