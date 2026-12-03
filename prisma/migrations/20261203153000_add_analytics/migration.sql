-- CreateTable
CREATE TABLE "AnalyticsVisit" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "referrer" TEXT,
    "deviceType" TEXT NOT NULL DEFAULT 'desktop',
    "viewport" TEXT,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsClick" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "section" TEXT,
    "elementType" TEXT NOT NULL DEFAULT 'button',
    "buttonKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "targetHref" TEXT,
    "clickedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsClick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnalyticsVisit_startedAt_idx" ON "AnalyticsVisit"("startedAt" DESC);

-- CreateIndex
CREATE INDEX "AnalyticsVisit_sessionId_idx" ON "AnalyticsVisit"("sessionId");

-- CreateIndex
CREATE INDEX "AnalyticsVisit_path_idx" ON "AnalyticsVisit"("path");

-- CreateIndex
CREATE INDEX "AnalyticsClick_clickedAt_idx" ON "AnalyticsClick"("clickedAt" DESC);

-- CreateIndex
CREATE INDEX "AnalyticsClick_visitId_idx" ON "AnalyticsClick"("visitId");

-- CreateIndex
CREATE INDEX "AnalyticsClick_buttonKey_idx" ON "AnalyticsClick"("buttonKey");

-- CreateIndex
CREATE INDEX "AnalyticsClick_sessionId_idx" ON "AnalyticsClick"("sessionId");

-- AddForeignKey
ALTER TABLE "AnalyticsClick" ADD CONSTRAINT "AnalyticsClick_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "AnalyticsVisit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
