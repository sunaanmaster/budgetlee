import { Schema, Document, model, models } from 'mongoose';

export type MessageDirection = 'in' | 'out';
export type MessageStatus = 'received' | 'sent' | 'failed';
export type MessageType = 'text' | 'image' | 'document' | 'other';

export interface IMessageLog extends Document {
  userId: string;
  direction: MessageDirection;
  status: MessageStatus;
  type: MessageType;
  body?: string;
  error?: string;
  timestamp: Date;
}

const MessageLogSchema = new Schema<IMessageLog>({
  userId: { type: String, required: true, index: true },
  direction: { type: String, enum: ['in', 'out'], required: true },
  status: { type: String, enum: ['received', 'sent', 'failed'], required: true },
  type: { type: String, enum: ['text', 'image', 'document', 'other'], required: true },
  body: { type: String },
  error: { type: String },
  timestamp: { type: Date, default: Date.now, index: true },
});

export const MessageLog = (models.MessageLog as any) || model<IMessageLog>('MessageLog', MessageLogSchema);
