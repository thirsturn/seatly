import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    const userCount = await prisma.user.count();
    const restaurantCount = await prisma.restaurant.count();
    const reservationCount = await prisma.reservation.count();

    return NextResponse.json({
      status: 'ok',
      service: 'Seatly API',
      database: 'connected',
      timestamp: new Date().toISOString(),
      counts: {
        users: userCount,
        restaurants: restaurantCount,
        reservations: reservationCount,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Database connection error';
    return NextResponse.json(
      {
        status: 'error',
        message,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
