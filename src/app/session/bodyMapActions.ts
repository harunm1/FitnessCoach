"use server";

import { MessageRole } from "@/generated/prisma/client";
import { BODY_MAP_MUSCLE_NAMES } from "@/lib/body-map/muscles";
import {
  answerExerciseQuestion,
  buildExerciseChatMessages,
  type ExerciseChatActionState,
  type ExerciseChatTurn,
} from "@/lib/coach/exerciseChat";
import { coachChatModel } from "@/lib/coach/providers";
import { resolveExerciseTurn } from "@/lib/coach/exerciseTurn";
import { requireUser } from "@/lib/auth/session";
import { requireTier } from "@/lib/auth/access";
import { COACH_TIERS } from "@/lib/auth/tier";
import { prisma } from "@/lib/prisma";
import { SHARED_EXERCISES } from "@/lib/exercises/visibility";

export async function askExerciseCoach(
  selectedMuscle: string,
  exerciseId: string,
  _previousState: ExerciseChatActionState,
  formData: FormData,
): Promise<ExerciseChatActionState> {
  const user = await requireUser();
  try {
    const account = await requireTier(COACH_TIERS);
    if (!account.ok) {
      return {
        status: "error",
        message:
          "An active trial or PRO membership is required for coach chat.",
      };
    }
  } catch {
    return {
      status: "error",
      message: "The coach is temporarily unavailable. Please try again.",
    };
  }
  // A typed question or the body-map follow-up's answers (#60, D58).
  const turn = resolveExerciseTurn((key) => formData.get(key));
  if (!turn.ok) return { status: "error", message: turn.message };

  const normalizedMuscle = selectedMuscle.trim().toLowerCase();
  if (!BODY_MAP_MUSCLE_NAMES.includes(normalizedMuscle as never)) {
    return { status: "error", message: "Select a supported muscle area." };
  }

  // A fixed reply (a pain answer, D58) needs no model, so a missing provider key never
  // keeps the pain reply from the user.
  let model: ReturnType<typeof coachChatModel> | null = null;
  try {
    if (!turn.fixedReply) model = coachChatModel();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("API_KEY is not set")) {
      return {
        status: "error",
        message:
          "The coach is not configured. Add the selected provider key to .env.",
      };
    }
    return {
      status: "error",
      message: "The coach is not configured correctly.",
    };
  }

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId, ...SHARED_EXERCISES }, // library only (D65)
      select: {
        id: true,
        name: true,
        equipment: true,
        primaryMuscles: true,
        secondaryMuscles: true,
        instructions: true,
        cues: true,
        commonMistakes: true,
      },
    });
    if (!exercise) {
      return {
        status: "error",
        message: "That exercise is not in the library.",
      };
    }

    const targetsMuscle = [
      ...exercise.primaryMuscles,
      ...exercise.secondaryMuscles,
    ].some((muscle) => muscle.trim().toLowerCase() === normalizedMuscle);
    if (!targetsMuscle) {
      return {
        status: "error",
        message: "That exercise is not associated with the selected muscle.",
      };
    }

    const title = `body-map:${exercise.id}:${normalizedMuscle}`;
    const conversation = await prisma.conversation.findFirst({
      where: { userId: user.id, title },
      orderBy: { updatedAt: "desc" },
      include: {
        messages: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 8,
          select: { role: true, content: true },
        },
      },
    });
    const history: ExerciseChatTurn[] = (conversation?.messages ?? [])
      .reverse()
      .map((message) => ({ role: message.role, content: message.content }));
    const messages = buildExerciseChatMessages(
      exercise,
      normalizedMuscle,
      history,
      turn.question,
    );
    // A pain answer gets the fixed pain reply; no model is asked (D58). Every other turn
    // goes through the video and address handling of the exercise chat (D55).
    const ask = model;
    const reply = ask
      ? await answerExerciseQuestion(exercise.name, turn.question, () =>
          ask(messages),
        )
      : (turn.fixedReply ?? null);
    if (!reply) {
      return {
        status: "error",
        message: "The coach returned an unreadable answer. Please try again.",
      };
    }

    const savedConversation =
      conversation ??
      (await prisma.conversation.create({
        data: { userId: user.id, title },
        select: { id: true },
      }));

    await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId: savedConversation.id,
          role: MessageRole.USER,
          content: turn.question,
          exerciseId: exercise.id,
          bodyRegion: normalizedMuscle,
        },
      }),
      prisma.message.create({
        data: {
          conversationId: savedConversation.id,
          role: MessageRole.ASSISTANT,
          content: reply,
          exerciseId: exercise.id,
          bodyRegion: normalizedMuscle,
        },
      }),
      prisma.conversation.update({
        where: { id: savedConversation.id, userId: user.id },
        data: { updatedAt: new Date() },
      }),
    ]);

    const turns: ExerciseChatTurn[] = [
      ...history,
      { role: "USER" as const, content: turn.question },
      { role: "ASSISTANT" as const, content: reply },
    ].slice(-10);

    return {
      status: "success",
      message: "Answer received.",
      turns,
    };
  } catch {
    return {
      status: "error",
      message: "The coach is temporarily unavailable. Please try again.",
    };
  }
}
