/*
  Warnings:

  - You are about to drop the `Challenge` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `nostrPubkey` on the `User` table. All the data in the column will be lost.
  - Added the required column `publicKey` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Challenge_challenge_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Challenge";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PaymentLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subscriptionId" TEXT NOT NULL,
    "recipientAddress" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "satoshiAmount" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "preimage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_PaymentLog" ("amount", "createdAt", "currency", "errorMessage", "id", "preimage", "recipientAddress", "satoshiAmount", "status", "subscriptionId") SELECT "amount", "createdAt", "currency", "errorMessage", "id", "preimage", "recipientAddress", "satoshiAmount", "status", "subscriptionId" FROM "PaymentLog";
DROP TABLE "PaymentLog";
ALTER TABLE "new_PaymentLog" RENAME TO "PaymentLog";
CREATE INDEX "PaymentLog_subscriptionId_idx" ON "PaymentLog"("subscriptionId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT,
    "nwcUrl" TEXT,
    "publicKey" TEXT NOT NULL,
    "displayName" TEXT,
    "avatarUrl" TEXT,
    "nip05" TEXT,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("avatarUrl", "createdAt", "displayName", "id", "lastLoginAt", "nip05") SELECT "avatarUrl", "createdAt", "displayName", "id", "lastLoginAt", "nip05" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_publicKey_key" ON "User"("publicKey");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
