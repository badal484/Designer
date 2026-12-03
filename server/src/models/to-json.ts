/**
 * Shared JSON shape for API responses: `id` instead of `_id`, no `__v`, and
 * the named internal fields removed.
 */
export function jsonWithout(...hidden: string[]) {
  return {
    virtuals: true,
    versionKey: false,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      delete ret._id;
      for (const field of hidden) delete ret[field];
      return ret;
    },
  };
}
