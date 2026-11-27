import { db } from "@/lib/prisma";
import { getUserByEmail } from "./user";

export const newConversation = async (email: string, timezone: string) => {
  const user = await getUserByEmail(email);
  if (!user) {
    return { error: "Utilizatorul nu există" };
  }

  let localDate: string;
  try {
    const dateParts = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const datePart = (type: "year" | "month" | "day") =>
      dateParts.find((part) => part.type === type)?.value;
    const year = datePart("year");
    const month = datePart("month");
    const day = datePart("day");
    if (!year || !month || !day) {
      throw new Error("Nu s-a putut calcula data locală");
    }
    localDate = `${year}-${month}-${day}`;
  } catch (error) {
    if (error instanceof RangeError) {
      return { error: "Fus orar invalid" };
    }
    throw error;
  }

  try {
    const conversation = await db.conversation.upsert({
      where: {
        userId_localDate: {
          userId: user.id,
          localDate,
        },
      },
      create: {
        userId: user.id,
        localDate,
        timezone,
      },
      update: {},
      include: {
        messages: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    });

    return { conversation };
  } catch(error : unknown){
    console.error('Eroare la crearea conversatiei', error);
    return {error : error instanceof Error ? error.message :  "Eroare la crearea conversatiei in db"}
  }
};
