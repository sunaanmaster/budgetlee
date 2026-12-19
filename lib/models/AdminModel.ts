import { Schema, Document, model, models } from 'mongoose';

export interface IAdmin extends Document {
  email: string;
  passwordHash: string;
  sessionToken?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const AdminSchema = new Schema<IAdmin>({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  sessionToken: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

AdminSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

export const Admin = (models.Admin as any) || model<IAdmin>('Admin', AdminSchema);
