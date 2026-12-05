/** Result shape shared by every admin form action. Safe for client imports. */
export type ActionState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  /** Changes on every submit so the UI can re-announce the same message. */
  at?: number;
};

export const IDLE: ActionState = { ok: false, message: "" };

export type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;
