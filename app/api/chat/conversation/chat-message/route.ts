import { authOptions } from "@lib/auth";
import { newChatMessage } from "@/utils/new-chat-message";
import { ChatRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Neautorizat" }, { status: 401 });
    }

    const { conversationId, content } = await req.json();
    
    if (!conversationId || !content) {
      return NextResponse.json(
        { error: "ID-ul conversației și conținutul sunt necesare" },
        { status: 400 },
      );
    }

    const result = await newChatMessage(
      session.user.email,
      conversationId,
      content,
      ChatRole.USER,
    );

    if ("error" in result) {
      console.error("Error saving chat message", result.error);
      return NextResponse.json(
        { error: "Eroare la salvarea mesajului" },
        { status: 500 },
      );
    }

    return NextResponse.json({ chatMessage: result.chatMessage }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error saving chat message", error);
    return NextResponse.json(
      { error: "Eroare la salvarea mesajului" },
      { status: 500 },
    );
  }
}