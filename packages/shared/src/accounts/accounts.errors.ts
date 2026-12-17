import { Schema } from "effect";

export class AccountNotFound extends Schema.TaggedError<AccountNotFound>()(
  "AccountNotFound",
  {
    message: Schema.String,
  },
) {}

export class AccountInUse extends Schema.TaggedError<AccountInUse>()(
  "AccountInUse",
  { id: Schema.String },
) {}
