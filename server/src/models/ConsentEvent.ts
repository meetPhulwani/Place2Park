import mongoose, { Schema } from "mongoose";

const consentEventSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["TERMS", "PRIVACY"], required: true },
    documentVersion: { type: String, required: true, maxlength: 40 },
    action: { type: String, enum: ["ACCEPTED", "WITHDRAWN"], required: true },
    source: { type: String, enum: ["registration", "google-registration", "settings"], required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

consentEventSchema.index({ userId: 1, type: 1, createdAt: 1 });

export const ConsentEvent = mongoose.model("ConsentEvent", consentEventSchema);
