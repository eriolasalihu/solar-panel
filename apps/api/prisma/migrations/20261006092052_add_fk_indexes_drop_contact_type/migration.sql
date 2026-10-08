-- DropEnum
DROP TYPE "ContactType";

-- CreateIndex
CREATE INDEX "CompanyRole_employeeId_idx" ON "CompanyRole"("employeeId");

-- CreateIndex
CREATE INDEX "Contact_partnerId_idx" ON "Contact"("partnerId");

-- CreateIndex
CREATE INDEX "Dependency_projectId_idx" ON "Dependency"("projectId");

-- CreateIndex
CREATE INDEX "Dependency_ownerId_idx" ON "Dependency"("ownerId");

-- CreateIndex
CREATE INDEX "ExternalParty_managedById_idx" ON "ExternalParty"("managedById");

-- CreateIndex
CREATE INDEX "FollowUp_dependencyId_idx" ON "FollowUp"("dependencyId");

-- CreateIndex
CREATE INDEX "FollowUp_userId_idx" ON "FollowUp"("userId");

-- CreateIndex
CREATE INDEX "Lead_partnerId_idx" ON "Lead"("partnerId");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Meeting_projectId_idx" ON "Meeting"("projectId");

-- CreateIndex
CREATE INDEX "Meeting_createdById_idx" ON "Meeting"("createdById");

-- CreateIndex
CREATE INDEX "PhaseChange_userId_idx" ON "PhaseChange"("userId");

-- CreateIndex
CREATE INDEX "PhaseDuty_roleId_idx" ON "PhaseDuty"("roleId");

-- CreateIndex
CREATE INDEX "PhaseDuty_externalPartyId_idx" ON "PhaseDuty"("externalPartyId");

-- CreateIndex
CREATE INDEX "Product_supplierId_idx" ON "Product"("supplierId");

-- CreateIndex
CREATE INDEX "Project_partnerId_idx" ON "Project"("partnerId");

-- CreateIndex
CREATE INDEX "Project_contractorId_idx" ON "Project"("contractorId");

-- CreateIndex
CREATE INDEX "Project_managerId_idx" ON "Project"("managerId");

-- CreateIndex
CREATE INDEX "Project_outcome_phase_idx" ON "Project"("outcome", "phase");

-- CreateIndex
CREATE INDEX "ProjectItem_projectId_idx" ON "ProjectItem"("projectId");

-- CreateIndex
CREATE INDEX "ProjectItem_productId_idx" ON "ProjectItem"("productId");

-- CreateIndex
CREATE INDEX "Task_assigneeId_idx" ON "Task"("assigneeId");

-- CreateIndex
CREATE INDEX "Task_projectId_idx" ON "Task"("projectId");

-- CreateIndex
CREATE INDEX "Task_meetingId_idx" ON "Task"("meetingId");
