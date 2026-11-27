import { authOptions } from "@lib/auth";
import { newConversation } from "@/utils/new-conversation";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Neautorizat" }, { status: 401 });
    }

    const body: unknown = await req.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("timezone" in body) ||
      typeof body.timezone !== "string" ||
      body.timezone.trim() === ""
    ) {
      return NextResponse.json({ error: "Fus orar necesar" }, { status: 400 });
    }

    const result = await newConversation(session.user.email, body.timezone);
    if ("error" in result) {
      const status =
        result.error === "Fus orar invalid"
          ? 400
          : result.error === "Utilizatorul nu există"
            ? 404
            : 500;
      return NextResponse.json({ error: result.error }, { status });
    }

    return NextResponse.json(
      {
        conversation: { id: result.conversation.id },
        messages: result.conversation.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
        })),
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    console.error("Error creating conversation", error);
    return NextResponse.json(
      { error: "Eroare la crearea conversației" },
      { status: 500 },
    );
  }
}