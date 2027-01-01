-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "leadId" UUID;

-- CreateTable
CREATE TABLE "_ProjectToTeam" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_ProjectToTeam_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ProjectToTeam_B_index" ON "_ProjectToTeam"("B");

-- CreateIndex
CREATE INDEX "Project_leadId_idx" ON "Project"("leadId");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProjectToTeam" ADD CONSTRAINT "_ProjectToTeam_A_fkey" FOREIGN KEY ("A") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProjectToTeam" ADD CONSTRAINT "_ProjectToTeam_B_fkey" FOREIGN KEY ("B") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing projects are led by their creator, if still a workspace member
UPDATE "Project" AS p
SET "leadId" = p."createdById"
WHERE EXISTS (
    SELECT 1
    FROM "WorkspaceMember" AS m
    WHERE m."workspaceId" = p."workspaceId" AND m."userId" = p."createdById"
);
