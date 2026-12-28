import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = {
  params: Promise<{
    tournamentId: string;
    playerId: string;
  }>;
};

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { tournamentId, playerId } = await params;
    const body = await request.json();

    const existing = await prisma.player.findFirst({
      where: { id: playerId, tournamentId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    const player = await prisma.player.update({
      where: { id: playerId },
      data: {
        firstName: body.firstName?.trim() ?? existing.firstName,
        lastName: body.lastName?.trim() ?? existing.lastName,
        displayName:
          body.displayName !== undefined
            ? body.displayName?.trim() || null
            : existing.displayName,
        position:
          body.position !== undefined
            ? body.position?.trim() || null
            : existing.position,
        jerseyNumber:
          body.jerseyNumber !== undefined
            ? body.jerseyNumber === "" || body.jerseyNumber === null
              ? null
              : Number(body.jerseyNumber)
            : existing.jerseyNumber,
        dateOfBirth:
          body.dateOfBirth !== undefined
            ? body.dateOfBirth
              ? new Date(body.dateOfBirth)
              : null
            : existing.dateOfBirth,
        phoneNumber:
          body.phoneNumber !== undefined
            ? body.phoneNumber?.trim() || null
            : existing.phoneNumber,
        photoUrl:
          body.photoUrl !== undefined
            ? body.photoUrl?.trim() || null
            : existing.photoUrl,
      },
    });

    return NextResponse.json(player);
  } catch (error) {
    console.error("PATCH player error:", error);
    return NextResponse.json(
      { error: "Failed to update player" },
      { status: 500 },
    );
  }
}