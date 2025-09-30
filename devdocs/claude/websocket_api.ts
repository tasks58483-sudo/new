import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { labSessions } from '@/db/schema';
import { isNull } from 'drizzle-orm';

// Store active WebSocket connections
const clients = new Set<any>();

export async function GET(req: NextRequest) {
  // Upgrade to WebSocket (Note: This is a simplified example)
  // In production, use a proper WebSocket library or deploy to a platform that supports WS
  
  const upgradeHeader = req.headers.get('upgrade');
  
  if (upgradeHeader !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }

  // This is a placeholder - actual WebSocket upgrade depends on your deployment platform
  // Vercel doesn't support WebSockets in serverless functions
  // Consider using Pusher, Ably, or Socket.io for production
  
  return new Response(
    JSON.stringify({
      error: 'WebSocket not implemented in serverless environment',
      suggestion: 'Use Server-Sent Events (SSE) or polling instead',
    }),
    { 
      status: 501,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

// Alternative: Server-Sent Events (SSE) endpoint
export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  
  const stream = new ReadableStream({
    async start(controller) {
      // Send initial connection message
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: 'connected' })}\n\n`)
      );

      // Send updates every 5 seconds
      const interval = setInterval(async () => {
        try {
          // Get current occupancy
          const activeSessions = await db.query.labSessions.findMany({
            where: isNull(labSessions.exitTime),
            with: {
              member: true,
            },
          });

          const update = {
            type: 'occupancy_update',
            data: {
              count: activeSessions.length,
              members: activeSessions.map(s => ({
                name: s.member?.name,
                entryTime: s.entryTime,
              })),
            },
            timestamp: new Date().toISOString(),
          };

          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(update)}\n\n`)
          );
        } catch (error) {
          console.error('SSE Error:', error);
        }
      }, 5000);

      // Cleanup on close
      req.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}