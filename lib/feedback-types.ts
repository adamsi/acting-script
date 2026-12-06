/** Shared by the browser and the server. */
export type FeedbackKind = 'bug' | 'idea';
export const MAX_FEEDBACK = 2000;

export interface Feedback {
  id: string;
  userId: string;
  email: string | null;
  kind: FeedbackKind;
  message: string;
  /** the page the user was on when they wrote it */
  page: string;
  device: string;
  handled: boolean;
  createdAt: string;
}
