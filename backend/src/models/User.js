import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    name: {
      type: String,
      trim: true
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      index: true
    },
    displayName: {
      type: String,
      required: true,
      trim: true
    },
    password: {
      type: String
    },
    passwordHash: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ['user', 'student', 'admin'],
      default: 'user'
    },
    isActive: {
      type: Boolean,
      default: true
    },
    avatar: {
      type: String,
      default: ''
    },
    avatarColor: {
      type: String,
      default: '#00E5FF'
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    bio: {
      type: String,
      default: 'Hey there! I am using Chatter.'
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'away'],
      default: 'online'
    },
    lastSeen: {
      type: Date,
      default: Date.now
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationOtp: {
      type: String,
      default: null
    },
    emailVerificationExpires: {
      type: Date,
      default: null
    },
    resetPasswordToken: {
      type: String,
      default: null
    },
    resetPasswordExpires: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'User_details', // Explicit MongoDB Chatter User_details collection on Atlas
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret.__v;
        delete ret.password;
        delete ret.passwordHash;
      }
    },
    toObject: { virtuals: true }
  }
);

userSchema.pre('save', async function () {
  if (this.isModified('password') && this.password && !this.password.startsWith('$2a$') && !this.password.startsWith('$2b$')) {
    this.passwordHash = await bcrypt.hash(this.password, 10);
  }
});

userSchema.methods.comparePassword = function (plain) {
  const hash = this.passwordHash || this.password;
  if (!hash) return Promise.resolve(false);
  return bcrypt.compare(plain, hash);
};

export const User = mongoose.models.User || mongoose.model('User', userSchema, 'User_details');
export default User;
