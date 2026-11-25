import mongoose, { Schema, type Document, type Model } from "mongoose";

// Ye interface MongoDB User document ke fields aur types ko define karta hai
export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

// Ye schema user account fields (name, unique lowercase email, passwordHash, createdAt) validate aur store karta hai
const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name zaruri hai"],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, "Email zaruri hai"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash zaruri hai"],
      // Default queries me passwordHash expose na ho isliye select: false rakha hai
      select: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

// Ye helper ensure karta hai ki Next.js hot-reload me User model dubara compile na ho
const UserModel: Model<IUser> =
  (mongoose.models.User as Model<IUser> | undefined) ??
  mongoose.model<IUser>("User", userSchema);

export default UserModel;
