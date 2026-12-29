-- Persist missing attendance reason/overtime columns and breakType
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "clockInReason" TEXT;
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "clockOutReason" TEXT;
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "totalOvertimeMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "breaks" ADD COLUMN IF NOT EXISTS "breakType" TEXT NOT NULL DEFAULT 'REGULAR';

-- CreateTable: overtime_sessions
CREATE TABLE IF NOT EXISTS "overtime_sessions" (
    "id" TEXT NOT NULL,
    "attendanceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3),
    "durationMinutes" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT,
    "taskId" TEXT,
    "taskTitle" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "overtime_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "overtime_sessions_attendanceId_idx" ON "overtime_sessions"("attendanceId");
CREATE INDEX IF NOT EXISTS "overtime_sessions_userId_idx" ON "overtime_sessions"("userId");
CREATE INDEX IF NOT EXISTS "overtime_sessions_date_idx" ON "overtime_sessions"("date");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'overtime_sessions_attendanceId_fkey'
    ) THEN
        ALTER TABLE "overtime_sessions" ADD CONSTRAINT "overtime_sessions_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendances"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'overtime_sessions_userId_fkey'
    ) THEN
        ALTER TABLE "overtime_sessions" ADD CONSTRAINT "overtime_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- CreateTable: eod_reports
CREATE TABLE IF NOT EXISTS "eod_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "totalWorkingMinutes" INTEGER NOT NULL DEFAULT 0,
    "totalBreakMinutes" INTEGER NOT NULL DEFAULT 0,
    "completedTasks" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "inProgressTasks" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "summaryNote" TEXT,
    "blockers" TEXT,
    "tomorrowTask" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eod_reports_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "eod_reports" ADD COLUMN IF NOT EXISTS "tomorrowTask" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "eod_reports_userId_date_key" ON "eod_reports"("userId", "date");
CREATE INDEX IF NOT EXISTS "eod_reports_userId_idx" ON "eod_reports"("userId");
CREATE INDEX IF NOT EXISTS "eod_reports_date_idx" ON "eod_reports"("date");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'eod_reports_userId_fkey'
    ) THEN
        ALTER TABLE "eod_reports" ADD CONSTRAINT "eod_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- CreateTable: task_time_logs
CREATE TABLE IF NOT EXISTS "task_time_logs" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "taskTitle" TEXT NOT NULL,
    "projectId" TEXT NOT NULL DEFAULT '',
    "projectName" TEXT NOT NULL DEFAULT 'General Project',
    "userId" TEXT NOT NULL,
    "userName" TEXT,
    "date" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_time_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "task_time_logs_userId_idx" ON "task_time_logs"("userId");
CREATE INDEX IF NOT EXISTS "task_time_logs_date_idx" ON "task_time_logs"("date");
CREATE INDEX IF NOT EXISTS "task_time_logs_taskId_idx" ON "task_time_logs"("taskId");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'task_time_logs_userId_fkey'
    ) THEN
        ALTER TABLE "task_time_logs" ADD CONSTRAINT "task_time_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
