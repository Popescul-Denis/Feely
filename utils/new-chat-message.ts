import type { ChatRole } from "@prisma/client";
import { db } from "@/lib/prisma";
import { getUserByEmail } from "./user";

export const newChatMessage = async (
  email: string,
  conversationId: string,
  content: string,
  role: ChatRole,
) => {
  const user = await getUserByEmail(email);
  if (!user) {
    return { error: "Utilizatorul nu există" };
  }

  try {
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!conversation) {
      return { error: "Conversația nu a fost găsită" };
    }

    const chatMessage = await db.chatMessage.create({
      data: {
        conversationId: conversation.id,
        content,
        role,
      },
    });

    return { chatMessage };
  } catch (error: unknown) {
    console.error("Eroare la crearea mesajului", error);
    return {
      error:
        error instanceof Error
          ? error.message
          : "Eroare la crearea mesajului în baza de date",
    };
  }
};
