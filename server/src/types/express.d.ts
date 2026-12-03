export {};

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth: the signed-in user's id. */
      userId?: string;
    }
  }
}
