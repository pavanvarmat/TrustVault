import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      default: 'application/octet-stream',
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    // Internal storage identifier — never exposed in API responses
    gridFsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      select: false,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Return sanitized document metadata without internal storage identifiers.
 */
documentSchema.methods.toSafeDTO = function toSafeDTO(extra = {}) {
  return {
    id: this._id.toString(),
    name: this.originalName,
    originalName: this.originalName,
    mimeType: this.mimeType,
    size: this.size,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    ...extra,
  };
};

const Document = mongoose.model('Document', documentSchema);

export default Document;
