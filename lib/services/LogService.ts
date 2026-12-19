import { connectToMongo } from '@/lib/utils/mongodb';
import { MessageLog, MessageType } from '@/lib/models/MessageLogModel';

export class LogService {
  static async logIncoming(params: { userId: string; type: MessageType; body?: string }) {
    try {
      await connectToMongo();
      await MessageLog.create({
        userId: params.userId,
        direction: 'in',
        status: 'received',
        type: params.type,
        body: params.body || '',
      });
    } catch (e) {
      // Swallow logging errors
      console.error('LogService.logIncoming error:', e);
    }
  }

  static async logOutgoing(params: { userId: string; type: MessageType; body?: string; status: 'sent' | 'failed'; error?: string }) {
    try {
      await connectToMongo();
      await MessageLog.create({
        userId: params.userId,
        direction: 'out',
        status: params.status,
        type: params.type,
        body: params.body || '',
        error: params.error,
      });
    } catch (e) {
      console.error('LogService.logOutgoing error:', e);
    }
  }
}
