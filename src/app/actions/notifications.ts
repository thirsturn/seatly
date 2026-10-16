"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// 1. get the user notifications and unread count
export async function getUserNotifications() {  
  try {
    const session = await getSession();
    if (!session) return { success: false, notifications: [], unreadCount: 0 };

    const notifications = await prisma.notification.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      take: 20, 
    });

    const unreadCount = await prisma.notification.count({
      where: { userId: session.id, isRead: false },
    });

    return { success: true, notifications, unreadCount };
  } catch (error) {
    console.error("Fetch notifications error:", error);
    return { success: false, notifications: [], unreadCount: 0 };
  }
}

// 2. mark single notification as read
export async function markNotificationAsRead(id: string) {
  try {
    const session = await getSession();
    if (!session) return { success: false };

    await prisma.notification.updateMany({
      where: { id, userId: session.id },
      data: { isRead: true },
    });

    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

// 3. mark all notifications as read
export async function markAllNotificationsAsRead() {
  try {
    const session = await getSession();
    if (!session) return { success: false };

    await prisma.notification.updateMany({
      where: { userId: session.id, isRead: false },
      data: { isRead: true },
    });

    revalidatePath("/");
    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

// 4. Server Action Helper: create notification 
export async function createSystemNotification({
  userId,
  title,
  message,
  type = "INFO",
  link,
}: {
  userId: string;
  title: string;
  message: string;
  type?: string;
  link?: string;
}) {
  try {
    return await prisma.notification.create({
      data: { userId, title, message, type, link },
    });
  } catch (err) {
    console.error("Failed to create in-app notification:", err);
  }
}