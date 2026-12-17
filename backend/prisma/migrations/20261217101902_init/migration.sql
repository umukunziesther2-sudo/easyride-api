-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'RENTER', 'ADMIN');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(40) NOT NULL DEFAULT '',
    "preferredPickupLocation" VARCHAR(240) NOT NULL DEFAULT '',
    "passwordHash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingRequest" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "carOwnerId" UUID,
    "customerName" VARCHAR(120) NOT NULL,
    "customerEmail" VARCHAR(254) NOT NULL,
    "customerPhone" VARCHAR(40) NOT NULL DEFAULT '',
    "carId" VARCHAR(120) NOT NULL,
    "carName" VARCHAR(180) NOT NULL,
    "carYear" INTEGER,
    "carImage" TEXT NOT NULL DEFAULT '',
    "dailyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'ZAR',
    "pricingUnit" VARCHAR(16) NOT NULL DEFAULT 'day',
    "estimatedCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "location" VARCHAR(240) NOT NULL DEFAULT '',
    "pickupDate" VARCHAR(20) NOT NULL DEFAULT '',
    "pickupTime" VARCHAR(20) NOT NULL DEFAULT '',
    "durationDays" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT NOT NULL DEFAULT '',
    "internalNote" TEXT NOT NULL DEFAULT '',
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_isActive_idx" ON "User"("role", "isActive");

-- CreateIndex
CREATE INDEX "BookingRequest_userId_createdAt_idx" ON "BookingRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingRequest_carOwnerId_status_createdAt_idx" ON "BookingRequest"("carOwnerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "BookingRequest_status_createdAt_idx" ON "BookingRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_carOwnerId_fkey" FOREIGN KEY ("carOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
