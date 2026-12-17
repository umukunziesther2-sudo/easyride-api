-- Persist fleet listings, public site configuration, and contact form submissions.
CREATE TABLE "CarListing" (
    "id" VARCHAR(120) NOT NULL,
    "ownerId" UUID,
    "name" VARCHAR(180) NOT NULL,
    "year" INTEGER NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "bodyType" VARCHAR(80) NOT NULL,
    "pricePerDay" DOUBLE PRECISION NOT NULL,
    "transmission" VARCHAR(40) NOT NULL,
    "fuelType" VARCHAR(40) NOT NULL,
    "seats" INTEGER NOT NULL,
    "dailyKm" VARCHAR(80) NOT NULL DEFAULT '',
    "engine" VARCHAR(120) NOT NULL DEFAULT '',
    "luggage" VARCHAR(120) NOT NULL DEFAULT '',
    "available" BOOLEAN NOT NULL DEFAULT true,
    "listedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "image" TEXT NOT NULL DEFAULT '',
    "gallery" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "description" TEXT NOT NULL DEFAULT '',
    "features" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CarListing_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SiteConfiguration" (
    "id" VARCHAR(32) NOT NULL DEFAULT 'main',
    "content" JSONB NOT NULL,
    "settings" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SiteConfiguration_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContactMessage" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "customerName" VARCHAR(120) NOT NULL,
    "customerEmail" VARCHAR(254) NOT NULL,
    "customerPhone" VARCHAR(40) NOT NULL DEFAULT '',
    "message" TEXT NOT NULL,
    "internalNote" TEXT NOT NULL DEFAULT '',
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CarListing_available_listedAt_idx" ON "CarListing"("available", "listedAt");
CREATE INDEX "CarListing_ownerId_listedAt_idx" ON "CarListing"("ownerId", "listedAt");
CREATE INDEX "ContactMessage_userId_createdAt_idx" ON "ContactMessage"("userId", "createdAt");
CREATE INDEX "ContactMessage_status_createdAt_idx" ON "ContactMessage"("status", "createdAt");

ALTER TABLE "CarListing" ADD CONSTRAINT "CarListing_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContactMessage" ADD CONSTRAINT "ContactMessage_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
