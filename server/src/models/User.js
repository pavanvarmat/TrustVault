import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      select: false,
      default: null,
    },
    role: {
      type: String,
      enum: ['USER', 'ADMIN'],
      default: 'USER',
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    firebaseUid: {
      type: String,
      default: null,
      index: true,
    },
    photoURL: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toPublicDTO = function toPublicDTO() {
  return {
    id: this._id.toString(),
    fullName: this.fullName,
    name: this.fullName,
    email: this.email,
    role: this.role,
    authProvider: this.authProvider,
    photoURL: this.photoURL,
    createdAt: this.createdAt,
  };
};

const User = mongoose.model('User', userSchema);

export default User;
