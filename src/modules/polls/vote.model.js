import mongoose from "mongoose";

const voteSchema = new mongoose.Schema(
  {
    pollId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Poll",
      required: true,
      index: true,
    },
    voterHash: {
      type: String,
      required: true,
      index: true,
    },
    optionIds: {
      type: [mongoose.Schema.Types.ObjectId],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: "At least one optionId is required",
      },
    },
  },
  { timestamps: true }
);

voteSchema.index({ pollId: 1, voterHash: 1 }, { unique: true });

export const Vote = mongoose.model("Vote", voteSchema);