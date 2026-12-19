import { NextRequest, NextResponse } from 'next/server';
import { connectToMongo } from '@/lib/utils/mongodb';

export async function GET(request: NextRequest) {
  try {
    // Test MongoDB connection
    await connectToMongo();
    
    return NextResponse.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        api: 'operational'
      },
      endpoints: {
        webhook: '/api/webhook',
        health: '/api/health'
      }
    });
  } catch (error) {
    console.error('Health check failed:', error);
    
    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      services: {
        database: 'error',
        api: 'operational'
      }
    }, { status: 500 });
  }
}