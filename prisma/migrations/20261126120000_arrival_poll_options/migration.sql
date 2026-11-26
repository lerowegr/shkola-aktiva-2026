ALTER TABLE "notifications"
  ADD COLUMN "arrivalOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "arrivalChoice" INTEGER;
