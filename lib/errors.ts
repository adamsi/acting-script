/** An error whose message is safe to show the user, with an HTTP status and a stable code. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** details the app can use to say the same thing in the user's language */
    public data?: Record<string, unknown>
  ) {
    super(message);
  }
}
